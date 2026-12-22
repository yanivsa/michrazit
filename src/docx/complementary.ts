import * as XLSX from 'xlsx';
import { AlignmentType, Document, HeadingLevel } from 'docx';
import type { AssembledDocument, MunicipalityProfile } from '../types/tender';
import {
  buildAccessibleTable,
  createHeaderFooter,
  makeParagraph,
  makeRun,
  packDocToBytes,
} from './generator';

const COLOR_NAVY = '0F2942';
const COLOR_BLUE = '1E40AF';

// =========================================================================
// 1. טופס בדיקת הצעות (DOCX + Excel with live scoring formulas!)
// =========================================================================
export async function buildBidEvaluationDocx(
  doc: AssembledDocument,
  bidderNames: string[],
): Promise<Uint8Array> {
  const bidders = bidderNames.filter((b) => b.trim()).length > 0 ? bidderNames.filter((b) => b.trim()) : ['מציע א׳', 'מציע ב׳', 'מציע ג׳'];
  const { header, footer } = createHeaderFooter(
    doc.municipality.officialName,
    doc.municipality.departmentName,
    doc.tenderNumber,
    false,
  );

  const children = [
    makeParagraph(
      [makeRun(`טופס בדיקת הצעות והשוואת מציעים — ${doc.procurementTypeLabel} מס׳ ${doc.tenderNumber}`, { bold: true, size: 28, color: COLOR_NAVY })],
      { heading: HeadingLevel.TITLE, alignment: AlignmentType.CENTER, spacingAfter: 80 },
    ),
    makeParagraph(
      [makeRun(`${doc.municipality.officialName} | ${doc.tenderTitle}`, { bold: true, size: 22, color: COLOR_BLUE })],
      { alignment: AlignmentType.CENTER, spacingAfter: 180 },
    ),
    makeParagraph(
      [makeRun('1. צ׳קליסט בדיקת עמידה בתנאי סף (עובר / נכשל)', { bold: true, size: 26, color: COLOR_NAVY })],
      { heading: HeadingLevel.HEADING_1 },
    ),
    buildAccessibleTable(
      ['תנאי הסף', ...bidders],
      doc.executiveSummary.thresholdConditionsSummary.map((cond) => [
        cond,
        ...bidders.map(() => '☐ עומד / ☐ פסול'),
      ]),
    ),
    makeParagraph(
      [makeRun('2. טבלת ניקוד ושקלול אמות המידה (100%)', { bold: true, size: 26, color: COLOR_NAVY })],
      { heading: HeadingLevel.HEADING_1, spacingBefore: 220 },
    ),
    buildAccessibleTable(
      ['אמת מידה', 'משקל', ...bidders],
      [
        ...doc.executiveSummary.evaluationWeightsSummary.map((cr) => [
          cr.title,
          `${cr.weight}%`,
          ...bidders.map(() => '____ / 100'),
        ]),
        ['ציון משוקלל סופי (מתוך 100)', '100%', ...bidders.map(() => '______')],
      ],
    ),
    makeParagraph(
      [makeRun('3. המלצת הצוות המקצועי לוועדת המכרזים', { bold: true, size: 26, color: COLOR_NAVY })],
      { heading: HeadingLevel.HEADING_1, spacingBefore: 220 },
    ),
    makeParagraph([
      makeRun('שם הזוכה המומלץ: ___________________ | סכום ההצעה: _____________ ש״ח | חתימת בודקים ותאריך: ___________________'),
    ]),
  ];

  return packDocToBytes(
    new Document({
      title: `טופס בדיקת הצעות — מכרז ${doc.tenderNumber}`,
      creator: 'מערכת מכרזית (Michrazit)',
      sections: [{ headers: { default: header }, footers: { default: footer }, children }],
    }),
  );
}

export function buildBidEvaluationXlsx(
  doc: AssembledDocument,
  bidderNames: string[],
): Uint8Array {
  const bidders = bidderNames.filter((b) => b.trim()).length > 0 ? bidderNames.filter((b) => b.trim()) : ['מציע א׳', 'מציע ב׳', 'מציע ג׳'];
  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };

  // Sheet 1: Thresholds Checklist
  const thrRows: (string | number)[][] = [
    [`טופס בדיקת תנאי סף — ${doc.municipality.officialName} | מכרז ${doc.tenderNumber}`],
    [doc.tenderTitle],
    [],
    ['מס׳', 'תנאי סף (בינארי)', ...bidders],
    ...doc.executiveSummary.thresholdConditionsSummary.map((cond, idx) => [
      idx + 1,
      cond,
      ...bidders.map(() => 'עומד / לא עומד'),
    ]),
  ];
  const wsThr = XLSX.utils.aoa_to_sheet(thrRows);
  wsThr['!cols'] = [{ wch: 6 }, { wch: 52 }, ...bidders.map(() => ({ wch: 18 }))];
  XLSX.utils.book_append_sheet(wb, wsThr, 'בדיקת תנאי סף');

  // Sheet 2: Scoring Calculator with LIVE Excel weighted-sum formulas!
  const criteria = doc.executiveSummary.evaluationWeightsSummary;
  const scoreRows: (string | number | { f: string })[][] = [
    [`מחשבון ניקוד אמות מידה — מכרז ${doc.tenderNumber}`],
    ['יש להזין ציון גולמי (0–100) לכל מציע; הציון המשוקלל מחושב אוטומטית'],
    [],
    ['אמת מידה', 'סוג', 'משקל (%)', ...bidders],
    ...criteria.map((cr) => [
      cr.title,
      cr.type === 'PRICE' ? 'מחיר' : 'איכות',
      cr.weight,
      ...bidders.map(() => 0),
    ]),
  ];

  const startRow = 5; // 1-indexed Excel row of first criterion
  const endRow = startRow + criteria.length - 1;
  const totalRowIndex = endRow + 1; // 1-indexed Excel row of total
  scoreRows.push(['ציון משוקלל סופי (מתוך 100)', '', 0, ...bidders.map(() => 0)]);

  const wsScore = XLSX.utils.aoa_to_sheet(scoreRows);
  wsScore[`C${totalRowIndex}`] = { t: 'n', v: 100, f: `SUM(C${startRow}:C${endRow})` };
  bidders.forEach((_, bIdx) => {
    const col = XLSX.utils.encode_col(3 + bIdx);
    wsScore[`${col}${totalRowIndex}`] = {
      t: 'n',
      v: 0,
      f: `ROUND(SUMPRODUCT($C$${startRow}:$C$${endRow},${col}${startRow}:${col}${endRow})/100,2)`,
    };
  });
  wsScore['!cols'] = [{ wch: 42 }, { wch: 10 }, { wch: 12 }, ...bidders.map(() => ({ wch: 16 }))];
  XLSX.utils.book_append_sheet(wb, wsScore, 'מחשבון אמות מידה');

  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return new Uint8Array(out);
}

// =========================================================================
// 2. מכתב לזוכה / מכתב למציעים שלא זכו
// =========================================================================
export interface WinnerLetterInput {
  mode: 'WINNER' | 'LOSER';
  recipientName: string;
  recipientCompanyId: string;
  winningAmountNis: string;
  decisionDate: string;
  contractSignDeadlineDays: number;
  winnerNameForLoserNotice?: string;
}

export async function buildAwardLetterDocx(
  doc: AssembledDocument,
  input: WinnerLetterInput,
): Promise<Uint8Array> {
  const { header, footer } = createHeaderFooter(
    doc.municipality.officialName,
    doc.municipality.departmentName,
    doc.tenderNumber,
    false,
  );
  const isWinner = input.mode === 'WINNER';

  const children = [
    makeParagraph([makeRun(`תאריך: ${input.decisionDate || new Date().toLocaleDateString('he-IL')}`, { size: 22 })]),
    makeParagraph([
      makeRun(`לכבוד: ${input.recipientName || 'שם המציע'} (ח.פ. ${input.recipientCompanyId || '________'})`, {
        bold: true,
        size: 24,
      }),
    ]),
    makeParagraph(
      [
        makeRun(
          isWinner
            ? `הנדון: הודעה על זכייה ב${doc.procurementTypeLabel} מס׳ ${doc.tenderNumber} — ${doc.tenderTitle}`
            : `הנדון: הודעה על תוצאות ${doc.procurementTypeLabel} מס׳ ${doc.tenderNumber} — ${doc.tenderTitle}`,
          { bold: true, size: 26, color: COLOR_NAVY },
        ),
      ],
      { heading: HeadingLevel.HEADING_1, spacingBefore: 160 },
    ),
    ...(isWinner
      ? [
          makeParagraph([
            makeRun(
              `אנו שמחים להודיעכם כי בישיבת ${doc.municipality.committeeName} של ${doc.municipality.officialName} מיום ${input.decisionDate}, הוחלט לבחור בהצעתכם כהצעה הזוכה ב${doc.procurementTypeLabel} שבנדון, בסך של ${input.winningAmountNis || '______'} ש״ח (בכפוף לתנאי המכרז).`,
            ),
          ]),
          makeParagraph([
            makeRun(
              `לצורך השלמת ההתקשרות וחתימה על ההסכם, הנכם נדרשים להמציא ל${doc.municipality.departmentName} בתוך ${input.contractSignDeadlineDays} ימים מקבלת הודעה זו את כלל המסמכים הבאים:`,
            ),
          ]),
          buildAccessibleTable(
            ['מס׳', 'מסמך נדרש להשלמת הזכייה'],
            [
              ['1', `חוזה ההתקשרות (חלק ג׳) חתום על ידי מורשי החתימה ובצירוף אישור עו״ד.`],
              [
                '2',
                `ערבות ביצוע בנקאית אוטונומית בשיעור ${doc.wizardData.contract.performanceGuaranteePercent}% משווי ההתקשרות, בתוקף ל-${doc.wizardData.contract.performanceGuaranteeExtraDays} ימים לאחר תום ההסכם.`,
              ],
              ['3', 'אישור קיום ביטוחים חתום על ידי המבטח בהתאם לנספח 2 לחוזה.'],
              ['4', 'אישורי ניהול ספרים וניכוי מס במקור תקפים ופרטי חשבון בנק להעברה.'],
            ],
          ),
          makeParagraph([
            makeRun('יובהר כי הודעה זו מותנית בחתימת מורשי החתימה של הרשות על ההסכם ובהמצאת כלל המסמכים הנדרשים במועד.'),
          ]),
        ]
      : [
          makeParagraph([
            makeRun(
              `אנו מודים לכם על השתתפותכם ב${doc.procurementTypeLabel} מס׳ ${doc.tenderNumber} של ${doc.municipality.officialName}.`,
            ),
          ]),
          makeParagraph([
            makeRun(
              `בישיבת ${doc.municipality.committeeName} מיום ${input.decisionDate}, הוחלט לבחור בהצעת ${input.winnerNameForLoserNotice || 'המציע הזוכה'} כהצעה הזוכה, ועל כן הצעתכם לא נבחרה במכרז זה.`,
            ),
          ]),
          makeParagraph([
            makeRun(
              `בהתאם לתקנות העיריות (מכרזים), הנכם רשאים לפנות ל${doc.municipality.departmentName} בדוא״ל ${doc.municipality.contactEmail} בתוך 30 ימים בבקשה לעיון בפרוטוקול הוועדה ובמסמכים המותרים בעיון. ערבות ההצעה שהפקדתם תוחזר אליכם במשרדי המחלקה.`,
            ),
          ]),
        ]),
    makeParagraph(
      [makeRun(`בברכה,\n${doc.municipality.departmentName} | ${doc.municipality.officialName}`, { bold: true })],
      { spacingBefore: 240 },
    ),
  ];

  return packDocToBytes(
    new Document({
      title: isWinner ? `מכתב זכייה — מכרז ${doc.tenderNumber}` : `הודעה למציע — מכרז ${doc.tenderNumber}`,
      creator: 'מערכת מכרזית (Michrazit)',
      sections: [{ headers: { default: header }, footers: { default: footer }, children }],
    }),
  );
}

// =========================================================================
// 3. פרוטוקול שאלות ותשובות הבהרה
// =========================================================================
export interface ClarificationQA {
  id: string;
  sectionRef: string;
  question: string;
  answer: string;
}

export async function buildClarificationsProtocolDocx(
  doc: AssembledDocument,
  protocolNumber: number,
  protocolDate: string,
  items: ClarificationQA[],
): Promise<Uint8Array> {
  const { header, footer } = createHeaderFooter(
    doc.municipality.officialName,
    doc.municipality.departmentName,
    doc.tenderNumber,
    true,
  );

  const children = [
    makeParagraph(
      [makeRun(`פרוטוקול שאלות ותשובות הבהרה מס׳ ${protocolNumber}`, { bold: true, size: 30, color: COLOR_NAVY })],
      { heading: HeadingLevel.TITLE, alignment: AlignmentType.CENTER, spacingAfter: 60 },
    ),
    makeParagraph(
      [makeRun(`${doc.municipality.officialName} | ${doc.procurementTypeLabel} מס׳ ${doc.tenderNumber} — ${doc.tenderTitle}`, { bold: true, size: 22, color: COLOR_BLUE })],
      { alignment: AlignmentType.CENTER, spacingAfter: 120 },
    ),
    makeParagraph([
      makeRun(
        `תאריך פרסום הפרוטוקול: ${protocolDate}. פרוטוקול זה מהווה חלק בלתי נפרד ממסמכי המכרז ומחייב את כלל המציעים. יש לחתום על פרוטוקול זה ולצרפו למעטפת ההצעה.`,
        { bold: true },
      ),
    ]),
    buildAccessibleTable(
      ['מס׳', 'הפניה לסעיף', 'שאלת המציע', 'תשובת הרשות המחייבת'],
      items.map((qa, idx) => [String(idx + 1), qa.sectionRef || 'כללי', qa.question, qa.answer]),
    ),
    makeParagraph(
      [makeRun('אישור וחתימת המציע: אנו מאשרים כי קראנו והבנו את כלל תשובות ההבהרה שבפרוטוקול זה.\nשם המציע: _________________ | חתימה וחותמת: _________________ | תאריך: ___________', { bold: true })],
      { spacingBefore: 240, shadingFill: 'F8FAFC' },
    ),
  ];

  return packDocToBytes(
    new Document({
      title: `פרוטוקול הבהרות ${protocolNumber} — מכרז ${doc.tenderNumber}`,
      creator: 'מערכת מכרזית (Michrazit)',
      sections: [{ headers: { default: header }, footers: { default: footer }, children }],
    }),
  );
}

// =========================================================================
// 4. הודעה על כוונה להתקשר עם ספק יחיד (מבוסס נוסח תקנה 3(4) של ב"ש!)
// =========================================================================
export interface SingleSupplierInput {
  procedureNumber: string;
  supplierName: string;
  serviceTitle: string;
  estimatedAmountNis: number;
  professionalJustification: string;
  objectionDeadlineDate: string;
  objectionDeadlineTime: string;
  professionalReviewerName: string;
  professionalReviewerRole: string;
}

export async function buildSingleSupplierDocx(
  municipality: MunicipalityProfile,
  input: SingleSupplierInput,
): Promise<Uint8Array> {
  const { header, footer } = createHeaderFooter(
    municipality.officialName,
    municipality.departmentName,
    input.procedureNumber || 'ספק-יחיד',
    false,
  );

  const children = [
    makeParagraph(
      [makeRun(municipality.officialName, { bold: true, size: 32, color: COLOR_NAVY })],
      { alignment: AlignmentType.CENTER, spacingAfter: 40 },
    ),
    makeParagraph(
      [makeRun(`${municipality.departmentName} | ${municipality.address} | טל׳ ${municipality.contactPhone}`, { size: 20 })],
      { alignment: AlignmentType.CENTER, spacingAfter: 200 },
    ),
    makeParagraph(
      [makeRun(`הודעה על כוונה להתקשר עם ספק יחיד — הליך מס׳ ${input.procedureNumber}`, { bold: true, size: 28, color: COLOR_BLUE })],
      { heading: HeadingLevel.TITLE, alignment: AlignmentType.CENTER, spacingAfter: 100 },
    ),
    makeParagraph(
      [makeRun(`בנושא: ${input.serviceTitle}`, { bold: true, size: 24, color: COLOR_NAVY })],
      { alignment: AlignmentType.CENTER, spacingAfter: 180 },
    ),
    makeParagraph([
      makeRun(
        `בהתאם להוראות תקנה 3(4) לתקנות העיריות (מכרזים), התשמ״ח-1987, מודיעה בזאת ${municipality.officialName} על כוונתה להתקשר עם `,
      ),
      makeRun(input.supplierName || 'שם הספק', { bold: true, highlight: true }),
      makeRun(` לצורך מתן השירותים / אספקת הטובין בנושא "${input.serviceTitle}" בהיקף מוערך של `),
      makeRun(`${Math.round(input.estimatedAmountNis || 0).toLocaleString('he-IL')} ש״ח`, { bold: true, highlight: true }),
      makeRun('.'),
    ]),
    makeParagraph(
      [makeRun('תמצית חוות הדעת המקצועית:', { bold: true, size: 24, color: COLOR_NAVY })],
      { heading: HeadingLevel.HEADING_1, spacingBefore: 160 },
    ),
    makeParagraph([
      makeRun(
        `בהתאם לבדיקה ולחוות הדעת של הגורם המקצועי ב${municipality.officialName} (${input.professionalReviewerName}, ${input.professionalReviewerRole}), ${input.supplierName} הינו/הינה היחיד/ה המסוגל/ת לבצע את ההתקשרות בהתאם לצרכיה הספציפיים של הרשות, מהנימוקים הבאים:`,
      ),
    ]),
    makeParagraph([makeRun(input.professionalJustification, { highlight: true })], {
      shadingFill: 'FEFCE8',
      borderRightColor: 'CA8A04',
    }),
    makeParagraph(
      [makeRun('אפשרות להגשת השגות / פניות מספקים נוספים:', { bold: true, size: 24, color: COLOR_NAVY })],
      { heading: HeadingLevel.HEADING_1, spacingBefore: 180 },
    ),
    makeParagraph([
      makeRun(
        `כל המעוניין לקבל מידע נוסף בדבר השירותים המבוקשים או הסבור כי גם הוא מסוגל להעניק את השירותים הללו בהתאם לדרישות הרשות, מוזמן לפנות בכתב אל ${municipality.departmentName} בדוא״ל ${municipality.contactEmail} לא יאוחר מיום ${input.objectionDeadlineDate} עד השעה ${input.objectionDeadlineTime}, ולוודא את קבלת הפנייה בטלפון ${municipality.contactPhone}.`,
      ),
    ]),
    makeParagraph([
      makeRun('לכל פנייה יש לצרף פרטי התקשרות מלאים (שם מלא, ח.פ., כתובת, טלפון ודוא״ל) ואסמכתאות המוכיחות את היכולת לספק את השירות.'),
    ]),
  ];

  return packDocToBytes(
    new Document({
      title: `הודעת ספק יחיד ${input.procedureNumber} — ${input.supplierName}`,
      creator: 'מערכת מכרזית (Michrazit)',
      sections: [{ headers: { default: header }, footers: { default: footer }, children }],
    }),
  );
}
