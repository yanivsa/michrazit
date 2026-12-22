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
import type { AssembledDocument, TextRunSegment } from '../types/tender';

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

function makeRun(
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
    size: opts?.size ?? 22, // 11pt minimum for accessibility
    color: opts?.color ?? '0F172A',
    font: FONT_HE,
    rightToLeft: true,
    language: { value: 'he-IL', bidirectional: 'he-IL' },
    highlight: opts?.highlight ? 'yellow' : undefined,
  });
}

function makeParagraph(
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
      line: 276, // 1.15 line spacing for readability/accessibility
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

function segmentsToRuns(
  segments: TextRunSegment[],
  highlightChanges: boolean,
): TextRun[] {
  return segments.map((s) =>
    makeRun(s.text, {
      bold: s.bold,
      highlight: highlightChanges && Boolean(s.highlight),
    }),
  );
}

function buildAccessibleTable(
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

function createHeaderFooter(municipalityName: string, tenderNumber: string) {
  const header = new Header({
    children: [
      makeParagraph(
        [
          makeRun(`${municipalityName} | מכרז מס׳ ${tenderNumber}`, {
            size: 18,
            color: COLOR_MUTED,
          }),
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

async function packDocToBytes(wordDoc: Document): Promise<Uint8Array> {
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

export async function buildTenderDocx(
  doc: AssembledDocument,
  options: { highlightChanges: boolean },
): Promise<Uint8Array> {
  const children: Array<Paragraph | Table> = [];
  const logoImage = parseDataUrlImage(doc.municipality.logoDataUrl);

  // ---- COVER PAGE ----
  if (logoImage) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        bidirectional: true,
        spacing: { before: 120, after: 200 },
        children: [
          new ImageRun({
            type: logoImage.type,
            data: logoImage.data,
            transformation: { width: 110, height: 110 },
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
          highlight: options.highlightChanges,
        }),
      ],
      { alignment: AlignmentType.CENTER, spacingBefore: 160, spacingAfter: 80 },
    ),
    makeParagraph(
      [
        makeRun(`${doc.municipality.departmentName} | ${doc.municipality.committeeName}`, {
          size: 24,
          color: COLOR_SLATE,
        }),
      ],
      { alignment: AlignmentType.CENTER, spacingBefore: 0, spacingAfter: 320 },
    ),
    makeParagraph(
      [
        makeRun(`${doc.procedureLabel} מס׳ ${doc.tenderNumber}`, {
          bold: true,
          size: 32,
          color: COLOR_BLUE,
          highlight: options.highlightChanges,
        }),
      ],
      {
        heading: HeadingLevel.TITLE,
        alignment: AlignmentType.CENTER,
        spacingBefore: 120,
        spacingAfter: 120,
      },
    ),
    makeParagraph(
      [
        makeRun(doc.tenderTitle, {
          bold: true,
          size: 28,
          color: COLOR_NAVY,
          highlight: options.highlightChanges,
        }),
      ],
      { alignment: AlignmentType.CENTER, spacingBefore: 60, spacingAfter: 280 },
    ),
    buildAccessibleTable(
      ['פרט מרכזי', 'ערך'],
      [
        ['קטגוריית המכרז', doc.categoryLabel],
        ['סוג הליך', doc.procedureLabel],
        ['תקופת ההתקשרות', doc.executiveSummary.contractPeriodLabel],
        ...doc.executiveSummary.keyDates.map((d) => [d.label, d.value]),
        ['מיקום תיבת המכרזים', doc.municipality.tenderBoxLocation],
        ['דוא"ל לשאלות הבהרה', doc.municipality.contactEmail],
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
            'טקסט המסומן בהדגשה צהובה מייצג ערכים וסעיפים מותנים שנקבעו דינמית מתשובות האשף, לשם הקלת הבקרה המשפטית. להפקת נוסח נקי לפרסום, יש להוריד את הגרסה ללא סימון צהוב.',
            { highlight: true },
          ),
        ],
        {
          spacingBefore: 240,
          spacingAfter: 120,
          shadingFill: 'FEFCE8',
          borderRightColor: 'CA8A04',
        },
      ),
    );
  }

  // ---- TABLE OF CONTENTS (DETERMINISTIC OVERVIEW) ----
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

  // ---- BODY SECTIONS ----
  let currentPart = '';
  for (const section of doc.sections) {
    const isNewPart = section.part !== currentPart;
    if (isNewPart) {
      currentPart = section.part;
      children.push(
        makeParagraph(
          [makeRun(section.partTitle, { bold: true, size: 30, color: COLOR_NAVY })],
          {
            heading: HeadingLevel.HEADING_1,
            pageBreakBefore: true,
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
        [
          makeRun(`${section.number}. ${section.title}`, {
            bold: true,
            size: 26,
            color: COLOR_BLUE,
          }),
        ],
        {
          heading: HeadingLevel.HEADING_2,
          spacingBefore: 200,
          spacingAfter: 100,
        },
      ),
    );

    for (const clause of section.clauses) {
      if (clause.title) {
        children.push(
          makeParagraph(
            [
              makeRun(`${clause.number}  ${clause.title}`, {
                bold: true,
                size: 24,
                color: COLOR_NAVY,
              }),
            ],
            {
              heading: HeadingLevel.HEADING_3,
              spacingBefore: 140,
              spacingAfter: 60,
            },
          ),
        );
      }

      children.push(
        makeParagraph(segmentsToRuns(clause.segments, options.highlightChanges), {
          spacingBefore: 40,
          spacingAfter: 110,
        }),
      );

      if (clause.table) {
        children.push(
          buildAccessibleTable(
            clause.table.headers,
            clause.table.rows,
            options.highlightChanges && Boolean(clause.table.highlightDynamicCells),
          ),
          makeParagraph([makeRun('')], { spacingBefore: 40, spacingAfter: 60 }),
        );
      }
    }
  }

  // Disclaimer footer note
  children.push(
    new Paragraph({ children: [new PageBreak()] }),
    makeParagraph(
      [makeRun('הצהרת מערכת ובקרת איכות', { bold: true, size: 24, color: COLOR_NAVY })],
      { heading: HeadingLevel.HEADING_2 },
    ),
    makeParagraph([
      makeRun(
        `חוברת מכרז זו הופקה במערכת הדטרמיניסטית "מכרזית" עבור ${doc.municipality.officialName}. המסמך מבוסס על תבנית-על אחידה לרשויות מקומיות ואינו מחליף בדיקה ואישור סופי של ${doc.municipality.legalAdvisorTitle} לפני פרסום המכרז.`,
        { size: 22, color: COLOR_SLATE },
      ),
    ]),
  );

  const { header, footer } = createHeaderFooter(doc.municipality.officialName, doc.tenderNumber);

  const wordDoc = new Document({
    title: `מכרז מס׳ ${doc.tenderNumber} — ${doc.tenderTitle}`,
    subject: `${doc.categoryLabel} | ${doc.municipality.officialName}`,
    creator: 'מערכת מכרזית (Michrazit)',
    description: `חוברת מכרז נגישה עבור ${doc.municipality.officialName}`,
    sections: [
      {
        properties: {
          page: {
            margin: { top: 1134, right: 1134, bottom: 1134, left: 1134 },
          },
        },
        headers: { default: header },
        footers: { default: footer },
        children,
      },
    ],
  });

  return packDocToBytes(wordDoc);
}

export async function buildExecutiveSummaryDocx(doc: AssembledDocument): Promise<Uint8Array> {
  const s = doc.executiveSummary;
  const { header, footer } = createHeaderFooter(doc.municipality.officialName, doc.tenderNumber);

  const children: Array<Paragraph | Table> = [
    makeParagraph(
      [
        makeRun('תמצית מנהלים למקבלי החלטות (לשימוש פנימי בלבד)', {
          bold: true,
          size: 32,
          color: COLOR_NAVY,
        }),
      ],
      {
        heading: HeadingLevel.TITLE,
        alignment: AlignmentType.CENTER,
        spacingAfter: 120,
      },
    ),
    makeParagraph(
      [
        makeRun(`${s.municipalityName} | מכרז מס׳ ${s.tenderNumber} — ${s.tenderTitle}`, {
          bold: true,
          size: 24,
          color: COLOR_BLUE,
        }),
      ],
      { alignment: AlignmentType.CENTER, spacingAfter: 200 },
    ),
    makeParagraph(
      [makeRun('1. תעודת זהות המכרז והתקציב', { bold: true, size: 26, color: COLOR_NAVY })],
      { heading: HeadingLevel.HEADING_1 },
    ),
    buildAccessibleTable(
      ['פרמטר', 'ערך'],
      [
        ['קטגוריה', s.categoryLabel],
        ['סוג הליך', s.procedureLabel],
        ['תקופת התקשרות ואופציות', s.contractPeriodLabel],
        ['אומדן תקציבי (פנימי)', s.estimatedBudgetFormatted],
        ['הוכן על ידי', s.preparedBy],
        ['ציון מוכנות משפטית (Linter)', `${s.linterSummary.score}/100 (${s.linterSummary.errorCount} שגיאות, ${s.linterSummary.warningCount} אזהרות)`],
      ],
    ),
    makeParagraph(
      [makeRun('2. לוחות זמנים מרכזיים', { bold: true, size: 26, color: COLOR_NAVY })],
      { heading: HeadingLevel.HEADING_1, spacingBefore: 200 },
    ),
    buildAccessibleTable(
      ['אבן דרך', 'מועד'],
      s.keyDates.map((d) => [d.label, d.value]),
    ),
    makeParagraph(
      [makeRun('3. תנאי סף מרכזיים', { bold: true, size: 26, color: COLOR_NAVY })],
      { heading: HeadingLevel.HEADING_1, spacingBefore: 200 },
    ),
    ...s.thresholdConditionsSummary.map((line, i) =>
      makeParagraph([makeRun(`${i + 1}. ${line}`, { size: 22 })], { spacingAfter: 60 }),
    ),
    makeParagraph(
      [makeRun('4. אמות מידה להכרעה', { bold: true, size: 26, color: COLOR_NAVY })],
      { heading: HeadingLevel.HEADING_1, spacingBefore: 200 },
    ),
    buildAccessibleTable(
      ['אמת מידה', 'סוג', 'משקל'],
      s.evaluationWeightsSummary.map((w) => [
        w.title,
        w.type === 'PRICE' ? 'מחיר' : 'איכות',
        `${w.weight}%`,
      ]),
    ),
    makeParagraph(
      [makeRun('5. ערבויות, ביטוחים ונספחים', { bold: true, size: 26, color: COLOR_NAVY })],
      { heading: HeadingLevel.HEADING_1, spacingBefore: 200 },
    ),
    ...s.guaranteesSummary.map((g) => makeParagraph([makeRun(`• ${g}`)], { spacingAfter: 60 })),
    makeParagraph(
      [makeRun('6. ממצאי בקרת איכות פתוחים ליועמ"ש', { bold: true, size: 26, color: COLOR_NAVY })],
      { heading: HeadingLevel.HEADING_1, spacingBefore: 200 },
    ),
    ...(s.linterSummary.openWarnings.length === 0
      ? [
          makeParagraph([
            makeRun('לא נמצאו התרעות פתוחות — המכרז עבר בהצלחה את כלל בדיקות האיכות הדטרמיניסטיות.', {
              bold: true,
              color: '15803D',
            }),
          ]),
        ]
      : s.linterSummary.openWarnings.map((w) =>
          makeParagraph([makeRun(`• ${w}`, { highlight: true })], { spacingAfter: 60 }),
        )),
  ];

  const wordDoc = new Document({
    title: `תמצית מנהלים — מכרז ${doc.tenderNumber}`,
    subject: `תמצית מנהלים | ${doc.municipality.officialName}`,
    creator: 'מערכת מכרזית (Michrazit)',
    sections: [
      {
        headers: { default: header },
        footers: { default: footer },
        children,
      },
    ],
  });

  return packDocToBytes(wordDoc);
}

export async function buildLegalReviewDocx(doc: AssembledDocument): Promise<Uint8Array> {
  const { header, footer } = createHeaderFooter(doc.municipality.officialName, doc.tenderNumber);
  const r = doc.linterReport;

  const children: Array<Paragraph | Table> = [
    makeParagraph(
      [makeRun('דוח בקרת איכות משפטית ליועץ המשפטי', { bold: true, size: 32, color: COLOR_NAVY })],
      { heading: HeadingLevel.TITLE, alignment: AlignmentType.CENTER, spacingAfter: 100 },
    ),
    makeParagraph(
      [
        makeRun(`${doc.municipality.officialName} | מכרז מס׳ ${doc.tenderNumber} — ${doc.tenderTitle}`, {
          bold: true,
          size: 24,
          color: COLOR_BLUE,
        }),
      ],
      { alignment: AlignmentType.CENTER, spacingAfter: 200 },
    ),
    buildAccessibleTable(
      ['מדד בקרה', 'תוצאה'],
      [
        ['ציון מוכנות משפטית', `${r.score} / 100`],
        ['שגיאות חוסמות (ERROR)', String(r.errorCount)],
        ['אזהרות לתשומת לב (WARNING)', String(r.warningCount)],
        ['סה"כ סעיפים בחוברת', String(doc.totalClauseCount)],
        ['סעיפים דינמיים (מסומנים בצהוב)', String(doc.dynamicClauseCount)],
      ],
    ),
    makeParagraph(
      [makeRun('פירוט ממצאי הבקרה הדטרמיניסטית', { bold: true, size: 26, color: COLOR_NAVY })],
      { heading: HeadingLevel.HEADING_1, spacingBefore: 220 },
    ),
    ...(r.findings.length === 0
      ? [
          makeParagraph([
            makeRun('כל הבדיקות עברו בהצלחה — אין שגיאות או אזהרות פתוחות.', {
              bold: true,
              color: '15803D',
            }),
          ]),
        ]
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
      [makeRun('צ׳קליסט חתימת יועץ משפטי לפני פרסום', { bold: true, size: 26, color: COLOR_NAVY })],
      { heading: HeadingLevel.HEADING_1, spacingBefore: 240 },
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

  const wordDoc = new Document({
    title: `דוח בקרה ליועמ"ש — מכרז ${doc.tenderNumber}`,
    subject: `בקרת איכות משפטית | ${doc.municipality.officialName}`,
    creator: 'מערכת מכרזית (Michrazit)',
    sections: [
      {
        headers: { default: header },
        footers: { default: footer },
        children,
      },
    ],
  });

  return packDocToBytes(wordDoc);
}

export function downloadDocxBytes(bytes: Uint8Array, filename: string): void {
  const safeCopy = new Uint8Array(bytes.byteLength);
  safeCopy.set(bytes);
  const blob = new Blob([safeCopy], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
