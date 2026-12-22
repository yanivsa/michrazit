import {
  CATEGORY_LABELS,
  FRAMEWORK_ALLOCATION_LABELS,
  INDEXATION_LABELS,
  INSURANCE_TIER_LABELS,
  PRICING_MODEL_LABELS,
  PROCEDURE_LABELS,
  PROCUREMENT_TYPE_LABELS,
  WINNER_MODE_LABELS,
  type AssembledClause,
  type AssembledDocument,
  type AssembledSection,
  type ExecutiveSummary,
  type MunicipalityProfile,
  type TemplateChangeEntry,
  type TenderWizardData,
  type TextRunSegment,
} from '../types/tender';
import { runLegalLinter } from './legalLinter';

function fmtNis(amount: number): string {
  return `${Math.round(amount).toLocaleString('he-IL')} ש"ח`;
}

function fmtDateHe(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || 'טרם נקבע';
  const [y, m, d] = isoDate.split('-');
  return `${d}.${m}.${y}`;
}

function seg(text: string, opts?: { highlight?: boolean; bold?: boolean }): TextRunSegment {
  return { text, highlight: opts?.highlight, bold: opts?.bold };
}

function dyn(text: string, bold = false): TextRunSegment {
  return { text, highlight: true, bold };
}

interface ClauseDraft {
  id: string;
  title?: string;
  segments: TextRunSegment[];
  isDynamicClause: boolean;
  changeReason?: string;
  table?: AssembledClause['table'];
}

function numberClauses(sectionNum: string, drafts: ClauseDraft[]): AssembledClause[] {
  return drafts.map((d, idx) => ({
    id: d.id,
    sourceClauseId: d.id,
    number: `${sectionNum}.${idx + 1}`,
    title: d.title,
    segments: d.segments,
    isDynamicClause: d.isDynamicClause,
    table: d.table,
  }));
}

function buildInsuranceRequirements(
  tier: TenderWizardData['contract']['insuranceTier'],
  municipalityName: string,
): string[][] {
  const baseRows: string[][] = [
    [
      'ביטוח חבות מעבידים',
      '20,000,000 ש"ח למקרה ולתקופת הביטוח',
      `כולל הרחבת שיפוי לטובת ${municipalityName} כמעביד עקיף/מזמין`,
    ],
    [
      'ביטוח אחריות כלפי צד שלישי',
      tier === 'CONSTRUCTION_WORKS'
        ? '10,000,000 ש"ח למקרה ולתקופה'
        : '5,000,000 ש"ח למקרה ולתקופה',
      `כולל סעיף אחריות צולבת והכללת ${municipalityName} כמבוטח נוסף`,
    ],
  ];

  if (tier === 'CONSTRUCTION_WORKS') {
    baseRows.push(
      [
        'ביטוח עבודות קבלניות (CAR)',
        'מלוא שווי העבודות והחוזה + פרק רכוש סמוך',
        `כולל ${municipalityName} כמבוטח נוסף, ויתור על זכות תחלוף ותקופת תחזוקה מורחבת`,
      ],
      [
        'ביטוח אחריות מקצועית',
        '4,000,000 ש"ח למקרה ולתקופה',
        'כולל תקופת גילוי מוארכת של 12 חודשים לאחר תום ההתקשרות',
      ],
    );
  } else if (tier === 'IT_AND_DATA') {
    baseRows.push(
      [
        'ביטוח אחריות מקצועית (Tech E&O)',
        '5,000,000 ש"ח למקרה ולתקופה',
        'כיסוי לנזק כספי טהור, אובדן מידע והפרת זכויות יוצרים',
      ],
      [
        'ביטוח סייבר ואבטחת מידע',
        '5,000,000 ש"ח למקרה ולתקופה',
        'כיסוי לאירועי דלף מידע, שחזור נתונים ותביעות צד ג׳',
      ],
    );
  } else if (tier === 'LIGHT_SUPPLY') {
    baseRows.push([
      'ביטוח חבות מוצר (Product Liability)',
      '4,000,000 ש"ח למקרה ולתקופה',
      `כולל הרחבת ספקים והכללת ${municipalityName} כמבוטח נוסף`,
    ]);
  } else {
    baseRows.push([
      'ביטוח אחריות מקצועית',
      '2,000,000 ש"ח למקרה ולתקופה',
      'כיסוי לפעילות השירותית המבוצעת מכוח ההסכם',
    ]);
  }

  return baseRows;
}

export function assembleTenderDocument(
  municipality: MunicipalityProfile,
  data: TenderWizardData,
): AssembledDocument {
  const linterReport = runLegalLinter(data, municipality);
  const procurementTypeLabel = PROCUREMENT_TYPE_LABELS[data.general.procurementType];
  const categoryLabel = CATEGORY_LABELS[data.general.category];
  const procedureLabel = PROCEDURE_LABELS[data.general.procedureType];

  const winnersSummary =
    data.general.winnerMode === 'FIXED_SPLIT'
      ? `פיצול זכייה בין ${data.general.winnerCount} זוכים`
      : WINNER_MODE_LABELS[data.general.winnerMode];

  const optionLabel =
    data.general.optionPeriodsCount > 0
      ? `בתוספת ${data.general.optionPeriodsCount} תקופות אופציה בנות ${data.general.optionPeriodMonths} חודשים כל אחת (שמורות לרשות בלבד)`
      : 'ללא תקופות אופציה';

  const contractPeriodFull = `${data.general.contractMonths} חודשים, ${optionLabel}`;
  const appendicesIncluded: string[] = [];

  // =========================================================================
  // PART A — THE TENDER (המכרז — מסדיר את התחרות)
  // Built empirically on Beer Sheva's 10-tender normalized municipal structure
  // =========================================================================
  const sec1Clauses: ClauseDraft[] = [
    {
      id: 'a-1-invitation',
      title: 'הזמנה להציע הצעות',
      isDynamicClause: true,
      changeReason: 'הזרקת פרטי הרשות, סוג ההליך, מספר ושם המכרז',
      segments: [
        dyn(municipality.officialName, true),
        seg(' (להלן: "הרשות" או "המזמין"), באמצעות '),
        dyn(municipality.departmentName),
        seg(', מזמינה בזאת מציעים העומדים בכל תנאי הסף להגיש הצעות במסגרת '),
        dyn(`${procurementTypeLabel} (${procedureLabel}) מס' ${data.general.tenderNumber}`, true),
        seg(' בנושא: '),
        dyn(data.general.title, true),
        seg('.'),
      ],
    },
    {
      id: 'a-1-purpose',
      title: 'מהות ותכלית ההתקשרות',
      isDynamicClause: true,
      changeReason: 'הגדרת מטרת ההתקשרות הייעודית למכרז',
      segments: [
        seg('מטרת ההליך היא בחירת ספק/קבלן מתאים לביצוע ההתקשרות כדלקמן: '),
        dyn(data.general.purposeDescription),
      ],
    },
    ...(data.general.isFramework
      ? [
          {
            id: 'a-1-framework',
            title: 'מתכונת מכרז מסגרת וחלוקת עבודה',
            isDynamicClause: true,
            changeReason: 'הפעלת מודול מכרז מסגרת ומנגנון בחירת הספק בפועל',
            segments: [
              dyn('מכרז זה הינו מכרז מסגרת '),
              seg('שבמסגרתו ייבחרו מספר ספקים, וזהות הספק שממנו יוזמנו השירותים/העבודות בפועל תיקבע מפעם לפעם לפי המנגנון הבא: '),
              dyn(FRAMEWORK_ALLOCATION_LABELS[data.general.frameworkAllocationMethod], true),
              seg('.'),
            ],
          } satisfies ClauseDraft,
        ]
      : []),
    {
      id: 'a-1-winners',
      title: 'מספר הזוכים ופיצול זכייה',
      isDynamicClause: true,
      changeReason: 'הגדרת זוכה יחיד מול פיצול זכייה',
      segments:
        data.general.winnerMode === 'FIXED_SPLIT'
          ? [
              seg('הזכייה במכרז זה תפוצל בין '),
              dyn(`${data.general.winnerCount} זוכים`, true),
              seg(' בהתאם לדירוג המשוקלל ולקריטריוני החלוקה הקבועים בחוברת המכרז.'),
            ]
          : data.general.winnerMode === 'DISCRETIONARY_SPLIT'
            ? [
                dyn(
                  'הרשות שומרת לעצמה את הזכות, בכפוף לשיקול דעתה של ועדת המכרזים, לפצל את הזכייה בין יותר ממציע אחד.',
                ),
              ]
            : [seg('במכרז זה ייבחר זוכה אחד בלבד לביצוע מלוא ההתקשרות.')],
    },
    {
      id: 'a-1-separation',
      title: 'הפרדה בין מסמכי המכרז לחוזה',
      isDynamicClause: false,
      segments: [
        seg(
          'מסמכי ההליך מחולקים באופן סדור לשלושה חלקים: חלק א׳ (המכרז) וחלק ב׳ (טופס ההצעה, התצהירים וערבות ההצעה) מסדירים את כללי התחרות; חלק ג׳ (ההסכם ונספחיו) מסדיר את מערכת היחסים החוזית ותנאי ההתקשרות מול הזוכה.',
        ),
      ],
    },
    {
      id: 'a-1-period',
      title: 'תקופת ההתקשרות ואופציות',
      isDynamicClause: true,
      changeReason: 'קביעת תקופת התקשרות בסיסית ואופציות הארכה',
      segments: [
        seg('תקופת ההתקשרות הבסיסית היא למשך '),
        dyn(`${data.general.contractMonths} חודשים`),
        seg(' ממועד מתן צו התחלת עבודה/חתימת ההסכם, '),
        dyn(optionLabel),
        seg('. מימוש האופציה נתון לשיקול דעתה הבלעדי של הרשות.'),
      ],
    },
    {
      id: 'a-1-inspection',
      title: 'עיון, רכישת מסמכים, קבלת קהל ונגישות',
      isDynamicClause: true,
      changeReason: 'הזרקת עלות רכישת מסמכים, תשלום מקוון, שעות קבלת קהל ומייל נגישות',
      segments: [
        seg('ניתן לעיין במסמכי המכרז ללא תשלום באתר האינטרנט של הרשות בכתובת '),
        dyn(municipality.website),
        seg(' ובמשרדי '),
        dyn(municipality.departmentName),
        seg(` (${municipality.address}, שעות קבלת קהל: `),
        dyn(municipality.officeHours),
        seg('). '),
        ...(data.general.documentPurchaseFeeNis > 0
          ? [
              seg('השתתפות במכרז כרוכה ברכישת המסמכים תמורת סך של '),
              dyn(fmtNis(data.general.documentPurchaseFeeNis), true),
              seg(' שלא יוחזר'),
              ...(municipality.onlinePaymentUrl
                ? [seg(' (לתשלום מקוון: '), dyn(municipality.onlinePaymentUrl), seg(')')]
                : []),
              seg('. '),
            ]
          : [dyn('הורדת מסמכי המכרז והשתתפות בו הן ללא תשלום דמי רכישה. ')]),
        seg('לפניות בנושאי התאמות נגישות ניתן לפנות בדוא״ל '),
        dyn(municipality.accessibilityEmail),
        seg('.'),
      ],
    },
  ];

  // Section 2 — Threshold Conditions (Binary)
  const sec2Clauses: ClauseDraft[] = [
    {
      id: 'a-2-intro',
      title: 'אופי תנאי הסף (תנאים בינאריים ומצטברים)',
      isDynamicClause: false,
      segments: [
        seg(
          'רשאי להשתתף במכרז רק מציע העומד באופן מלא ומצטבר בכל תנאי הסף המפורטים להלן במועד האחרון להגשת ההצעות. תנאי הסף הם תנאים בינאריים (עובר/נכשל), והצעה שאינה עומדת באחד מהם תיפסל על הסף.',
        ),
      ],
    },
  ];

  if (data.thresholds.requireIsraeliEntity) {
    sec2Clauses.push({
      id: 'a-2-legal-entity',
      title: 'כשירות משפטית — תאגידים מול עוסק מורשה',
      isDynamicClause: true,
      changeReason: data.thresholds.corporationsOnly
        ? 'הגבלת התמודדות לתאגידים רשומים בלבד'
        : 'פתיחת ההתמודדות גם לעוסק מורשה שאינו תאגיד',
      segments: [
        ...(data.thresholds.corporationsOnly
          ? [
              dyn(
                'רשאים להשתתף במכרז תאגידים הרשומים כדין בישראל בלבד (חברה, שותפות רשומה או עמותה בעלת אישור ניהול תקין). ',
                true,
              ),
            ]
          : [
              dyn(
                'רשאים להשתתף במכרז יחידים (עוסק מורשה אזרח ישראל) ותאגידים הרשומים כדין בישראל. ',
                true,
              ),
            ]),
        ...(data.general.allowJointVenture
          ? [
              dyn(
                'במכרז זה תותר גם הגשת הצעה על ידי מיזם משותף (Joint Venture) בתנאי שכל השותפים מתחייבים ביחד ולחוד.',
              ),
            ]
          : [
              seg(
                'המציע חייב להיות ישות משפטית אחת בלבד — לא תתקבל הצעה של "מיזם משותף" (Joint Venture) או "חברה בייסוד".',
              ),
            ]),
      ],
    });
  }

  // Standard administrative thresholds (from Beer Sheva + New Tender 7 administrative conditions)
  const adminItems: string[] = [];
  if (data.thresholds.requirePublicBodiesLaw) {
    adminItems.push(
      'קיום מלוא האישורים התקפים לפי חוק עסקאות גופים ציבוריים, התשל״ו-1976 (ניהול פנקסי חשבונות, ניכוי מס במקור, היעדר הרשעות בעבירות עובדים זרים ושכר מינימום).',
    );
  }
  if (data.thresholds.requireDisabilityRepresentation) {
    adminItems.push('עמידה בהוראות סעיף 2ב1 לחוק עסקאות גופים ציבוריים לעניין ייצוג הולם לאנשים עם מוגבלות.');
  }
  if (data.thresholds.requireNoCollusion) {
    adminItems.push('היעדר תיאום הצעות עם מציע אחר במכרז.');
  }
  if (data.thresholds.requireNoConflict) {
    adminItems.push('אי-הימצאות במצב של ניגוד עניינים מול הרשות או נבחריה.');
  }
  if (data.thresholds.requireNoConvictions) {
    adminItems.push('היעדר הרשעות בעבירות שיש להן זיקה למכרז או שיש עמן קלון.');
  }
  if (data.thresholds.requireNotInsolvent) {
    adminItems.push('אי-הימצאות בהליכי פירוק, חדלות פירעון, פשיטת רגל או כינוס נכסים.');
  }
  if (data.thresholds.requireLicensedSoftware) {
    adminItems.push('התחייבות לשימוש בתוכנות מורשות כדין בלבד.');
  }
  if (data.thresholds.requireNoNegativeExperience) {
    adminItems.push('היעדר ניסיון שלילי מתועד ומבוסס עם הרשות בהתקשרויות קודמות.');
  }

  if (adminItems.length > 0) {
    sec2Clauses.push({
      id: 'a-2-admin-defaults',
      title: 'תנאי סף מנהליים מחייבים',
      isDynamicClause: false,
      segments: [seg('המציע עומד במלוא תנאי הסף המנהליים המצטברים שלהלן:')],
      table: {
        headers: ['מס׳', 'תנאי סף מנהלי'],
        rows: adminItems.map((txt, i) => [String(i + 1), txt]),
        highlightDynamicCells: false,
      },
    });
  }

  if (data.management.siteVisitMode === 'MANDATORY') {
    sec2Clauses.push({
      id: 'a-2-site-visit-mandatory',
      title: 'השתתפות חובה בכנס מציעים / סיור קבלנים',
      isDynamicClause: true,
      changeReason: 'הגדרת סיור קבלנים כתנאי סף פוסל',
      segments: [
        dyn(
          `השתתפות נציג המציע בסיור המציעים שייערך ביום ${fmtDateHe(data.management.siteVisitDate)} במיקום ${data.management.siteVisitLocation} מהווה תנאי סף מחייב להשתתפות במכרז.`,
          true,
        ),
      ],
    });
  }

  if (data.pricing.bidGuaranteeRequired) {
    sec2Clauses.push({
      id: 'a-2-bid-guarantee',
      title: 'ערבות הצעה (ערבות מכרז)',
      isDynamicClause: true,
      changeReason: 'קביעת סכום, תוקף ואופן הפקדת ערבות הצעה',
      segments: [
        seg('המציע צירף להצעתו ערבות בנקאית אוטונומית ובלתי מותנית (או ערבות מחברת ביטוח ישראלית מורשית'),
        ...(data.pricing.bidGuaranteeDigitalAllowed
          ? [dyn(' לרבות ערבות דיגיטלית תקנית')]
          : []),
        seg(') בנוסח המדויק שבנספח ג׳, לטובת '),
        dyn(municipality.officialName),
        seg(', בסך '),
        dyn(fmtNis(data.pricing.bidGuaranteeAmountNis), true),
        seg(', ובתוקף לפחות עד ליום '),
        dyn(fmtDateHe(data.pricing.bidGuaranteeValidUntil), true),
        seg('.'),
      ],
    });
  }

  const thresholdSummaryList: string[] = [
    data.thresholds.corporationsOnly
      ? 'תאגידים רשומים כדין בישראל בלבד'
      : 'יחידים (עוסק מורשה) ותאגידים רשומים כדין בישראל',
  ];
  if (data.thresholds.requirePublicBodiesLaw) {
    thresholdSummaryList.push('אישורים תקפים לפי חוק עסקאות גופים ציבוריים + תנאי סף מנהליים');
  }
  if (data.management.siteVisitMode === 'MANDATORY') {
    thresholdSummaryList.push(`השתתפות חובה בסיור מציעים (${fmtDateHe(data.management.siteVisitDate)})`);
  }
  if (data.pricing.bidGuaranteeRequired) {
    thresholdSummaryList.push(
      `ערבות הצעה בסך ${fmtNis(data.pricing.bidGuaranteeAmountNis)} בתוקף עד ${fmtDateHe(data.pricing.bidGuaranteeValidUntil)}`,
    );
  }

  data.thresholds.customConditions.forEach((cond, idx) => {
    const parts: TextRunSegment[] = [];
    if (cond.kind === 'EXPERIENCE') {
      parts.push(
        seg('ניסיון מקצועי: המציע ביצע והשלים '),
        dyn(`החל משנת ${cond.experienceSinceYear ?? 2023}`, true),
        seg(' לפחות '),
        dyn(`${cond.projectCount ?? 1} פרויקטים`),
        seg(' בתחום '),
        dyn(cond.projectSector || cond.title),
        seg(`. ${cond.description}`),
      );
      thresholdSummaryList.push(
        `ניסיון: לפחות ${cond.projectCount ?? 1} פרויקטים בתחום ${cond.projectSector || cond.title} החל משנת ${cond.experienceSinceYear ?? 2023}`,
      );
    } else if (cond.kind === 'TURNOVER') {
      parts.push(
        seg('איתנות פיננסית: מחזור כספי שנתי ממוצע של המציע בתחום המכרז אינו פוחת מסך של '),
        dyn(fmtNis(cond.minAnnualTurnoverNis ?? 0), true),
        seg(` (ללא מע״מ). ${cond.description}`),
      );
      thresholdSummaryList.push(`מחזור כספי שנתי מינימלי: ${fmtNis(cond.minAnnualTurnoverNis ?? 0)}`);
    } else if (cond.kind === 'LICENSE') {
      parts.push(
        seg('רישוי / סיווג קבלני: המציע מחזיק ברישיון/סיווג תקף כדלקמן — '),
        dyn(cond.licenseOrClassification || cond.description, true),
        seg('.'),
      );
      thresholdSummaryList.push(`רישוי/סיווג: ${cond.licenseOrClassification || cond.title}`);
    } else {
      parts.push(dyn(cond.description));
      thresholdSummaryList.push(`${cond.title}: ${cond.description}`);
    }

    sec2Clauses.push({
      id: `a-2-custom-${idx + 1}`,
      title: cond.title,
      isDynamicClause: true,
      changeReason: `תנאי סף מקצועי/פיננסי מותאם (${cond.kind})`,
      segments: parts,
    });
  });

  // Section 3 — Evaluation Criteria
  const criteriaRows = data.criteria.items.map((item) => [
    item.title,
    item.type === 'PRICE' ? 'מחיר' : 'איכות',
    `${item.weight}%`,
    item.measurementMethod,
  ]);

  const sec3Clauses: ClauseDraft[] = [
    {
      id: 'a-3-method',
      title: 'שיטת ההכרעה ושקלול ההצעות',
      isDynamicClause: true,
      changeReason: 'הגדרת שיטת ההכרעה ומשקלות אמות המידה',
      segments:
        data.criteria.awardMethod === 'LOWEST_PRICE'
          ? [
              seg('מכרז זה יוכרע על בסיס '),
              dyn('מחיר בלבד (100%)', true),
              seg(' מבין כלל ההצעות הכשרות שעמדו בכל תנאי הסף במלואם.'),
            ]
          : [
              seg('מכרז זה יוכרע בשקלול '),
              dyn('איכות ומחיר', true),
              seg(' בהתאם לאמות המידה והמשקלות המדידים בטבלה להלן. '),
              ...(data.general.procedureType === 'TWO_STAGE'
                ? [
                    dyn(
                      `זהו הליך דו-שלבי: תחילה תיבדק הצעת האיכות, ורק מציעים שיקבלו ציון איכות מזערי של ${data.criteria.minQualityScore} נקודות מתוך 100 יעברו לשלב פתיחת מעטפת הצעת המחיר.`,
                    ),
                  ]
                : [
                    dyn(
                      `מציע שלא ישיג ציון איכות מזערי של ${data.criteria.minQualityScore} נקודות מתוך 100 לא יועלה לשלב ההכרעה הסופי.`,
                    ),
                  ]),
            ],
      table: {
        headers: ['אמת המידה', 'סוג', 'משקל', 'אופן המדידה והניקוד'],
        rows: criteriaRows,
        highlightDynamicCells: true,
      },
    },
  ];

  // Section 4 — Rules of the Game
  const submissionChannelText =
    data.management.submissionChannel === 'PHYSICAL_BOX'
      ? `הגשה ידנית במעטפה סגורה ללא פרטי זיהוי חיצוניים לתיבת המכרזים בכתובת: ${municipality.tenderBoxLocation}`
      : data.management.submissionChannel === 'DIGITAL'
        ? `הגשה מקוונת בלבד באמצעות תיבת המכרזים הדיגיטלית בפורטל הרשות: ${municipality.website}`
        : `הגשה היברידית: הגשת העתק דיגיטלי בפורטל הרשות (${municipality.website}) והפקדת ערבות מקורית בתיבת המכרזים (${municipality.tenderBoxLocation})`;

  const sec4Clauses: ClauseDraft[] = [
    {
      id: 'a-4-schedule',
      title: 'לוח זמנים מחייב למכרז',
      isDynamicClause: true,
      changeReason: 'הגדרת לוח הזמנים המלא של המכרז',
      segments: [seg('להלן מועדי המכרז המחייבים. מעטפה שתגיע לאחר מועד ההגשה תיפסל ולא תובא לדיון:')],
      table: {
        headers: ['שלב בהליך', 'מועד / פרטים'],
        rows: [
          ['מועד פרסום המכרז', fmtDateHe(data.management.publishDate)],
          ...(data.management.siteVisitMode !== 'NONE'
            ? [
                [
                  `כנס מציעים / סיור קבלנים (${data.management.siteVisitMode === 'MANDATORY' ? 'חובה — תנאי סף' : 'רשות'})`,
                  `${fmtDateHe(data.management.siteVisitDate)} | מיקום: ${data.management.siteVisitLocation}`,
                ],
              ]
            : []),
          [
            'מועד אחרון להגשת שאלות הבהרה בכתב',
            `${fmtDateHe(data.management.clarificationsDeadline)} לדוא״ל ${municipality.contactEmail}`,
          ],
          [
            'מועד משוער לפרסום מענה לשאלות הבהרה',
            `${fmtDateHe(data.management.clarificationsResponseDeadline)} באתר ${municipality.website}`,
          ],
          [
            'מועד אחרון להגשת הצעות',
            `${fmtDateHe(data.management.submissionDeadline)} עד השעה ${data.management.submissionTime}`,
          ],
        ],
        highlightDynamicCells: true,
      },
    },
    {
      id: 'a-4-clarifications',
      title: 'שאלות הבהרה ופרוטוקול הבהרות',
      isDynamicClause: true,
      changeReason: 'קביעת ערוץ הבהרות וחובת צירוף פרוטוקול חתום',
      segments: [
        seg('שאלות הבהרה יופנו בכתב בלבד (קובץ Word) אל '),
        dyn(municipality.departmentName),
        seg(' בדוא״ל '),
        dyn(municipality.contactEmail),
        seg(' (טלפון לבירורים: '),
        dyn(municipality.contactPhone),
        seg('). תשובות הרשות יפורסמו כפרוטוקול הבהרות אחיד באתר הרשות ('),
        dyn(municipality.website),
        seg('). '),
        ...(data.management.clarificationsProtocolMandatory
          ? [
              dyn(
                'פרוטוקול שאלות ההבהרה מהווה חלק בלתי נפרד ממסמכי המכרז, ועל כל מציע לחתום עליו ולצרפו להצעתו.',
              ),
            ]
          : [seg('תשובות הרשות יפורסמו באתר הרשות ויהוו חלק בלתי נפרד מתנאי המכרז.')]),
      ],
    },
    {
      id: 'a-4-submission',
      title: 'אופן הגשת ההצעות',
      isDynamicClause: true,
      changeReason: 'בחירת ערוץ הגשה (תיבה פיזית / דיגיטלית / היברידית)',
      segments: [
        dyn(submissionChannelText),
        seg('. על גבי המעטפה יצוין אך ורק: '),
        dyn(`"${procurementTypeLabel} מס׳ ${data.general.tenderNumber} — ${data.general.title}"`),
        seg('.'),
      ],
    },
    {
      id: 'a-4-committee-powers',
      title: 'סמכויות ועדת המכרזים',
      isDynamicClause: true,
      changeReason: 'הגדרת סמכויות פיצול ומו״מ של ועדת המכרזים',
      segments: [
        dyn(municipality.committeeName),
        seg(
          ' אינה מתחייבת לקבל את ההצעה הזולה ביותר או כל הצעה שהיא, ורשאית לבטל את המכרז או לפרסם מכרז חדש מטעמים תקציביים, מקצועיים או ענייניים לפי תקנות העיריות (מכרזים). ',
        ),
        ...(data.general.winnerMode !== 'SINGLE' || data.management.allowSplitAward
          ? [dyn('הוועדה רשאית לפצל את הזכייה בין יותר ממציע אחד בהתאם לתנאי המכרז. ')]
          : []),
        ...(data.management.allowNegotiation
          ? [
              dyn(
                'הוועדה שומרת לעצמה את הזכות לנהל משא ומתן או הליך תחרותי נוסף (התמחרות) עם המציעים המתאימים בכפוף לדין ולתקנות.',
              ),
            ]
          : []),
      ],
    },
  ];

  // =========================================================================
  // PART B — TENDER APPENDICES (טופס ההצעה, טבלת רכיבי מחיר, תצהירים, ערבות הצעה)
  // =========================================================================
  appendicesIncluded.push('נספח א׳ — טופס ההצעה וטבלת רכיבי הצעת המחיר');
  const partBAppendixA: ClauseDraft[] = [
    {
      id: 'b-a-bid-form',
      title: 'כתב ההצעה והצהרת המציע',
      isDynamicClause: true,
      changeReason: 'פרטי זיהוי המכרז ומבנה התמחור בטופס ההצעה',
      segments: [
        seg('לכבוד: '),
        dyn(municipality.officialName, true),
        seg(' — '),
        dyn(municipality.committeeName),
        seg(`. הנדון: הצעה ל${procurementTypeLabel} מס׳ `),
        dyn(data.general.tenderNumber, true),
        seg(' — '),
        dyn(data.general.title),
        seg(
          '. אנו החתומים מטה מצהירים כי קראנו בעיון את כלל מסמכי המכרז, ההסכם, הנספחים ופרוטוקולי ההבהרות, הבנו את דרישותיהם, ומגישים בזאת את הצעתנו המחייבת בפורמט האחיד שלהלן:',
        ),
      ],
      table: {
        headers: ['שדה למילוי על ידי המציע', 'פרטי המציע / הצעת המחיר'],
        rows: [
          ['שם המציע המלא (תאגיד / עוסק מורשה)', '_________________________________'],
          ['מספר ח.פ. / ע.מ. / עמותה', '_________________________________'],
          ['כתובת, טלפון ודוא״ל איש קשר', '_________________________________'],
          ['מבנה התמחור במכרז', PRICING_MODEL_LABELS[data.pricing.pricingModel]],
          [
            `סה״כ הצעת המחיר (${data.pricing.vatIncluded ? 'כולל מע״מ' : 'ללא מע״מ'})`,
            '_________________ ש״ח (ובמילים: ___________________)',
          ],
          ['הערות תמחור מחייבות', data.pricing.pricingNotes || 'לפי תנאי המכרז'],
          ['חתימת מורשי החתימה וחותמת המציע + תאריך', '_________________________________'],
        ],
        highlightDynamicCells: true,
      },
    },
    {
      id: 'b-a-pricing-items',
      title: 'טבלת רכיבי הצעת המחיר (למילוי על ידי המציע)',
      isDynamicClause: true,
      changeReason: 'טבלת רכיבי התמחיר הדינמית שנבנתה בשלב 4',
      segments: [
        seg('המציע יציין בטבלה להלן את המחיר המבוקש על ידו עבור כל אחד מרכיבי הצעת המחיר ('),
        dyn(data.pricing.vatIncluded ? 'בש״ח, כולל מע״מ' : 'בש״ח, ללא מע״מ', true),
        seg('):'),
      ],
      table: {
        headers: [
          'מס׳',
          'השירות / העבודה המבוקשת',
          'היקף מוערך / יחידת מידה',
          'המחיר המבוקש ליחידה (למילוי ע״י המציע)',
        ],
        rows: data.pricing.pricingItems.map((item, idx) => [
          `(${idx + 1})`,
          item.description,
          item.unitOrMonthlyVolume,
          '___________ ש״ח',
        ]),
        highlightDynamicCells: true,
      },
    },
  ];

  appendicesIncluded.push('נספח ב׳ — תצהירים משפטיים (חוק ורשות)');
  const declarationLines: string[] = [
    'תצהיר חובה לפי חוק עסקאות גופים ציבוריים, התשל״ו-1976 (היעדר הרשעות בעבירות עובדים זרים ושכר מינימום).',
    'תצהיר עמידה מלאה בכל תנאי הסף המנהליים, המקצועיים והפיננסיים של המכרז.',
    'תצהיר אי-תיאום הצעות והצהרה בדבר שימוש בתוכנות מורשות בלבד.',
  ];
  if (data.contract.declarations.noConflictOfInterest) {
    declarationLines.push('תצהיר היעדר ניגוד עניינים (אישי, עסקי ומוסדי) מול הרשות ונבחריה.');
  }
  if (data.contract.declarations.noCriminalRecord) {
    declarationLines.push('תצהיר היעדר עבר פלילי והיעדר הרשעות בעבירות שיש עמן קלון.');
  }
  if (data.contract.declarations.equalRightsDisabilities) {
    declarationLines.push('תצהיר עמידה בחובת ייצוג הולם לאנשים עם מוגבלות (סעיף 2ב1).');
  }

  const partBAppendixB: ClauseDraft[] = [
    {
      id: 'b-b-declarations',
      title: 'תצהיר מרוכז מאומת בפני עורך דין',
      isDynamicClause: true,
      changeReason: 'הרכבת רשימת התצהירים שנבחרו באשף',
      segments: [
        seg(
          'אני הח״מ, ____________, ת.ז. ____________, לאחר שהוזהרתי כי עליי להצהיר את האמת וכי אהיה צפוי לעונשים הקבועים בחוק אם לא אעשה כן, מצהיר בזאת בכתב בשם המציע לטובת ',
        ),
        dyn(municipality.officialName),
        seg(' כדלקמן:'),
      ],
      table: {
        headers: ['מס׳', 'הצהרה מחייבת הכלולה בתצהיר זה'],
        rows: declarationLines.map((line, i) => [String(i + 1), line]),
        highlightDynamicCells: true,
      },
    },
    {
      id: 'b-b-attorney-auth',
      title: 'אישור עורך דין',
      isDynamicClause: false,
      segments: [
        seg(
          'אני הח״מ, עו״ד ____________ (מ.ר. ________), מאשר בזאת כי ביום ________ הופיע בפניי מר/גב׳ ____________, שזיהה עצמו באמצעות ת.ז. ________, ולאחר שהזהרתיו כי עליו להצהיר את האמת, אישר את נכונות הצהרתו וחתם עליה בפניי.',
        ),
      ],
    },
  ];

  const partBSections: AssembledSection[] = [
    {
      id: 'sec-b-1',
      part: 'PART_B_TENDER_APPENDICES',
      partTitle: 'חלק ב׳ — טופס ההצעה ונספחי המכרז',
      number: 'נספח א׳',
      title: 'טופס ההצעה וטבלת הצעת המחיר',
      clauses: numberClauses('א', partBAppendixA),
    },
    {
      id: 'sec-b-2',
      part: 'PART_B_TENDER_APPENDICES',
      partTitle: 'חלק ב׳ — טופס ההצעה ונספחי המכרז',
      number: 'נספח ב׳',
      title: 'תצהירים משפטיים',
      clauses: numberClauses('ב', partBAppendixB),
    },
  ];

  if (data.pricing.bidGuaranteeRequired) {
    appendicesIncluded.push('נספח ג׳ — נוסח ערבות הצעה בנקאית אוטונומית');
    partBSections.push({
      id: 'sec-b-3',
      part: 'PART_B_TENDER_APPENDICES',
      partTitle: 'חלק ב׳ — טופס ההצעה ונספחי המכרז',
      number: 'נספח ג׳',
      title: 'נוסח כתב ערבות הצעה',
      clauses: numberClauses('ג', [
        {
          id: 'b-c-bid-guarantee-text',
          title: 'כתב ערבות בנקאית אוטונומית',
          isDynamicClause: true,
          changeReason: 'הזרקת סכום ותוקף ערבות הצעה',
          segments: [
            seg('לכבוד: '),
            dyn(municipality.officialName, true),
            seg(', '),
            dyn(municipality.address),
            seg('. אנו ערבים בזה כלפיכם לסילוק כל סכום עד לסך של '),
            dyn(fmtNis(data.pricing.bidGuaranteeAmountNis), true),
            seg(` שתדרשו מאת המציע בקשר ל${procurementTypeLabel} מס׳ `),
            dyn(data.general.tenderNumber, true),
            seg(
              '. נשלם לכם את הסכום הנדרש תוך 7 ימים מיום קבלת דרישתכם הראשונה בכתב, מבלי שתהיו חייבים לנמק את דרישתכם ומבלי שנטען כלפיכם טענת הגנה כלשהי. ערבות זו תהיה בתוקף עד ליום ',
            ),
            dyn(fmtDateHe(data.pricing.bidGuaranteeValidUntil), true),
            seg(' כולל. ערבות זו אינה ניתנת להעברה או להסבה.'),
          ],
        },
      ]),
    });
  }

  // =========================================================================
  // PART C — CONTRACT AND ITS APPENDICES (החוזה ונספחיו)
  // =========================================================================
  const contractClauses: ClauseDraft[] = [
    {
      id: 'c-1-parties',
      title: 'הצדדים להסכם',
      isDynamicClause: true,
      changeReason: 'הגדרת הרשות ומספר ההליך בהסכם ההתקשרות',
      segments: [
        seg('הסכם זה נערך ונחתם ביום ____ לחודש ________ שנת ______ בין '),
        dyn(municipality.officialName, true),
        seg(' מכתובת '),
        dyn(municipality.address),
        seg(` (להלן: "הרשות" או "המזמין") לבין הזוכה ב${procurementTypeLabel} מס׳ `),
        dyn(data.general.tenderNumber, true),
        seg(' (להלן: "הספק" או "הקבלן").'),
      ],
    },
    {
      id: 'c-1-scope-and-period',
      title: 'מהות ההסכם ותקופתו',
      isDynamicClause: true,
      changeReason: 'תקופת ההסכם ואופציות ההארכה',
      segments: [
        seg('הספק מתחייב לבצע עבור הרשות את השירותים/העבודות המפורטים בנספח 1 (המפרט הטכני/שירותים) למשך '),
        dyn(contractPeriodFull),
        seg(', ברמה מקצועית גבוהה ובהתאם לכל דין.'),
      ],
    },
    {
      id: 'c-1-payment',
      title: 'תמורה, תנאי תשלום והצמדה',
      isDynamicClause: true,
      changeReason: 'תנאי תשלום (שוטף+) ומנגנון הצמדה למדד',
      segments: [
        seg('התמורה תשולם לספק בהתאם להצעת המחיר שאושרה ובכפוף לאישור מנהל הפרויקט מטעם הרשות, בתנאי תשלום של '),
        dyn(`שוטף + ${data.contract.paymentTermsDays} ימים`, true),
        seg(' ממועד קבלת חשבונית מס תקינה. מנגנון הצמדה: '),
        dyn(INDEXATION_LABELS[data.contract.indexationType]),
        seg('.'),
      ],
    },
    {
      id: 'c-1-performance-guarantee',
      title: 'ערבות ביצוע',
      isDynamicClause: true,
      changeReason: 'שיעור ותוקף ערבות הביצוע',
      segments: [
        seg('להבטחת מילוי מלא של התחייבויותיו לפי הסכם זה, ימציא הספק לרשות במועד חתימת ההסכם ערבות בנקאית אוטונומית ובלתי מותנית בשיעור של '),
        dyn(`${data.contract.performanceGuaranteePercent}%`, true),
        seg(' מהיקף ההתקשרות הכולל (כולל מע״מ), בתוקף למשך כל תקופת ההסכם ועוד '),
        dyn(`${data.contract.performanceGuaranteeExtraDays} ימים`),
        seg(' לאחר סיומה, בנוסח נספח 3 לחוזה.'),
      ],
    },
    {
      id: 'c-1-damages',
      title: 'פיצויים מוסכמים והפרת הסכם',
      isDynamicClause: true,
      changeReason: 'סכום הפיצוי המוסכם היומי',
      segments: [
        seg('בגין כל יום של איחור בלתי מוצדק בביצוע ההתחייבויות או אי-עמידה במדדי השירות (SLA) שלא תוקנו לאחר התראה, תהא הרשות זכאית לפיצוי מוסכם מראש בסך '),
        dyn(fmtNis(data.contract.liquidatedDamagesDailyNis)),
        seg(' ליום, וזאת מבלי לגרוע מכל סעד אחר לפי דין ומהזכות לחלט את ערבות הביצוע.'),
      ],
    },
    {
      id: 'c-1-no-employment',
      title: 'היעדר יחסי עובד-מעביד ואחריות נזיקית',
      isDynamicClause: false,
      segments: [
        seg(
          'מוצהר ומוסכם כי הספק פועל כקבלן עצמאי בלבד, ולא יתקיימו יחסי עובד-מעביד בין הרשות לבין הספק או מי מעובדיו. הספק ישא באחריות בלעדית לכל נזק גוף או רכוש שייגרם עקב ביצוע ההסכם וישפה את הרשות בגין כל תביעה כאמור.',
        ),
      ],
    },
    {
      id: 'c-1-jurisdiction',
      title: 'סמכות שיפוט ודין חל',
      isDynamicClause: true,
      changeReason: 'עיר סמכות השיפוט המקומית מפרופיל הרשות',
      segments: [
        seg('על הסכם זה יחול הדין הישראלי בלבד. סמכות השיפוט המקומית הבלעדית בכל סכסוך הנובע מהסכם זה תהיה נתונה לבתי המשפט המוסמכים בעיר '),
        dyn(municipality.defaultCourtCity, true),
        seg('.'),
      ],
    },
  ];

  appendicesIncluded.push('נספח 1 לחוזה — מפרט טכני / מפרט שירותים');
  appendicesIncluded.push(`נספח 2 לחוזה — אישור קיום ביטוחים (${INSURANCE_TIER_LABELS[data.contract.insuranceTier]})`);
  appendicesIncluded.push('נספח 3 לחוזה — נוסח ערבות ביצוע');

  const partCSections: AssembledSection[] = [
    {
      id: 'sec-c-0',
      part: 'PART_C_CONTRACT',
      partTitle: 'חלק ג׳ — ההסכם ונספחיו',
      number: 'חוזה',
      title: 'הסכם התקשרות',
      clauses: numberClauses('5', contractClauses),
    },
    {
      id: 'sec-c-1',
      part: 'PART_C_CONTRACT',
      partTitle: 'חלק ג׳ — ההסכם ונספחיו',
      number: 'נספח 1 לחוזה',
      title: 'מפרט טכני / מפרט השירותים',
      clauses: numberClauses('6', [
        {
          id: 'c-spec-main',
          title: 'תיאור השירותים / העבודות',
          isDynamicClause: true,
          changeReason: 'מפרט טכני/שירותים ייעודי למכרז',
          segments: [dyn(data.contract.technicalSpecSummary)],
        },
        {
          id: 'c-spec-deliverables',
          title: 'תוצרים ואבני דרך מחייבים',
          isDynamicClause: true,
          changeReason: 'רשימת תוצרים ואבני דרך',
          segments: [dyn(data.contract.deliverablesList)],
        },
      ]),
    },
    {
      id: 'sec-c-2',
      part: 'PART_C_CONTRACT',
      partTitle: 'חלק ג׳ — ההסכם ונספחיו',
      number: 'נספח 2 לחוזה',
      title: 'נספח ביטוחים ואישור קיום ביטוחים',
      clauses: numberClauses('7', [
        {
          id: 'c-ins-intro',
          title: 'חובות הביטוח של הזוכה',
          isDynamicClause: true,
          changeReason: `בחירת מסלול ביטוחים (${INSURANCE_TIER_LABELS[data.contract.insuranceTier]})`,
          segments: [
            seg('הספק מתחייב לערוך ולקיים על חשבונו לאורך כל תקופת ההסכם את פוליסות הביטוח המפורטות להלן (מסלול: '),
            dyn(INSURANCE_TIER_LABELS[data.contract.insuranceTier]),
            seg(') ולהמציא ל'),
            dyn(municipality.officialName),
            seg(
              ' אישור קיום ביטוחים חתום על ידי המבטח בנוסח תקני. כל פוליסה תכלול הרחבה של הרשות כמבוטח נוסף, סעיף אחריות צולבת, וסעיף ויתור מפורש על זכות התחלוף (סוברוגציה) כלפי הרשות ועובדיה.',
            ),
          ],
          table: {
            headers: ['סוג הפוליסה', 'גבול אחריות מינימלי', 'הרחבות ותנאים מחייבים'],
            rows: buildInsuranceRequirements(data.contract.insuranceTier, municipality.officialName),
            highlightDynamicCells: true,
          },
        },
      ]),
    },
    {
      id: 'sec-c-3',
      part: 'PART_C_CONTRACT',
      partTitle: 'חלק ג׳ — ההסכם ונספחיו',
      number: 'נספח 3 לחוזה',
      title: 'נוסח ערבות ביצוע',
      clauses: numberClauses('8', [
        {
          id: 'c-perf-guar-text',
          title: 'כתב ערבות ביצוע אוטונומית',
          isDynamicClause: true,
          changeReason: 'הזרקת אחוז ותוקף ערבות הביצוע',
          segments: [
            seg('לכבוד: '),
            dyn(municipality.officialName, true),
            seg('. לבקשת הספק, אנו ערבים בזה כלפיכם לסילוק כל סכום עד שיעור של '),
            dyn(`${data.contract.performanceGuaranteePercent}%`, true),
            seg(` משווי ההתקשרות בגין ${procurementTypeLabel} מס׳ `),
            dyn(data.general.tenderNumber, true),
            seg(
              '. נשלם לכם כל סכום נדרש תוך 7 ימים מקבלת דרישתכם הראשונה בכתב ללא צורך בהנמקה או הוכחת הפרה. ערבות זו תעמוד בתוקפה עד ',
            ),
            dyn(`${data.contract.performanceGuaranteeExtraDays} ימים לאחר תום תקופת ההתקשרות`),
            seg('.'),
          ],
        },
      ]),
    },
  ];

  if (data.contract.includeConfidentiality || data.contract.includePrivacyAndInfoSec) {
    const appendixTitle = data.contract.includePrivacyAndInfoSec
      ? 'נספח סודיות, הגנת פרטיות ואבטחת מידע'
      : 'נספח שמירת סודיות';
    appendicesIncluded.push(`נספח 4 לחוזה — ${appendixTitle}`);

    const secClauses: ClauseDraft[] = [];
    if (data.contract.includeConfidentiality) {
      secClauses.push({
        id: 'c-conf-1',
        title: 'חובת שמירת סודיות מוחלטת',
        isDynamicClause: true,
        changeReason: 'הפעלת נספח שמירת סודיות',
        segments: [
          seg('הספק וכל מי מטעמו מתחייבים לשמור בסודיות מוחלטת כל מידע, מסמך, נתון או חומר של '),
          dyn(municipality.officialName),
          seg(
            ' שיגיע לידיהם עקב ההתקשרות, ולא להעבירו או לחשוף אותו לצד שלישי ללא אישור מראש ובכתב מאת הרשות, הן במהלך ההסכם והן לאחר סיומו.',
          ),
        ],
      });
    }
    if (data.contract.includePrivacyAndInfoSec) {
      secClauses.push({
        id: 'c-priv-1',
        title: 'הגנת פרטיות ואבטחת מידע (חוק הגנת הפרטיות ותיקון 13)',
        isDynamicClause: true,
        changeReason: 'הפעלת נספח הגנת פרטיות ואבטחת מידע (תיקון 13)',
        segments: [
          dyn(
            'הואיל ובמסגרת ההתקשרות נחשף הספק למידע אישי או למאגרי מידע של הרשות, מתחייב הספק לעמוד במלוא הוראות חוק הגנת הפרטיות, התשמ״א-1981 (לרבות תיקון 13), ותקנות הגנת הפרטיות (אבטחת מידע), התשע״ז-2017, למנות אחראי אבטחת מידע, לדווח מידית לרשות על כל אירוע אבטחה תוך 24 שעות, ולמחוק או להשיב כל מידע אישי בסיום ההתקשרות.',
          ),
        ],
      });
    }

    partCSections.push({
      id: 'sec-c-4',
      part: 'PART_C_CONTRACT',
      partTitle: 'חלק ג׳ — ההסכם ונספחיו',
      number: 'נספח 4 לחוזה',
      title: appendixTitle,
      clauses: numberClauses('9', secClauses),
    });
  }

  const sections: AssembledSection[] = [
    {
      id: 'sec-a-1',
      part: 'PART_A_TENDER',
      partTitle: `חלק א׳ — הזמנה להציע הצעות ותנאי ${procurementTypeLabel}`,
      number: '1',
      title: 'הקדמה, מהות המכרז, זוכים ותקופת ההתקשרות',
      clauses: numberClauses('1', sec1Clauses),
    },
    {
      id: 'sec-a-2',
      part: 'PART_A_TENDER',
      partTitle: `חלק א׳ — הזמנה להציע הצעות ותנאי ${procurementTypeLabel}`,
      number: '2',
      title: 'תנאים מוקדמים להשתתפות במכרז (תנאי סף)',
      clauses: numberClauses('2', sec2Clauses),
    },
    {
      id: 'sec-a-3',
      part: 'PART_A_TENDER',
      partTitle: `חלק א׳ — הזמנה להציע הצעות ותנאי ${procurementTypeLabel}`,
      number: '3',
      title: 'אמות המידה להכרעה במכרז',
      clauses: numberClauses('3', sec3Clauses),
    },
    {
      id: 'sec-a-4',
      part: 'PART_A_TENDER',
      partTitle: `חלק א׳ — הזמנה להציע הצעות ותנאי ${procurementTypeLabel}`,
      number: '4',
      title: 'כללי המשחק, לוחות זמנים וסמכויות ועדת המכרזים',
      clauses: numberClauses('4', sec4Clauses),
    },
    ...partBSections,
    ...partCSections,
  ];

  const allClauses = sections.flatMap((s) => s.clauses);
  const dynamicClauseCount = allClauses.filter((c) => c.isDynamicClause).length;

  // Build Template Changes Report (דוח שינויים מהתבנית)
  const changesFromMaster: TemplateChangeEntry[] = [];
  for (const sec of sections) {
    for (const cl of sec.clauses) {
      if (!cl.isDynamicClause) continue;
      const dynValues = cl.segments
        .filter((s) => s.highlight)
        .map((s) => s.text.trim())
        .filter(Boolean);
      changesFromMaster.push({
        sectionTitle: `${sec.number}. ${sec.title}`,
        clauseNumber: cl.number,
        clauseTitle: cl.title || 'סעיף מותאם',
        reason: 'סעיף/משתנה שנקבע מתשובות האשף או מפרופיל הרשות (מסומן בצהוב בטיוטה)',
        dynamicValues: dynValues.slice(0, 4),
      });
    }
  }

  const executiveSummary: ExecutiveSummary = {
    municipalityName: municipality.officialName,
    procurementTypeLabel,
    tenderNumber: data.general.tenderNumber,
    tenderTitle: data.general.title,
    categoryLabel,
    procedureLabel: data.general.isFramework ? `${procedureLabel} (מכרז מסגרת)` : procedureLabel,
    winnersSummary,
    contractPeriodLabel: contractPeriodFull,
    estimatedBudgetFormatted: `${fmtNis(data.general.estimatedBudgetNis)} (אומדן פנימי — לא לפרסום בחוברת)`,
    keyDates: [
      { label: 'פרסום המכרז', value: fmtDateHe(data.management.publishDate) },
      ...(data.management.siteVisitMode !== 'NONE'
        ? [
            {
              label: `כנס מציעים / סיור (${data.management.siteVisitMode === 'MANDATORY' ? 'חובה' : 'רשות'})`,
              value: fmtDateHe(data.management.siteVisitDate),
            },
          ]
        : []),
      { label: 'שאלות הבהרה עד', value: fmtDateHe(data.management.clarificationsDeadline) },
      { label: 'מענה להבהרות עד', value: fmtDateHe(data.management.clarificationsResponseDeadline) },
      {
        label: 'מועד אחרון להגשה',
        value: `${fmtDateHe(data.management.submissionDeadline)} בשעה ${data.management.submissionTime}`,
      },
    ],
    thresholdConditionsSummary: thresholdSummaryList,
    evaluationWeightsSummary: data.criteria.items.map((i) => ({
      title: i.title,
      weight: i.weight,
      type: i.type,
    })),
    guaranteesSummary: [
      data.pricing.bidGuaranteeRequired
        ? `ערבות הצעה: ${fmtNis(data.pricing.bidGuaranteeAmountNis)} בתוקף עד ${fmtDateHe(data.pricing.bidGuaranteeValidUntil)}`
        : 'ערבות הצעה: אינה נדרשת',
      `ערבות ביצוע: ${data.contract.performanceGuaranteePercent}% מהיקף ההתקשרות + ${data.contract.performanceGuaranteeExtraDays} ימים`,
      `ביטוחים: ${INSURANCE_TIER_LABELS[data.contract.insuranceTier]}`,
    ],
    appendicesIncluded,
    linterSummary: {
      score: linterReport.score,
      errorCount: linterReport.errorCount,
      warningCount: linterReport.warningCount,
      openWarnings: linterReport.findings
        .filter((f) => f.severity !== 'INFO')
        .map((f) => `[${f.severity === 'ERROR' ? 'שגיאה' : 'אזהרה'}] ${f.title}`),
    },
    preparedBy: `${data.review.preparedByName} (${data.review.preparedByRole})`,
    generatedAtIso: new Date().toISOString(),
  };

  return {
    municipality,
    procurementTypeLabel,
    tenderNumber: data.general.tenderNumber,
    tenderTitle: data.general.title,
    categoryLabel,
    procedureLabel,
    sections,
    executiveSummary,
    linterReport,
    changesFromMaster,
    dynamicClauseCount,
    totalClauseCount: allClauses.length,
    wizardData: data,
  };
}
