import {
  CATEGORY_LABELS,
  INDEXATION_LABELS,
  INSURANCE_TIER_LABELS,
  PRICING_MODEL_LABELS,
  PROCEDURE_LABELS,
  type AssembledClause,
  type AssembledDocument,
  type AssembledSection,
  type ExecutiveSummary,
  type MunicipalityProfile,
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
  const categoryLabel = CATEGORY_LABELS[data.general.category];
  const procedureLabel = PROCEDURE_LABELS[data.general.procedureType];

  const optionLabel =
    data.general.optionPeriodsCount > 0
      ? `בתוספת ${data.general.optionPeriodsCount} תקופות אופציה בנות ${data.general.optionPeriodMonths} חודשים כל אחת (שמורות לרשות בלבד)`
      : 'ללא תקופות אופציה';

  const contractPeriodFull = `${data.general.contractMonths} חודשים, ${optionLabel}`;
  const appendicesIncluded: string[] = [];

  // =========================================================================
  // PART A — THE TENDER (המכרז — מסדיר את התחרות)
  // Structured consistently on the single unified municipal tender blueprint
  // =========================================================================
  const sec1Clauses: ClauseDraft[] = [
    {
      id: 'a-1-invitation',
      title: 'הזמנה להציע הצעות',
      isDynamicClause: true,
      segments: [
        dyn(municipality.officialName, true),
        seg(' (להלן: "הרשות" או "המזמין"), באמצעות '),
        dyn(municipality.departmentName),
        seg(', מזמינה בזאת מציעים העומדים בכל תנאי הסף להגיש הצעות במסגרת '),
        dyn(`${procedureLabel} מס' ${data.general.tenderNumber}`, true),
        seg(' בנושא: '),
        dyn(data.general.title, true),
        seg('.'),
      ],
    },
    {
      id: 'a-1-purpose',
      title: 'מהות ותכלית ההתקשרות',
      isDynamicClause: true,
      segments: [
        seg('מטרת המכרז היא בחירת ספק/קבלן מתאים לביצוע ההתקשרות כדלקמן: '),
        dyn(data.general.purposeDescription),
      ],
    },
    {
      id: 'a-1-separation',
      title: 'הפרדה בין מסמכי המכרז לחוזה',
      isDynamicClause: false,
      segments: [
        seg(
          'חוברת זו מחולקת באופן סדור לשלושה חלקים: חלק א׳ וחלק ב׳ (המכרז ונספחיו) מסדירים את כללי התחרות, תנאי הסף, אמות המידה ואופן הגשת ההצעות; חלק ג׳ (ההסכם ונספחיו) מסדיר את מערכת היחסים החוזית ותנאי ההתקשרות מול הזוכה במכרז.',
        ),
      ],
    },
    {
      id: 'a-1-period',
      title: 'תקופת ההתקשרות ואופציות',
      isDynamicClause: true,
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
      title: 'עיון והורדת מסמכי המכרז',
      isDynamicClause: true,
      segments:
        data.general.documentPurchaseFeeNis > 0
          ? [
              seg('ניתן לעיין במסמכי המכרז ללא תשלום באתר האינטרנט של הרשות בכתובת '),
              dyn(municipality.website),
              seg(' או במשרדי '),
              dyn(municipality.departmentName),
              seg(` (${municipality.address}). השתתפות במכרז כרוכה בתשלום דמי רכישת מסמכים בסך `),
              dyn(fmtNis(data.general.documentPurchaseFeeNis)),
              seg(' (שאינם מוחזרים). הנוסח המחייב הוא הנוסח הרשמי המופקד בידי הרשות.'),
            ]
          : [
              seg('מסמכי המכרז זמינים לעיון ולהורדה ללא תשלום באתר האינטרנט של הרשות בכתובת '),
              dyn(municipality.website),
              seg(' וכן לעיון במשרדי '),
              dyn(municipality.departmentName),
              seg(' בכתובת '),
              dyn(municipality.address),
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
          'רשאי להשתתף במכרז רק מציע העומד באופן מלא ומצטבר בכל תנאי הסף המפורטים להלן במועד האחרון להגשת ההצעות. תנאי הסף הם תנאים בינאריים (עובר/נכשל), והצעה שאינה עומדת באחד מהם עלולה להיפסל על הסף.',
        ),
      ],
    },
  ];

  if (data.thresholds.requireIsraeliEntity) {
    sec2Clauses.push({
      id: 'a-2-legal-entity',
      title: 'כשירות משפטית — ישות משפטית אחת',
      isDynamicClause: !data.general.allowJointVenture ? false : true,
      segments: data.general.allowJointVenture
        ? [
            seg('המציע הוא יחיד אזרח ישראל או תאגיד הרשום כדין בישראל. '),
            dyn('במכרז זה תותר גם הגשת הצעה על ידי מיזם משותף (Joint Venture) בתנאי ששני השותפים מתחייבים ביחד ולחוד.'),
          ]
        : [
            seg(
              'המציע הוא ישות משפטית אחת בלבד — יחיד תושב ישראל או תאגיד הרשום כדין בישראל (חברה, שותפות רשומה או עמותה בעלת אישור ניהול תקין). לא תתקבל הצעה המוגשת על ידי "מיזם משותף" (Joint Venture), קבוצת חברות או "חברה בייסוד".',
            ),
          ],
    });
  }

  if (data.thresholds.requirePublicBodiesLaw) {
    sec2Clauses.push({
      id: 'a-2-public-bodies-law',
      title: 'אישורים לפי חוק עסקאות גופים ציבוריים, התשל"ו-1976',
      isDynamicClause: false,
      segments: [
        seg(
          'המציע מחזיק בכל האישורים התקפים הנדרשים לפי חוק עסקאות גופים ציבוריים, התשל"ו-1976, לרבות: אישור פקיד שומה / רואה חשבון על ניהול פנקסי חשבונות ורשומות, אישור ניכוי מס במקור, ותצהיר מאומת בפני עורך דין בדבר היעדר הרשעות בעבירות לפי חוק עובדים זרים וחוק שכר מינימום.',
        ),
      ],
    });
  }

  if (data.thresholds.requireDisabilityRepresentation) {
    sec2Clauses.push({
      id: 'a-2-disability-rep',
      title: 'ייצוג הולם לאנשים עם מוגבלות (סעיף 2ב1 לחוק)',
      isDynamicClause: true,
      segments: [
        dyn(
          'המציע עומד בהוראות סעיף 2ב1 לחוק עסקאות גופים ציבוריים לעניין ייצוג הולם לאנשים עם מוגבלות, וצירף תצהיר מתאים בנוסח המצורף בנספח ב׳.',
        ),
      ],
    });
  }

  if (data.pricing.bidGuaranteeRequired) {
    sec2Clauses.push({
      id: 'a-2-bid-guarantee',
      title: 'ערבות הצעה (ערבות מכרז)',
      isDynamicClause: true,
      segments: [
        seg('המציע צירף להצעתו ערבות בנקאית אוטונומית ובלתי מותנית (או ערבות מחברת ביטוח ישראלית מורשית) בנוסח המדויק שבנספח ג׳, לטובת '),
        dyn(municipality.officialName),
        seg(', בסך '),
        dyn(fmtNis(data.pricing.bidGuaranteeAmountNis), true),
        seg(', ובתוקף לפחות עד ליום '),
        dyn(fmtDateHe(data.pricing.bidGuaranteeValidUntil), true),
        seg('.'),
      ],
    });
  }

  const thresholdSummaryList: string[] = [];
  if (data.thresholds.requireIsraeliEntity) {
    thresholdSummaryList.push(
      data.general.allowJointVenture
        ? 'כשירות משפטית בישראל (כולל מיזם משותף)'
        : 'ישות משפטית אחת רשומה בישראל (ללא מיזם משותף/חברה בייסוד)',
    );
  }
  if (data.thresholds.requirePublicBodiesLaw) {
    thresholdSummaryList.push('אישורים תקפים לפי חוק עסקאות גופים ציבוריים (ניהול ספרים, מס במקור, שכר מינימום)');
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
        seg(` (ללא מע"מ). ${cond.description}`),
      );
      thresholdSummaryList.push(
        `מחזור כספי שנתי מינימלי: ${fmtNis(cond.minAnnualTurnoverNis ?? 0)}`,
      );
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
                      `זהו מכרז דו-שלבי: תחילה תיבדק הצעת האיכות, ורק מציעים שיקבלו ציון איכות מזערי של ${data.criteria.minQualityScore} נקודות מתוך 100 יעברו לשלב פתיחת מעטפת הצעת המחיר.`,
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
      ? `הגשה פיזית במעטפה סגורה ללא פרטי זיהוי חיצוניים, לתיבת המכרזים בכתובת: ${municipality.tenderBoxLocation}`
      : data.management.submissionChannel === 'DIGITAL'
        ? `הגשה מקוונת בלבד באמצעות פורטל המכרזים של הרשות בכתובת: ${municipality.website}`
        : `הגשה היברידית: הגשת העתק דיגיטלי בפורטל הרשות (${municipality.website}) וכן הפקדת ערבות מקורית בתיבת המכרזים (${municipality.tenderBoxLocation})`;

  const sec4Clauses: ClauseDraft[] = [
    {
      id: 'a-4-schedule',
      title: 'לוח זמנים מחייב למכרז',
      isDynamicClause: true,
      segments: [seg('להלן מועדי המכרז המחייבים. איחור בהגשת ההצעה יביא לפסילתה על הסף:')],
      table: {
        headers: ['שלב בהליך', 'מועד / פרטים'],
        rows: [
          ['מועד פרסום המכרז', fmtDateHe(data.management.publishDate)],
          ...(data.management.siteVisitMode !== 'NONE'
            ? [
                [
                  `סיור מציעים (${data.management.siteVisitMode === 'MANDATORY' ? 'השתתפות חובה' : 'השתתפות רשות'})`,
                  `${fmtDateHe(data.management.siteVisitDate)} | מיקום: ${data.management.siteVisitLocation}`,
                ],
              ]
            : []),
          [
            'מועד אחרון להגשת שאלות הבהרה בכתב',
            `${fmtDateHe(data.management.clarificationsDeadline)} לדוא"ל ${municipality.contactEmail}`,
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
      segments: [
        seg('שאלות הבהרה יופנו בכתב בלבד (בקובץ Word) אל '),
        dyn(municipality.departmentName),
        seg(' בדוא"ל '),
        dyn(municipality.contactEmail),
        seg(' עד למועד הנקוב בטבלת לוח הזמנים. תשובות הרשות יפורסמו כפרוטוקול הבהרות אחיד באתר הרשות ('),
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
      segments: [
        dyn(submissionChannelText),
        seg('. על גבי המעטפה יצוין אך ורק מספר המכרז: '),
        dyn(`"מכרז מס' ${data.general.tenderNumber} — ${data.general.title}"`),
        seg('.'),
      ],
    },
    {
      id: 'a-4-committee-powers',
      title: 'סמכויות ועדת המכרזים',
      isDynamicClause: true,
      segments: [
        dyn(municipality.committeeName),
        seg(' אינה מתחייבת לקבל את ההצעה הזולה ביותר או כל הצעה שהיא, ורשאית לבטל את המכרז או לפרסם מכרז חדש מטעמים תקציביים, מקצועיים או ענייניים לפי תקנות העיריות (מכרזים). '),
        ...(data.management.allowSplitAward
          ? [dyn('הוועדה רשאית לפצל את הזכייה בין יותר ממציע אחד בהתאם לצורכי הרשות. ')]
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
  // PART B — TENDER APPENDICES (נספחי המכרז)
  // =========================================================================
  appendicesIncluded.push('נספח א׳ — טופס ההצעה והצעת המחיר');
  const partBAppendixA: ClauseDraft[] = [
    {
      id: 'b-a-bid-form',
      title: 'כתב ההצעה והצהרת המציע',
      isDynamicClause: true,
      segments: [
        seg('לכבוד: '),
        dyn(municipality.officialName, true),
        seg(' — '),
        dyn(municipality.committeeName),
        seg('. הנדון: הצעה למכרז מס׳ '),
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
          ['כתובת, טלפון ודוא"ל איש קשר', '_________________________________'],
          ['מבנה התמחור במכרז', PRICING_MODEL_LABELS[data.pricing.pricingModel]],
          [
            `סכום ההצעה (${data.pricing.vatIncluded ? 'כולל מע"מ' : 'ללא מע"מ'})`,
            '_________________ ש"ח (ובמילים: ___________________)',
          ],
          ['הערות תמחור מחייבות', data.pricing.pricingNotes || 'לפי תנאי המכרז'],
          ['חתימת מורשי החתימה וחותמת המציע + תאריך', '_________________________________'],
        ],
        highlightDynamicCells: true,
      },
    },
  ];

  appendicesIncluded.push('נספח ב׳ — תצהירים משפטיים (חוק ורשות)');
  const declarationLines: string[] = [
    'תצהיר חובה לפי חוק עסקאות גופים ציבוריים, התשל"ו-1976 (היעדר הרשעות בעבירות עובדים זרים ושכר מינימום).',
    'תצהיר עמידה מלאה בכל תנאי הסף המקצועיים והפיננסיים של המכרז.',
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
      segments: [
        seg(
          'אני הח"מ, ____________, ת.ז. ____________, לאחר שהוזהרתי כי עליי להצהיר את האמת וכי אהיה צפוי לעונשים הקבועים בחוק אם לא אעשה כן, מצהיר בזאת בכתב בשם המציע ',
        ),
        seg('לטובת '),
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
          'אני הח"מ, עו"ד ____________ (מ.ר. ________), מאשר בזאת כי ביום ________ הופיע בפניי מר/גב׳ ____________, שזיהה עצמו באמצעות ת.ז. ________, ולאחר שהזהרתיו כי עליו להצהיר את האמת, אישר את נכונות הצהרתו וחתם עליה בפניי.',
        ),
      ],
    },
  ];

  const partBSections: AssembledSection[] = [
    {
      id: 'sec-b-1',
      part: 'PART_B_TENDER_APPENDICES',
      partTitle: 'חלק ב׳ — נספחי המכרז',
      number: 'נספח א׳',
      title: 'טופס ההצעה והצעת המחיר',
      clauses: numberClauses('א', partBAppendixA),
    },
    {
      id: 'sec-b-2',
      part: 'PART_B_TENDER_APPENDICES',
      partTitle: 'חלק ב׳ — נספחי המכרז',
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
      partTitle: 'חלק ב׳ — נספחי המכרז',
      number: 'נספח ג׳',
      title: 'נוסח כתב ערבות הצעה',
      clauses: numberClauses('ג', [
        {
          id: 'b-c-bid-guarantee-text',
          title: 'כתב ערבות בנקאית אוטונומית',
          isDynamicClause: true,
          segments: [
            seg('לכבוד: '),
            dyn(municipality.officialName, true),
            seg(', '),
            dyn(municipality.address),
            seg('. אנו ערבים בזה כלפיכם לסילוק כל סכום עד לסך של '),
            dyn(fmtNis(data.pricing.bidGuaranteeAmountNis), true),
            seg(' שתדרשו מאת המציע בקשר למכרז מס׳ '),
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
  // PART C — CONTRACT AND ITS APPENDICES (החוזה ונספחיו — מסדיר את ההתקשרות)
  // =========================================================================
  const contractClauses: ClauseDraft[] = [
    {
      id: 'c-1-parties',
      title: 'הצדדים להסכם',
      isDynamicClause: true,
      segments: [
        seg('הסכם זה נערך ונחתם ביום ____ לחודש ________ שנת ______ בין '),
        dyn(municipality.officialName, true),
        seg(' מכתובת '),
        dyn(municipality.address),
        seg(' (להלן: "הרשות" או "המזמין") לבין הזוכה במכרז מס׳ '),
        dyn(data.general.tenderNumber, true),
        seg(' (להלן: "הספק" או "הקבלן").'),
      ],
    },
    {
      id: 'c-1-scope-and-period',
      title: 'מהות ההסכם ותקופתו',
      isDynamicClause: true,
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
      segments: [
        seg('להבטחת מילוי מלא של התחייבויותיו לפי הסכם זה, ימציא הספק לרשות במועד חתימת ההסכם ערבות בנקאית אוטונומית ובלתי מותנית בשיעור של '),
        dyn(`${data.contract.performanceGuaranteePercent}%`, true),
        seg(' מהיקף ההתקשרות הכולל (כולל מע"מ), בתוקף למשך כל תקופת ההסכם ועוד '),
        dyn(`${data.contract.performanceGuaranteeExtraDays} ימים`),
        seg(' לאחר סיומה, בנוסח נספח 3 לחוזה.'),
      ],
    },
    {
      id: 'c-1-damages',
      title: 'פיצויים מוסכמים והפרת הסכם',
      isDynamicClause: true,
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
          segments: [dyn(data.contract.technicalSpecSummary)],
        },
        {
          id: 'c-spec-deliverables',
          title: 'תוצרים ואבני דרך מחייבים',
          isDynamicClause: true,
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
          segments: [
            seg('לכבוד: '),
            dyn(municipality.officialName, true),
            seg('. לבקשת הספק, אנו ערבים בזה כלפיכם לסילוק כל סכום עד שיעור של '),
            dyn(`${data.contract.performanceGuaranteePercent}%`, true),
            seg(' משווי ההתקשרות בגין מכרז מס׳ '),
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
        segments: [
          dyn(
            'הואיל ובמסגרת ההתקשרות נחשף הספק למידע אישי או למאגרי מידע של הרשות, מתחייב הספק לעמוד במלוא הוראות חוק הגנת הפרטיות, התשמ"א-1981 (לרבות תיקון 13), ותקנות הגנת הפרטיות (אבטחת מידע), התשע"ז-2017, למנות אחראי אבטחת מידע, לדווח מידית לרשות על כל אירוע אבטחה תוך 24 שעות, ולמחוק או להשיב כל מידע אישי בסיום ההתקשרות.',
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
      partTitle: 'חלק א׳ — הזמנה להציע הצעות ותנאי המכרז',
      number: '1',
      title: 'הקדמה, מהות המכרז ותקופת ההתקשרות',
      clauses: numberClauses('1', sec1Clauses),
    },
    {
      id: 'sec-a-2',
      part: 'PART_A_TENDER',
      partTitle: 'חלק א׳ — הזמנה להציע הצעות ותנאי המכרז',
      number: '2',
      title: 'תנאים מוקדמים להשתתפות במכרז (תנאי סף)',
      clauses: numberClauses('2', sec2Clauses),
    },
    {
      id: 'sec-a-3',
      part: 'PART_A_TENDER',
      partTitle: 'חלק א׳ — הזמנה להציע הצעות ותנאי המכרז',
      number: '3',
      title: 'אמות המידה להכרעה במכרז',
      clauses: numberClauses('3', sec3Clauses),
    },
    {
      id: 'sec-a-4',
      part: 'PART_A_TENDER',
      partTitle: 'חלק א׳ — הזמנה להציע הצעות ותנאי המכרז',
      number: '4',
      title: 'כללי המשחק, לוחות זמנים וסמכויות ועדת המכרזים',
      clauses: numberClauses('4', sec4Clauses),
    },
    ...partBSections,
    ...partCSections,
  ];

  const allClauses = sections.flatMap((s) => s.clauses);
  const dynamicClauseCount = allClauses.filter((c) => c.isDynamicClause).length;

  const executiveSummary: ExecutiveSummary = {
    municipalityName: municipality.officialName,
    tenderNumber: data.general.tenderNumber,
    tenderTitle: data.general.title,
    categoryLabel,
    procedureLabel,
    contractPeriodLabel: contractPeriodFull,
    estimatedBudgetFormatted: `${fmtNis(data.general.estimatedBudgetNis)} (אומדן פנימי — לא לפרסום בחוברת)`,
    keyDates: [
      { label: 'פרסום המכרז', value: fmtDateHe(data.management.publishDate) },
      ...(data.management.siteVisitMode !== 'NONE'
        ? [
            {
              label: `סיור מציעים (${data.management.siteVisitMode === 'MANDATORY' ? 'חובה' : 'רשות'})`,
              value: fmtDateHe(data.management.siteVisitDate),
            },
          ]
        : []),
      { label: 'שאלות הבהרה עד', value: fmtDateHe(data.management.clarificationsDeadline) },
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
    tenderNumber: data.general.tenderNumber,
    tenderTitle: data.general.title,
    categoryLabel,
    procedureLabel,
    sections,
    executiveSummary,
    linterReport,
    dynamicClauseCount,
    totalClauseCount: allClauses.length,
  };
}
