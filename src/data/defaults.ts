import type {
  MunicipalityProfile,
  TenderCategory,
  TenderRecord,
  TenderWizardData,
} from '../types/tender';

export const SEED_MUNICIPALITIES: MunicipalityProfile[] = [
  {
    id: 'muni-demo-north',
    officialName: 'עיריית נוף הגליל (הדגמה)',
    authorityType: 'עירייה',
    address: 'שדרות מעלה יצחק 1, נוף הגליל',
    tenderBoxLocation: 'בניין העירייה, קומה א׳, חדר 108 — תיבת המכרזים הראשית',
    committeeName: 'ועדת המכרזים העירונית',
    departmentName: 'מחלקת התקשרויות, רכש וביטוח',
    legalAdvisorTitle: 'היועץ המשפטי לעירייה',
    contactPhone: '04-6478800',
    contactEmail: 'tenders@demo-muni.org.il',
    website: 'https://www.demo-muni.org.il/tenders',
    defaultCourtCity: 'נצרת',
  },
  {
    id: 'muni-demo-south',
    officialName: 'מועצה מקומית גבעת האלה (הדגמה)',
    authorityType: 'מועצה מקומית',
    address: 'רחוב הרקפת 12, גבעת האלה',
    tenderBoxLocation: 'בניין המועצה המקומית, קומת קרקע, מזכירות המועצה — תיבת המכרזים',
    committeeName: 'ועדת המכרזים של המועצה המקומית',
    departmentName: 'אגף כספים והתקשרויות',
    legalAdvisorTitle: 'היועצת המשפטית למועצה',
    contactPhone: '08-6554400',
    contactEmail: 'michrazim@givat-haela.muni.il',
    website: 'https://www.givat-haela.muni.il/tenders',
    defaultCourtCity: 'אשקלון',
  },
];

function formatDateOffset(daysFromToday: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysFromToday);
  return date.toISOString().slice(0, 10);
}

export function createDefaultWizardData(
  category: TenderCategory = 'SERVICES',
  tenderNumber = '14/2026',
): TenderWizardData {
  const isWorks = category === 'WORKS';
  const isGoods = category === 'GOODS';
  const isFramework = category === 'FRAMEWORK';

  const defaultTitle = isWorks
    ? 'עבודות שיפוץ, הנגשה והקמת הצללות במוסדות חינוך עירוניים'
    : isGoods
      ? 'אספקה והתקנה של ציוד מחשוב, מסכים חכמים וציוד היקפי למוסדות חינוך'
      : isFramework
        ? 'מכרז מסגרת לשירותי תחזוקת מערכות מיזוג אוויר במבני ציבור'
        : 'שירותי גינון, פיתוח נופי ואחזקת פארקים ושטחים ציבוריים פתוחים';

  const defaultPurpose = isWorks
    ? 'ביצוע עבודות בינוי, שיפוץ, התאמות נגישות והקמת מתקני הצללה במוסדות חינוך ובמבני ציבור בתחומי הרשות, בהתאם למפרט הטכני ולכתב הכמויות.'
    : isGoods
      ? 'אספקה, הובלה, התקנה ומתן אחריות לציוד קצה טכנולוגי ועמדות עבודה למוסדות החינוך ואגפי הרשות, לפי מפרט טכני אחיד ונטול דרישת מותג.'
      : isFramework
        ? 'התקשרות מסגרת למתן שירותי תחזוקה מונעת, תיקון שבר והחלפת מערכות מיזוג אוויר במבני הציבור של הרשות לפי קריאות שירות ומחירון קבוע.'
        : 'מתן שירותי גינון, גיזום, השקיה מבוקרת ואחזקה שוטפת של פארקים, גינות ציבוריות, כיכרות ושטחים ירוקים בתחומי הרשות המקומית.';

  return {
    general: {
      tenderNumber,
      title: defaultTitle,
      category,
      procedureType: isFramework ? 'FRAMEWORK' : isGoods ? 'ONE_STAGE' : 'TWO_STAGE',
      purposeDescription: defaultPurpose,
      contractMonths: isWorks ? 12 : 24,
      optionPeriodsCount: isWorks ? 1 : 3,
      optionPeriodMonths: 12,
      estimatedBudgetNis: isWorks ? 3500000 : isGoods ? 1200000 : 2400000,
      documentPurchaseFeeNis: 0,
      allowJointVenture: false,
    },
    thresholds: {
      requirePublicBodiesLaw: true,
      requireIsraeliEntity: true,
      requireValidBookkeeping: true,
      requireDisabilityRepresentation: true,
      customConditions: [
        {
          id: 'tc-exp-1',
          kind: 'EXPERIENCE',
          title: 'ניסיון מקצועי מוכח במגזר הציבורי או המוניציפלי',
          description: isWorks
            ? 'ניסיון בביצוע פרויקטים של בינוי או שיפוץ מוסדות חינוך ומבני ציבור עבור רשויות מקומיות או גופים ציבוריים.'
            : isGoods
              ? 'ניסיון באספקה והטמעה של ציוד טכנולוגי למוסדות חינוך או גופים ציבוריים בהיקף מצטבר העולה על 500,000 ש"ח.'
              : 'ניסיון במתן שירותי אחזקה ותפעול שוטף עבור רשויות מקומיות או גופים ציבוריים.',
          experienceSinceYear: 2023,
          projectCount: 2,
          projectSector: isWorks
            ? 'בינוי ושיפוץ מוסדות חינוך ומבני ציבור'
            : isGoods
              ? 'אספקת ציוד טכנולוגי למוסדות ציבור'
              : 'שירותי אחזקה ותפעול ברשויות מקומיות',
          sec2aChecks: {
            servesPurpose: true,
            notOverlyStrict: true,
            notTailored: true,
          },
        },
        ...(isWorks
          ? [
              {
                id: 'tc-lic-1',
                kind: 'LICENSE' as const,
                title: 'רישום בפנקס הקבלנים',
                description: 'המציע רשום בפנקס הקבלנים בסיווג מתאים ובתוקף במועד הגשת ההצעה.',
                licenseOrClassification: 'ענף 100 (בנייה) בסיווג ג-2 ומעלה, או ענף משנה 131 בסיווג א-2 ומעלה',
                sec2aChecks: {
                  servesPurpose: true,
                  notOverlyStrict: true,
                  notTailored: true,
                },
              },
            ]
          : []),
        {
          id: 'tc-turn-1',
          kind: 'TURNOVER',
          title: 'מחזור כספי שנתי מינימלי',
          description: 'מחזור כספי שנתי ממוצע בתחומי המכרז החל משנת 2023 (לפי דוחות כספיים מבוקרים או אישור רואה חשבון).',
          minAnnualTurnoverNis: isWorks ? 3000000 : isGoods ? 1000000 : 2000000,
          sec2aChecks: {
            servesPurpose: true,
            notOverlyStrict: true,
            notTailored: true,
          },
        },
      ],
    },
    criteria: {
      awardMethod: isGoods ? 'LOWEST_PRICE' : 'QUALITY_AND_PRICE',
      minQualityScore: 70,
      items: isGoods
        ? [
            {
              id: 'cr-price',
              type: 'PRICE',
              title: 'הצעת המחיר',
              weight: 100,
              measurementMethod: 'הצעת המחיר הזולה ביותר תקבל 100 נקודות; יתר ההצעות ינוקדו ביחס הפוך להצעה הזולה ביותר.',
            },
          ]
        : [
            {
              id: 'cr-price',
              type: 'PRICE',
              title: 'הצעת המחיר',
              weight: 60,
              measurementMethod: 'ההצעה הזולה ביותר מבין ההצעות שעברו את סף האיכות תקבל 100% מציון המחיר; יתר ההצעות ינוקדו יחסית לפי הנוסחה (מחיר זול / מחיר הצעה) × משקל.',
            },
            {
              id: 'cr-exp',
              type: 'QUALITY',
              title: 'היקף הניסיון הנוסף מעבר לתנאי הסף',
              weight: 20,
              measurementMethod: '5 נקודות לכל פרויקט רלוונטי נוסף שהושלם החל משנת 2023 בהיקף של 400,000 ש"ח ומעלה, עד לתקרה של 20 נקודות.',
            },
            {
              id: 'cr-team',
              type: 'QUALITY',
              title: 'כוח אדם מקצועי, זמני תגובה ומערך בקרת איכות',
              weight: 20,
              measurementMethod: 'ניקוד מדורג לפי תקן צוות ייעודי (10 נק׳), התחייבות לזמן תגובה לתקלה דחופה מתחת ל-4 שעות (5 נק׳), ותוכנית עבודה ובקרת איכות מדידה (5 נק׳).',
            },
          ],
    },
    pricing: {
      pricingModel: isWorks ? 'BILL_OF_QUANTITIES' : isFramework ? 'DISCOUNT_PERCENT' : 'LUMP_SUM',
      vatIncluded: false,
      bidGuaranteeRequired: true,
      bidGuaranteeAmountNis: isWorks ? 120000 : isGoods ? 40000 : 75000,
      bidGuaranteeValidUntil: formatDateOffset(120),
      pricingNotes: 'המחירים כוללים את כלל ההוצאות הישירות והעקיפות, הובלה, ציוד, ביטוחים, כוח אדם ורווח קבלני.',
    },
    management: {
      publishDate: formatDateOffset(0),
      siteVisitMode: isGoods ? 'NONE' : 'OPTIONAL',
      siteVisitDate: formatDateOffset(10),
      siteVisitLocation: 'לובי בניין הרשות — יציאה מרוכזת לסיור בשטח',
      clarificationsDeadline: formatDateOffset(16),
      submissionDeadline: formatDateOffset(30),
      submissionTime: '14:00',
      submissionChannel: 'PHYSICAL_BOX',
      allowSplitAward: isFramework,
      allowNegotiation: true,
      clarificationsProtocolMandatory: true,
    },
    contract: {
      paymentTermsDays: 45,
      indexationType: isWorks ? 'CONSTRUCTION_INDEX' : 'CPI',
      performanceGuaranteePercent: 5,
      performanceGuaranteeExtraDays: 60,
      liquidatedDamagesDailyNis: 1500,
      technicalSpecSummary: isWorks
        ? 'הקבלן יבצע את כלל עבודות הבנייה, ההנגשה וההצללה בהתאם לתקני מכון התקנים הישראלי, הוראות הבטיחות בעבודה ולוח הזמנים המאושר, כולל פינוי פסולת לאתר מורשה ומסירת תוכניות As-Made.'
        : isGoods
          ? 'אספקת ציוד חדש באריזתו המקורית העומד בתקן ישראלי/אירופי מקביל, כולל התקנה באתר המזמין, הדרכת משתמשים ו-36 חודשי אחריות באתר הלקוח (On-Site).'
          : 'הספק יעמיד צוותים מקצועיים מיומנים וציוד תקני לביצוע שוטף של כלל השירותים, בהתאם לתוכנית עבודה חודשית, עמידה במדדי SLA, ודיווח חודשי מפורט למנהל האגף המזמין.',
      deliverablesList: isWorks
        ? '1. כתב כמויות מבוצע ומאושר ע"י מפקח\n2. אישורי בדיקות מעבדה מאושרת\n3. תוכניות עדות (As-Made) ותיק מתקן\n4. תעודת גמר ותקופת בדק בת 12 חודשים'
        : '1. תוכנית עבודה שנתית וחודשית מאושרת\n2. דוח ביצוע חודשי מפורט הכולל בקרת איכות\n3. מענה לקריאות חירום תוך 4 שעות עבודה\n4. תיעוד דיגיטלי של עמידה בלוחות זמנים',
      insuranceTier: isWorks ? 'CONSTRUCTION_WORKS' : isGoods ? 'LIGHT_SUPPLY' : 'STANDARD_SERVICES',
      includeConfidentiality: true,
      involvesPersonalData: false,
      includePrivacyAndInfoSec: false,
      declarations: {
        noCriminalRecord: true,
        noConflictOfInterest: true,
        equalRightsDisabilities: true,
        foreignWorkersAndMinWage: true,
      },
    },
    review: {
      acknowledgedWarnings: [],
      highlightChangesInDocx: true,
      preparedByName: 'מנהל/ת מחלקת התקשרויות',
      preparedByRole: 'עורך/ת המכרז',
    },
  };
}

export function createSeedTenders(): TenderRecord[] {
  const now = new Date().toISOString();
  const t1Data = createDefaultWizardData('SERVICES', '14/2026');
  const t2Data = createDefaultWizardData('WORKS', '18/2026');
  const t3Data = createDefaultWizardData('GOODS', '07/2026');

  return [
    {
      id: 'tender-seed-1',
      municipalityId: 'muni-demo-north',
      tenderNumber: t1Data.general.tenderNumber,
      title: t1Data.general.title,
      category: t1Data.general.category,
      procedureType: t1Data.general.procedureType,
      status: 'LEGAL_REVIEW',
      currentStep: 7,
      wizardData: t1Data,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tender-seed-2',
      municipalityId: 'muni-demo-north',
      tenderNumber: t2Data.general.tenderNumber,
      title: t2Data.general.title,
      category: t2Data.general.category,
      procedureType: t2Data.general.procedureType,
      status: 'DRAFT',
      currentStep: 3,
      wizardData: t2Data,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tender-seed-3',
      municipalityId: 'muni-demo-south',
      tenderNumber: t3Data.general.tenderNumber,
      title: t3Data.general.title,
      category: t3Data.general.category,
      procedureType: t3Data.general.procedureType,
      status: 'READY',
      currentStep: 7,
      wizardData: t3Data,
      createdAt: now,
      updatedAt: now,
    },
  ];
}
