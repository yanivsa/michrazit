import JSZip from 'jszip';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import type { AssembledDocument, AssembledSection, TextRunSegment } from '../types/tender';

const FONT_HE = 'Arial';
const COLOR_NAVY = '0F2942';
const COLOR_BLUE = '1E40AF';
const COLOR_SLATE = '334155';
const COLOR_MUTED = '64748B';
const BORDER_LIGHT = 'CBD5E1';

function parseDataUrlImage(
  dataUrl?: string,
): { data: Uint8Array; type: 'png' | 'jpg' | 'gif' | 'bmp' } | null {
  if (!dataUrl) return null;
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|gif|bmp);base64,(.+)$/i);
  if (!match) return null;
  const rawType = match[1].toLowerCase();
  const type = rawType === 'jpeg' ? 'jpg' : (rawType as 'png' | 'jpg' | 'gif' | 'bmp');
  const b64 = match[2];
  try {
    if (typeof Buffer !== 'undefined') {
      return { data: new Uint8Array(Buffer.from(b64, 'base64')), type };
    }
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return { data: bytes, type };
  } catch {
    return null;
  }
}

export function makeRun(
  text: string,
  opts?: {
    bold?: boolean;
    size?: number;
    color?: string;
    highlight?: boolean;
    italics?: boolean;
  },
): TextRun {
  return new TextRun({
    text,
    bold: opts?.bold,
    italics: opts?.italics,
    size: opts?.size ?? 22,
    color: opts?.color ?? '0F172A',
    font: FONT_HE,
    rightToLeft: true,
    language: { value: 'he-IL', bidirectional: 'he-IL' },
    highlight: opts?.highlight ? 'yellow' : undefined,
  });
}

export function makeParagraph(
  children: TextRun[],
  opts?: {
    heading?: (typeof HeadingLevel)[keyof typeof HeadingLevel];
    alignment?: (typeof AlignmentType)[keyof typeof AlignmentType];
    spacingBefore?: number;
    spacingAfter?: number;
    pageBreakBefore?: boolean;
    shadingFill?: string;
    borderRightColor?: string;
  },
): Paragraph {
  return new Paragraph({
    children,
    heading: opts?.heading,
    alignment: opts?.alignment ?? AlignmentType.RIGHT,
    bidirectional: true,
    pageBreakBefore: opts?.pageBreakBefore,
    spacing: {
      before: opts?.spacingBefore ?? 80,
      after: opts?.spacingAfter ?? 120,
      line: 276,
    },
    shading: opts?.shadingFill
      ? { type: ShadingType.CLEAR, fill: opts.shadingFill, color: 'auto' }
      : undefined,
    border: opts?.borderRightColor
      ? {
          right: {
            style: BorderStyle.SINGLE,
            size: 18,
            color: opts.borderRightColor,
            space: 8,
          },
        }
      : undefined,
  });
}

function segmentsToRuns(segments: TextRunSegment[], highlightChanges: boolean): TextRun[] {
  return segments.map((s) =>
    makeRun(s.text, {
      bold: s.bold,
      highlight: highlightChanges && Boolean(s.highlight),
    }),
  );
}

export function buildAccessibleTable(
  headers: string[],
  rows: string[][],
  highlightDynamicCells = false,
): Table {
  const colWidthPct = Math.floor(100 / Math.max(headers.length, 1));

  const headerRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: headers.map(
      (h) =>
        new TableCell({
          width: { size: colWidthPct, type: WidthType.PERCENTAGE },
          shading: { type: ShadingType.CLEAR, fill: COLOR_NAVY, color: 'auto' },
          margins: { top: 100, bottom: 100, left: 120, right: 120 },
          children: [
            makeParagraph([makeRun(h, { bold: true, color: 'FFFFFF', size: 22 })], {
              spacingBefore: 20,
              spacingAfter: 20,
            }),
          ],
        }),
    ),
  });

  const bodyRows = rows.map(
    (row, rowIdx) =>
      new TableRow({
        cantSplit: true,
        children: row.map((cellText, colIdx) => {
          const fill =
            highlightDynamicCells && colIdx > 0
              ? 'FEF9C3'
              : rowIdx % 2 === 1
                ? 'F8FAFC'
                : 'FFFFFF';
          return new TableCell({
            width: { size: colWidthPct, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, fill, color: 'auto' },
            margins: { top: 90, bottom: 90, left: 120, right: 120 },
            children: [
              makeParagraph(
                [
                  makeRun(cellText, {
                    bold: colIdx === 0,
                    size: 22,
                    highlight: highlightDynamicCells && colIdx > 0,
                  }),
                ],
                { spacingBefore: 20, spacingAfter: 20 },
              ),
            ],
          });
        }),
      }),
  );

  return new Table({
    visuallyRightToLeft: true,
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_LIGHT },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER_LIGHT },
      left: { style: BorderStyle.SINGLE, size: 4, color: BORDER_LIGHT },
      right: { style: BorderStyle.SINGLE, size: 4, color: BORDER_LIGHT },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: BORDER_LIGHT },
      insideVertical: { style: BorderStyle.SINGLE, size: 4, color: BORDER_LIGHT },
    },
    rows: [headerRow, ...bodyRows],
  });
}

export function createHeaderFooter(
  municipalityName: string,
  departmentName: string,
  tenderNumber: string,
  includeBidderSignature = true,
) {
  const header = new Header({
    children: [
      makeParagraph(
        [
          makeRun(
            `${municipalityName} | ${departmentName} | הליך מס׳ ${tenderNumber}${
              includeBidderSignature ? '   |   חתימת המציע: ____________' : ''
            }`,
            { size: 18, color: COLOR_MUTED },
          ),
        ],
        { spacingBefore: 0, spacingAfter: 40 },
      ),
    ],
  });

  const footer = new Footer({
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        bidirectional: true,
        children: [
          makeRun('עמוד ', { size: 18, color: COLOR_MUTED }),
          new TextRun({
            children: [PageNumber.CURRENT],
            size: 18,
            color: COLOR_MUTED,
            font: FONT_HE,
          }),
          makeRun(' מתוך ', { size: 18, color: COLOR_MUTED }),
          new TextRun({
            children: [PageNumber.TOTAL_PAGES],
            size: 18,
            color: COLOR_MUTED,
            font: FONT_HE,
          }),
          makeRun(' | הופק במערכת מכרזית (מסמך נגיש)', { size: 18, color: COLOR_MUTED }),
        ],
      }),
    ],
  });

  return { header, footer };
}

export async function packDocToBytes(wordDoc: Document): Promise<Uint8Array> {
  if (typeof Packer.toArrayBuffer === 'function') {
    const ab = await Packer.toArrayBuffer(wordDoc);
    return new Uint8Array(ab);
  }
  const b64 = await Packer.toBase64String(wordDoc);
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function appendSectionsToChildren(
  children: Array<Paragraph | Table>,
  sections: AssembledSection[],
  highlightChanges: boolean,
  pageBreakPerPart = true,
) {
  let currentPart = '';
  for (const section of sections) {
    if (section.part !== currentPart) {
      currentPart = section.part;
      children.push(
        makeParagraph(
          [makeRun(section.partTitle, { bold: true, size: 30, color: COLOR_NAVY })],
          {
            heading: HeadingLevel.HEADING_1,
            pageBreakBefore: pageBreakPerPart,
            spacingBefore: 120,
            spacingAfter: 180,
            shadingFill: 'EFF6FF',
            borderRightColor: COLOR_BLUE,
          },
        ),
      );
    }

    children.push(
      makeParagraph(
        [makeRun(`${section.number}. ${section.title}`, { bold: true, size: 26, color: COLOR_BLUE })],
        { heading: HeadingLevel.HEADING_2, spacingBefore: 200, spacingAfter: 100 },
      ),
    );

    for (const clause of section.clauses) {
      if (clause.title) {
        children.push(
          makeParagraph(
            [makeRun(`${clause.number}  ${clause.title}`, { bold: true, size: 24, color: COLOR_NAVY })],
            { heading: HeadingLevel.HEADING_3, spacingBefore: 140, spacingAfter: 60 },
          ),
        );
      }

      children.push(
        makeParagraph(segmentsToRuns(clause.segments, highlightChanges), {
          spacingBefore: 40,
          spacingAfter: 110,
        }),
      );

      if (clause.table) {
        children.push(
          buildAccessibleTable(
            clause.table.headers,
            clause.table.rows,
            highlightChanges && Boolean(clause.table.highlightDynamicCells),
          ),
          makeParagraph([makeRun('')], { spacingBefore: 40, spacingAfter: 60 }),
        );
      }
    }
  }
}

function appendCoverHeader(
  children: Array<Paragraph | Table>,
  doc: AssembledDocument,
  subtitle: string,
  highlightChanges: boolean,
) {
  const logoImage = parseDataUrlImage(doc.municipality.logoDataUrl);
  if (logoImage) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        bidirectional: true,
        spacing: { before: 100, after: 180 },
        children: [
          new ImageRun({
            type: logoImage.type,
            data: logoImage.data,
            transformation: { width: 105, height: 105 },
            altText: {
              name: 'municipality-logo',
              title: `סמל ${doc.municipality.officialName}`,
              description: `הסמל הרשמי של ${doc.municipality.officialName}`,
            },
          }),
        ],
      }),
    );
  }

  children.push(
    makeParagraph(
      [
        makeRun(doc.municipality.officialName, {
          bold: true,
          size: 36,
          color: COLOR_NAVY,
          highlight: highlightChanges,
        }),
      ],
      { alignment: AlignmentType.CENTER, spacingBefore: 120, spacingAfter: 60 },
    ),
    makeParagraph(
      [
        makeRun(
          `${doc.municipality.departmentName} | ${doc.municipality.address} | טל׳ ${doc.municipality.contactPhone} | ${doc.municipality.contactEmail}`,
          { size: 20, color: COLOR_SLATE },
        ),
      ],
      { alignment: AlignmentType.CENTER, spacingBefore: 0, spacingAfter: 240 },
    ),
    makeParagraph(
      [
        makeRun(`${doc.procurementTypeLabel} מס׳ ${doc.tenderNumber} — ${subtitle}`, {
          bold: true,
          size: 30,
          color: COLOR_BLUE,
          highlight: highlightChanges,
        }),
      ],
      { heading: HeadingLevel.TITLE, alignment: AlignmentType.CENTER, spacingAfter: 100 },
    ),
    makeParagraph(
      [
        makeRun(doc.tenderTitle, {
          bold: true,
          size: 26,
          color: COLOR_NAVY,
          highlight: highlightChanges,
        }),
      ],
      { alignment: AlignmentType.CENTER, spacingAfter: 240 },
    ),
  );
}

function appendDisclaimer(children: Array<Paragraph | Table>, doc: AssembledDocument) {
  children.push(
    makeParagraph(
      [
        makeRun('הצהרה משפטית: ', { bold: true, size: 20, color: COLOR_NAVY }),
        makeRun(
          `יודגש כי הפקת מסמכי המכרז באמצעות מערכת "מכרזית" אינה יוצרת יחסי עו״ד-לקוח וכי המסמך המופק מהווה טיוטה מקצועית בלבד, המחייבת בחינה ואישור של ${doc.municipality.legalAdvisorTitle} וועדת המכרזים לפני פרסום.`,
          { size: 20, color: COLOR_SLATE },
        ),
      ],
      { spacingBefore: 240, shadingFill: 'F8FAFC', borderRightColor: COLOR_SLATE },
    ),
  );
}

/**
 * Full combined tender booklet (all 3 parts) — preserved for quick export + verification.
 */
export async function buildTenderDocx(
  doc: AssembledDocument,
  options: { highlightChanges: boolean },
): Promise<Uint8Array> {
  const children: Array<Paragraph | Table> = [];
  appendCoverHeader(children, doc, 'חוברת מכרז והסכם מלאה', options.highlightChanges);

  children.push(
    buildAccessibleTable(
      ['פרט מרכזי', 'ערך'],
      [
        ['סוג הליך וקטגוריה', `${doc.procurementTypeLabel} | ${doc.categoryLabel}`],
        ['מתכונת', doc.procedureLabel],
        ['מספר זוכים', doc.executiveSummary.winnersSummary],
        ['תקופת ההתקשרות', doc.executiveSummary.contractPeriodLabel],
        ...doc.executiveSummary.keyDates.map((d) => [d.label, d.value]),
        ['מיקום תיבת המכרזים', doc.municipality.tenderBoxLocation],
        ['קבלת קהל ודוא״ל נגישות', `${doc.municipality.officeHours} | ${doc.municipality.accessibilityEmail}`],
      ],
      options.highlightChanges,
    ),
  );

  if (options.highlightChanges) {
    children.push(
      makeParagraph(
        [
          makeRun('הערת בקרה ליועץ המשפטי: ', { bold: true, color: COLOR_NAVY }),
          makeRun(
            'טקסט המסומן בהדגשה צהובה מייצג ערכים וסעיפים שנקבעו דינמית מתשובות האשף. להפקת נוסח נקי לפרסום, הורידו את הגרסה ללא סימון צהוב.',
            { highlight: true },
          ),
        ],
        { spacingBefore: 220, shadingFill: 'FEFCE8', borderRightColor: 'CA8A04' },
      ),
    );
  }

  children.push(
    makeParagraph(
      [makeRun('תוכן עניינים — מבנה החוברת', { bold: true, size: 28, color: COLOR_NAVY })],
      { heading: HeadingLevel.HEADING_1, pageBreakBefore: true, spacingAfter: 160 },
    ),
    buildAccessibleTable(
      ['חלק', 'מספר / נספח', 'כותרת הפרק'],
      doc.sections.map((s) => [s.partTitle, s.number, s.title]),
      false,
    ),
  );

  appendSectionsToChildren(children, doc.sections, options.highlightChanges, true);
  children.push(new Paragraph({ children: [new PageBreak()] }));
  appendDisclaimer(children, doc);

  const { header, footer } = createHeaderFooter(
    doc.municipality.officialName,
    doc.municipality.departmentName,
    doc.tenderNumber,
    true,
  );

  return packDocToBytes(
    new Document({
      title: `${doc.procurementTypeLabel} מס׳ ${doc.tenderNumber} — ${doc.tenderTitle}`,
      subject: `${doc.categoryLabel} | ${doc.municipality.officialName}`,
      creator: 'מערכת מכרזית (Michrazit)',
      sections: [{ headers: { default: header }, footers: { default: footer }, children }],
    }),
  );
}

/**
 * Suite File 1/5: מסמך המכרז המלא (חלק א׳ בלבד — הקדמה, תנאי סף, אמות מידה, כללי משחק)
 */
export async function buildTenderBodyOnlyDocx(
  doc: AssembledDocument,
  options: { highlightChanges: boolean },
): Promise<Uint8Array> {
  const children: Array<Paragraph | Table> = [];
  appendCoverHeader(children, doc, 'מסמך תנאי המכרז (חלק א׳)', options.highlightChanges);
  const partA = doc.sections.filter((s) => s.part === 'PART_A_TENDER');
  appendSectionsToChildren(children, partA, options.highlightChanges, false);
  appendDisclaimer(children, doc);
  const { header, footer } = createHeaderFooter(
    doc.municipality.officialName,
    doc.municipality.departmentName,
    doc.tenderNumber,
    true,
  );
  return packDocToBytes(
    new Document({
      title: `מכרז ${doc.tenderNumber} — ${doc.tenderTitle}`,
      creator: 'מערכת מכרזית (Michrazit)',
      sections: [{ headers: { default: header }, footers: { default: footer }, children }],
    }),
  );
}

/**
 * Suite File 2/5: הסכם ההתקשרות ונספחיו (חלק ג׳ בלבד)
 */
export async function buildContractOnlyDocx(
  doc: AssembledDocument,
  options: { highlightChanges: boolean },
): Promise<Uint8Array> {
  const children: Array<Paragraph | Table> = [];
  appendCoverHeader(children, doc, 'הסכם ההתקשרות ונספחיו (חלק ג׳)', options.highlightChanges);
  const partC = doc.sections.filter((s) => s.part === 'PART_C_CONTRACT');
  appendSectionsToChildren(children, partC, options.highlightChanges, false);
  appendDisclaimer(children, doc);
  const { header, footer } = createHeaderFooter(
    doc.municipality.officialName,
    doc.municipality.departmentName,
    doc.tenderNumber,
    true,
  );
  return packDocToBytes(
    new Document({
      title: `חוזה ${doc.tenderNumber} — ${doc.tenderTitle}`,
      creator: 'מערכת מכרזית (Michrazit)',
      sections: [{ headers: { default: header }, footers: { default: footer }, children }],
    }),
  );
}

/**
 * Suite File 3/5: טופס ההצעה, טבלת הצעת המחיר, התצהירים ונוסח ערבות הצעה (חלק ב׳ בלבד)
 */
export async function buildBidFormOnlyDocx(
  doc: AssembledDocument,
  options: { highlightChanges: boolean },
): Promise<Uint8Array> {
  const children: Array<Paragraph | Table> = [];
  appendCoverHeader(children, doc, 'טופס ההצעה, תצהירים וערבות (חלק ב׳)', options.highlightChanges);
  const partB = doc.sections.filter((s) => s.part === 'PART_B_TENDER_APPENDICES');
  appendSectionsToChildren(children, partB, options.highlightChanges, false);
  appendDisclaimer(children, doc);
  const { header, footer } = createHeaderFooter(
    doc.municipality.officialName,
    doc.municipality.departmentName,
    doc.tenderNumber,
    true,
  );
  return packDocToBytes(
    new Document({
      title: `טופס ההצעה ${doc.tenderNumber} — ${doc.tenderTitle}`,
      creator: 'מערכת מכרזית (Michrazit)',
      sections: [{ headers: { default: header }, footers: { default: footer }, children }],
    }),
  );
}

/**
 * Suite File 4/5: תמצית מנהלים (לשימוש פנימי בלבד)
 */
export async function buildExecutiveSummaryDocx(doc: AssembledDocument): Promise<Uint8Array> {
  const s = doc.executiveSummary;
  const { header, footer } = createHeaderFooter(
    doc.municipality.officialName,
    doc.municipality.departmentName,
    doc.tenderNumber,
    false,
  );

  const children: Array<Paragraph | Table> = [
    makeParagraph(
      [makeRun(`תמצית מנהלים — ${s.tenderTitle}`, { bold: true, size: 30, color: COLOR_NAVY })],
      { heading: HeadingLevel.TITLE, alignment: AlignmentType.CENTER, spacingAfter: 60 },
    ),
    makeParagraph(
      [makeRun('- לשימוש פנימי בלבד (מקבלי החלטות וועדת המכרזים) -', { bold: true, size: 22, color: COLOR_BLUE })],
      { alignment: AlignmentType.CENTER, spacingAfter: 200 },
    ),
    makeParagraph(
      [makeRun('1. עיקרי ההליך והתקציב', { bold: true, size: 26, color: COLOR_NAVY })],
      { heading: HeadingLevel.HEADING_1 },
    ),
    buildAccessibleTable(
      ['פרמטר', 'ערך'],
      [
        ['רשות מקומית', s.municipalityName],
        ['סוג הליך וקטגוריה', `${s.procurementTypeLabel} מס׳ ${s.tenderNumber} | ${s.categoryLabel}`],
        ['מתכונת וזוכים', `${s.procedureLabel} | ${s.winnersSummary}`],
        ['תקופת התקשרות ואופציות', s.contractPeriodLabel],
        ['אומדן תקציבי (פנימי)', s.estimatedBudgetFormatted],
        ['הוכן על ידי', s.preparedBy],
        ['ציון מוכנות משפטית', `${s.linterSummary.score}/100 (${s.linterSummary.errorCount} שגיאות, ${s.linterSummary.warningCount} אזהרות)`],
      ],
    ),
    makeParagraph(
      [makeRun('2. לוחות זמנים מרכזיים', { bold: true, size: 26, color: COLOR_NAVY })],
      { heading: HeadingLevel.HEADING_1, spacingBefore: 180 },
    ),
    buildAccessibleTable(['אבן דרך', 'מועד'], s.keyDates.map((d) => [d.label, d.value])),
    makeParagraph(
      [makeRun('3. תנאי סף מרכזיים', { bold: true, size: 26, color: COLOR_NAVY })],
      { heading: HeadingLevel.HEADING_1, spacingBefore: 180 },
    ),
    ...s.thresholdConditionsSummary.map((line, i) =>
      makeParagraph([makeRun(`${i + 1}. ${line}`)], { spacingAfter: 50 }),
    ),
    makeParagraph(
      [makeRun('4. אמות מידה להכרעה', { bold: true, size: 26, color: COLOR_NAVY })],
      { heading: HeadingLevel.HEADING_1, spacingBefore: 180 },
    ),
    buildAccessibleTable(
      ['אמת מידה', 'סוג', 'משקל'],
      s.evaluationWeightsSummary.map((w) => [w.title, w.type === 'PRICE' ? 'מחיר' : 'איכות', `${w.weight}%`]),
    ),
    makeParagraph(
      [makeRun('5. ערבויות, ביטוחים וממצאי בקרה', { bold: true, size: 26, color: COLOR_NAVY })],
      { heading: HeadingLevel.HEADING_1, spacingBefore: 180 },
    ),
    ...s.guaranteesSummary.map((g) => makeParagraph([makeRun(`• ${g}`)], { spacingAfter: 50 })),
    ...(s.linterSummary.openWarnings.length === 0
      ? [makeParagraph([makeRun('✓ לא נמצאו התרעות פתוחות בבקרה המשפטית.', { bold: true, color: '15803D' })])]
      : s.linterSummary.openWarnings.map((w) =>
          makeParagraph([makeRun(`• ${w}`, { highlight: true })], { spacingAfter: 50 }),
        )),
  ];

  appendDisclaimer(children, doc);

  return packDocToBytes(
    new Document({
      title: `תמצית מנהלים — ${doc.tenderNumber}`,
      creator: 'מערכת מכרזית (Michrazit)',
      sections: [{ headers: { default: header }, footers: { default: footer }, children }],
    }),
  );
}

/**
 * Suite File 5/5: דוח שינויים מהתבנית ובקרת איכות ליועץ המשפטי
 */
export async function buildLegalReviewDocx(doc: AssembledDocument): Promise<Uint8Array> {
  const { header, footer } = createHeaderFooter(
    doc.municipality.officialName,
    doc.municipality.departmentName,
    doc.tenderNumber,
    false,
  );
  const r = doc.linterReport;

  const children: Array<Paragraph | Table> = [
    makeParagraph(
      [makeRun('דוח שינויים מתבנית האב ובקרת איכות משפטית ליועמ״ש', { bold: true, size: 30, color: COLOR_NAVY })],
      { heading: HeadingLevel.TITLE, alignment: AlignmentType.CENTER, spacingAfter: 100 },
    ),
    makeParagraph(
      [makeRun(`${doc.municipality.officialName} | ${doc.procurementTypeLabel} מס׳ ${doc.tenderNumber}`, { bold: true, size: 24, color: COLOR_BLUE })],
      { alignment: AlignmentType.CENTER, spacingAfter: 180 },
    ),
    buildAccessibleTable(
      ['מדד בקרה', 'תוצאה'],
      [
        ['ציון מוכנות משפטית', `${r.score} / 100`],
        ['שגיאות חוסמות (ERROR)', String(r.errorCount)],
        ['אזהרות לתשומת לב (WARNING)', String(r.warningCount)],
        ['סה״כ סעיפים בחוברת', String(doc.totalClauseCount)],
        ['סעיפים שהשתנו מתבנית האב (מסומנים בצהוב)', String(doc.changesFromMaster.length)],
      ],
    ),
    makeParagraph(
      [makeRun('1. ריכוז כל הסעיפים שהשתנו לעומת תבנית האב', { bold: true, size: 26, color: COLOR_NAVY })],
      { heading: HeadingLevel.HEADING_1, spacingBefore: 200 },
    ),
    buildAccessibleTable(
      ['פרק', 'סעיף', 'ערכים דינמיים שהוזרקו'],
      doc.changesFromMaster.map((c) => [
        c.sectionTitle,
        `${c.clauseNumber} ${c.clauseTitle}`,
        c.dynamicValues.join(' | ') || c.reason,
      ]),
      true,
    ),
    makeParagraph(
      [makeRun('2. ממצאי בקרת איכות משפטית', { bold: true, size: 26, color: COLOR_NAVY })],
      { heading: HeadingLevel.HEADING_1, spacingBefore: 200 },
    ),
    ...(r.findings.length === 0
      ? [makeParagraph([makeRun('✓ כל הבדיקות הדטרמיניסטיות עברו בהצלחה ללא שגיאות או אזהרות.', { bold: true, color: '15803D' })])]
      : [
          buildAccessibleTable(
            ['חומרה', 'שלב', 'ממצא והמלצה לתיקון', 'בסיס משפטי'],
            r.findings.map((f) => [
              f.severity === 'ERROR' ? 'שגיאה חוסמת' : 'אזהרה',
              `שלב ${f.step} (${f.fieldLabel})`,
              `${f.title}: ${f.suggestion}`,
              f.legalBasis,
            ]),
          ),
        ]),
    makeParagraph(
      [makeRun('3. צ׳קליסט חתימת יועץ משפטי לפני פרסום', { bold: true, size: 26, color: COLOR_NAVY })],
      { heading: HeadingLevel.HEADING_1, spacingBefore: 200 },
    ),
    buildAccessibleTable(
      ['סטטוס', 'סעיף לבדיקה'],
      [
        ['☐', 'בדיקת כל הסעיפים המסומנים בצהוב בטיוטת המכרז'],
        ['☐', 'אישור סופי של תנאי הסף (סעיף 2א — תכלית, מידתיות, היעדר תפירה)'],
        ['☐', 'אישור גבולות האחריות בנספח הביטוחים עם יועץ הביטוח של הרשות'],
        ['☐', 'אימות נוסח ערבות הצעה וערבות ביצוע בהתאם להנחיות המעודכנות'],
        ['☐', 'אישור לוחות הזמנים וזמינות ועדת המכרזים'],
      ],
    ),
  ];

  appendDisclaimer(children, doc);

  return packDocToBytes(
    new Document({
      title: `דוח שינויים ובקרה ליועמ״ש — ${doc.tenderNumber}`,
      creator: 'מערכת מכרזית (Michrazit)',
      sections: [{ headers: { default: header }, footers: { default: footer }, children }],
    }),
  );
}

/**
 * Builds the full 5-file Export Suite ZIP package (matching the user's spec)
 */
export async function buildTenderSuiteZip(
  doc: AssembledDocument,
  options: { highlightChanges: boolean },
): Promise<Uint8Array> {
  const safeNum = (doc.tenderNumber || 'tender').replace(/[^\w\u0590-\u05ff-]+/g, '_');
  const safeTitle = (doc.tenderTitle || 'מכרז')
    .replace(/[^\w\u0590-\u05ff-]+/g, '_')
    .slice(0, 32);

  const [tenderDoc, contractDoc, bidFormDoc, summaryDoc, changesDoc] = await Promise.all([
    buildTenderBodyOnlyDocx(doc, options),
    buildContractOnlyDocx(doc, options),
    buildBidFormOnlyDocx(doc, options),
    buildExecutiveSummaryDocx(doc),
    buildLegalReviewDocx(doc),
  ]);

  const zip = new JSZip();
  zip.file(`1_מכרז_${safeNum}_${safeTitle}.docx`, tenderDoc);
  zip.file(`2_חוזה_${safeNum}.docx`, contractDoc);
  zip.file(`3_טופס_ההצעה_${safeNum}.docx`, bidFormDoc);
  zip.file(`4_תמצית_מנהלים_${safeNum}.docx`, summaryDoc);
  zip.file(`5_דוח_שינויים_מהתבנית_${safeNum}.docx`, changesDoc);

  return zip.generateAsync({ type: 'uint8array' });
}

export function downloadBytes(bytes: Uint8Array, filename: string, mimeType: string): void {
  const safeCopy = new Uint8Array(bytes.byteLength);
  safeCopy.set(bytes);
  const blob = new Blob([safeCopy], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadDocxBytes(bytes: Uint8Array, filename: string): void {
  downloadBytes(
    bytes,
    filename,
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  );
}

export function downloadZipBytes(bytes: Uint8Array, filename: string): void {
  downloadBytes(bytes, filename, 'application/zip');
}

export function downloadXlsxBytes(bytes: Uint8Array, filename: string): void {
  downloadBytes(
    bytes,
    filename,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  );
}
