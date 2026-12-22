import type {
  MunicipalityProfile,
  PricingLineItem,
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
    accessibilityEmail: 'negishut@demo-muni.org.il',
    officeHours: 'ימים א׳, ב׳, ג׳, ה׳ בין השעות 08:30–12:30',
    onlinePaymentUrl: 'https://payments.demo-muni.org.il/tenders',
    defaultDocumentFeeNis: 300,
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
    accessibilityEmail: 'accessibility@givat-haela.muni.il',
    officeHours: 'ימים א׳–ה׳ בין השעות 08:00–13:00',
    onlinePaymentUrl: 'https://payments.givat-haela.muni.il/tenders',
    defaultDocumentFeeNis: 0,
    website: 'https://www.givat-haela.muni.il/tenders',
    defaultCourtCity: 'אשקלון',
  },
];

function formatDateOffset(daysFromToday: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysFromToday);
  return date.toISOString().slice(0, 10);
}

export function normalizeCategory(raw: string | undefined): TenderCategory {
  switch (raw) {
    case 'SERVICES_MAINTENANCE':
    case 'SERVICES':
    case 'FRAMEWORK':
      return 'SERVICES_MAINTENANCE';
    case 'CONSULTING':
      return 'CONSULTING';
    case 'INFRASTRUCTURE_WORKS':
    case 'WORKS':
      return 'INFRASTRUCTURE_WORKS';
    case 'EDUCATION_WELFARE_EVENTS':
      return 'EDUCATION_WELFARE_EVENTS';
    case 'SUPPLY_EQUIPMENT':
    case 'GOODS':
      return 'SUPPLY_EQUIPMENT';
    case 'ASSETS_LEASING':
      return 'ASSETS_LEASING';
    default:
      return 'SERVICES_MAINTENANCE';
  }
}

export function normalizeMunicipalityProfile(
  raw: Partial<MunicipalityProfile> & { id: string },
): MunicipalityProfile {
  return {
    id: raw.id,
    officialName: raw.officialName || 'רשות מקומית',
    authorityType: raw.authorityType || 'עירייה',
    logoDataUrl: raw.logoDataUrl,
    address: raw.address || 'בניין הרשות המקומית',
    tenderBoxLocation: raw.tenderBoxLocation || 'מחלקת התקשרויות — תיבת המכרזים',
    committeeName: raw.committeeName || 'ועדת המכרזים העירונית',
    departmentName: raw.departmentName || 'מחלקת התקשרויות וביטוח',
    legalAdvisorTitle: raw.legalAdvisorTitle || 'היועץ המשפטי לרשות',
    contactPhone: raw.contactPhone || '03-0000000',
    contactEmail: raw.contactEmail || 'tenders@muni.gov.il',
    accessibilityEmail: raw.accessibilityEmail || raw.contactEmail || 'negishut@muni.gov.il',
    officeHours: raw.officeHours || 'ימים א׳, ב׳, ג׳, ה׳ בין השעות 08:30–12:30',
    onlinePaymentUrl: raw.onlinePaymentUrl || '',
    defaultDocumentFeeNis: raw.defaultDocumentFeeNis ?? 300,
    website: raw.website || 'https://www.muni.gov.il',
    defaultCourtCity: raw.defaultCourtCity || 'תל אביב',
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

function defaultPricingItemsFor(category: TenderCategory): PricingLineItem[] {
  if (category === 'INFRASTRUCTURE_WORKS') {
    return [
      { id: 'pi-1', description: 'עבודות הכנה, פירוק ופינוי פסולת לאתר מורשה', unitOrMonthlyVolume: '1 קומפלט' },
      { id: 'pi-2', description: 'עבודות בינוי, שלד והנגשה לפי כתב כמויות', unitOrMonthlyVolume: '350 מ״ר מוערך' },
      { id: 'pi-3', description: 'הקמת מתקני הצללה כולל אישור קונסטרוקטור', unitOrMonthlyVolume: '4 מתקנים' },
    ];
  }
  if (category === 'SUPPLY_EQUIPMENT') {
    return [
      { id: 'pi-1', description: 'אספקת יחידת ציוד קצה תקנית (ללא דרישת מותג)', unitOrMonthlyVolume: '120 יחידות' },
      { id: 'pi-2', description: 'הובלה, התקנה והדרכת צוותים באתר המזמין', unitOrMonthlyVolume: '15 מוסדות' },
      { id: 'pi-3', description: 'הרחבת אחריות ושירות באתר הלקוח (On-Site) ל-36 חודשים', unitOrMonthlyVolume: '120 יחידות' },
    ];
  }
  if (category === 'CONSULTING') {
    return [
      { id: 'pi-1', description: 'שעת ייעוץ של יועץ בכיר (ראש צוות)', unitOrMonthlyVolume: '40 שעות/חודש' },
      { id: 'pi-2', description: 'שעת עבודה של יועץ מקצועי / בודק שטח', unitOrMonthlyVolume: '80 שעות/חודש' },
      { id: 'pi-3', description: 'הפקת דוח בקרה חודשי והצגה לוועדה', unitOrMonthlyVolume: '12 דוחות/שנה' },
    ];
  }
  if (category === 'EDUCATION_WELFARE_EVENTS') {
    return [
      { id: 'pi-1', description: 'תכנון פדגוגי / תוכן מקצועי והכנת מערכים', unitOrMonthlyVolume: '1 חבילה שנתית' },
      { id: 'pi-2', description: 'הפעלה בשטח, הנחיה והפקה מלאה', unitOrMonthlyVolume: '20 מפגשים / אירועים' },
      { id: 'pi-3', description: 'ציוד הגברה, תיעוד, צילום ובטיחות אירוע', unitOrMonthlyVolume: 'קומפלט לאירוע' },
    ];
  }
  if (category === 'ASSETS_LEASING') {
    return [
      { id: 'pi-1', description: 'דמי שכירות חודשיים מוצעים למ״ר (מעל מחיר מינימום)', unitOrMonthlyVolume: '12 חודשים/שנה' },
      { id: 'pi-2', description: 'השקעה בהתאמות נגישות ובטיחות בנכס', unitOrMonthlyVolume: 'חד-פעמי' },
    ];
  }
  return [
    { id: 'pi-1', description: 'קריאת שירות ואחזקה שוטפת בשעות העבודה', unitOrMonthlyVolume: '30 קריאות/חודש' },
    { id: 'pi-2', description: 'קריאת שירות שלא בשעות העבודה', unitOrMonthlyVolume: '6 קריאות/חודש' },
    { id: 'pi-3', description: 'קריאת שירות דחופה (מענה עד 4 שעות)', unitOrMonthlyVolume: '4 קריאות/חודש' },
    { id: 'pi-4', description: 'אחזקה מונעת והחלפת רכיבים מתכלים', unitOrMonthlyVolume: '50 יחידות/חודש' },
  ];
}

export function createDefaultWizardData(
  category: TenderCategory = 'SERVICES_MAINTENANCE',
  tenderNumber = '14/2026',
  defaultFeeNis = 300,
): TenderWizardData {
  const isWorks = category === 'INFRASTRUCTURE_WORKS';
  const isGoods = category === 'SUPPLY_EQUIPMENT';
  const isConsulting = category === 'CONSULTING';
  const isEvents = category === 'EDUCATION_WELFARE_EVENTS';
  const isAssets = category === 'ASSETS_LEASING';

  const titles: Record<TenderCategory, string> = {
    SERVICES_MAINTENANCE: 'שירותי תחזוקת מערכות מיזוג אוויר וגינון במבני ציבור ופארקים עירוניים',
    CONSULTING: 'מתן שירותי ייעוץ, פיקוח ובקרה בנושא צרכנות חשמל ומים במוסדות ציבור',
    INFRASTRUCTURE_WORKS: 'עבודות שיפוץ, הנגשה והקמת הצללות במוסדות חינוך עירוניים',
    EDUCATION_WELFARE_EVENTS: 'כתיבה, עריכה והפקת אירועי חינוך, תרבות וקהילה לתלמידי הרשות',
    SUPPLY_EQUIPMENT: 'אספקה והתקנה של ציוד מחשוב, ציוד קצה ומוצרי צריכה למוסדות חינוך',
    ASSETS_LEASING: 'השכרת נכסים ומבנים עירוניים לטובת הפעלת חוגים, ספורט ופעילות קהילתית',
  };

  const purposes: Record<TenderCategory, string> = {
    SERVICES_MAINTENANCE:
      'מתן שירותי אחזקה מונעת, תיקון שבר וקריאות שירות שוטפות במבני הציבור, הפארקים והמתקנים העירוניים בתחומי הרשות.',
    CONSULTING:
      'מתן שירותי ייעוץ מקצועי, סקרי חיסכון, בדיקת חשבונות וליווי הנדסי-כלכלי לאגפי הרשות ולמוסדות החינוך.',
    INFRASTRUCTURE_WORKS:
      'ביצוע עבודות בינוי, שיפוץ, התאמות נגישות והקמת מתקני הצללה במוסדות חינוך ובמבני ציבור בהתאם למפרט הטכני ולכתב הכמויות.',
    EDUCATION_WELFARE_EVENTS:
      'תכנון, כתיבת תוכן, הפקה, הנחיה ותפעול מלא של תוכניות ואירועי חינוך ורווחה עבור תלמידי ותושבי הרשות.',
    SUPPLY_EQUIPMENT:
      'אספקה, הובלה, התקנה ומתן אחריות לציוד קצה ומוצרים תקניים למוסדות החינוך ואגפי הרשות, לפי מפרט נטול מותגים.',
    ASSETS_LEASING:
      'השכרה והפעלה של נכסים ומבנים עירוניים מוגדרים לטובת פעילות קהילתית, ספורט וחוגים לתושבי הרשות בכפוף לדין.',
  };

  return {
    general: {
      procurementType: 'PUBLIC_TENDER',
      tenderNumber,
      title: titles[category],
      category,
      procedureType: isGoods ? 'ONE_STAGE' : 'TWO_STAGE',
      purposeDescription: purposes[category],
      isFramework: false,
      frameworkAllocationMethod: 'MINI_TENDER',
      winnerMode: 'SINGLE',
      winnerCount: 2,
      contractMonths: isWorks || isEvents ? 12 : 24,
      optionPeriodsCount: isWorks ? 1 : 2,
      optionPeriodMonths: 12,
      estimatedBudgetNis: isWorks ? 3500000 : isGoods ? 1200000 : isAssets ? 800000 : 2200000,
      documentPurchaseFeeNis: defaultFeeNis,
      allowJointVenture: false,
    },
    thresholds: {
      corporationsOnly: isWorks || isEvents,
      requirePublicBodiesLaw: true,
      requireIsraeliEntity: true,
      requireValidBookkeeping: true,
      requireDisabilityRepresentation: true,
      requireNoCollusion: true,
      requireNoConflict: true,
      requireNoConvictions: true,
      requireNotInsolvent: true,
      requireLicensedSoftware: true,
      requireNoNegativeExperience: true,
      customConditions: [
        {
          id: 'tc-exp-1',
          kind: 'EXPERIENCE',
          title: 'ניסיון מקצועי מוכח במגזר הציבורי או המוניציפלי',
          description: isWorks
            ? 'ניסיון בביצוע פרויקטים של בינוי או שיפוץ מוסדות חינוך ומבני ציבור עבור רשויות מקומיות או גופים ציבוריים.'
            : isConsulting
              ? 'ניסיון במתן שירותי ייעוץ ובקרה מקצועית לרשויות מקומיות או תאגידים ציבוריים.'
              : isGoods
                ? 'ניסיון באספקה והטמעה של ציוד תקני למוסדות חינוך או גופים ציבוריים בהיקף מצטבר העולה על 500,000 ש״ח.'
                : 'ניסיון במתן שירותי תפעול ואחזקה שוטפת עבור רשויות מקומיות או גופים ציבוריים.',
          experienceSinceYear: 2023,
          projectCount: 3,
          projectSector: isWorks
            ? 'בינוי ושיפוץ מוסדות חינוך ומבני ציבור'
            : isConsulting
              ? 'ייעוץ ובקרה ברשויות מקומיות'
              : isGoods
                ? 'אספקת ציוד למוסדות ציבור'
                : 'שירותי תחזוקה ותפעול ברשויות מקומיות',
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
          description:
            'מחזור כספי שנתי ממוצע בתחומי המכרז החל משנת 2023 לפי דוחות כספיים מבוקרים או אישור רואה חשבון.',
          minAnnualTurnoverNis: isWorks ? 3000000 : isGoods ? 1000000 : 1800000,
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
              measurementMethod:
                'הצעת המחיר הזולה ביותר תקבל 100 נקודות; יתר ההצעות ינוקדו ביחס הפוך להצעה הזולה ביותר.',
            },
          ]
        : [
            {
              id: 'cr-price',
              type: 'PRICE',
              title: 'הצעת המחיר',
              weight: 60,
              measurementMethod:
                'ההצעה הזולה ביותר מבין ההצעות שעברו את סף האיכות תקבל 100% מציון המחיר; יתר ההצעות ינוקדו לפי הנוסחה (מחיר זול / מחיר הצעה) × משקל.',
            },
            {
              id: 'cr-exp',
              type: 'QUALITY',
              title: 'היקף הניסיון הנוסף מעבר לתנאי הסף',
              weight: 20,
              measurementMethod:
                '5 נקודות לכל פרויקט רלוונטי נוסף שהושלם החל משנת 2023 בהיקף של 400,000 ש״ח ומעלה, עד לתקרה של 20 נקודות.',
            },
            {
              id: 'cr-team',
              type: 'QUALITY',
              title: 'כוח אדם מקצועי, זמני תגובה ומערך בקרת איכות',
              weight: 20,
              measurementMethod:
                'ניקוד מדורג לפי תקן צוות ייעודי (10 נק׳), התחייבות לזמן תגובה לתקלה דחופה מתחת ל-4 שעות (5 נק׳), ותוכנית בקרת איכות מדידה (5 נק׳).',
            },
          ],
    },
    pricing: {
      pricingModel: isWorks ? 'BILL_OF_QUANTITIES' : isConsulting ? 'HOURLY_RATE' : 'LUMP_SUM',
      vatIncluded: false,
      bidGuaranteeRequired: true,
      bidGuaranteeAmountNis: isWorks ? 120000 : isGoods ? 40000 : 75000,
      bidGuaranteeValidUntil: formatDateOffset(120),
      bidGuaranteeDigitalAllowed: true,
      pricingItems: defaultPricingItemsFor(category),
      pricingNotes:
        'המחירים כוללים את כלל ההוצאות הישירות והעקיפות, הובלה, ציוד, ביטוחים, כוח אדם ורווח קבלני.',
    },
    management: {
      publishDate: formatDateOffset(0),
      siteVisitMode: isGoods || isConsulting ? 'NONE' : 'OPTIONAL',
      siteVisitDate: formatDateOffset(10),
      siteVisitLocation: 'לובי בניין הרשות — יציאה מרוכזת לסיור בשטח',
      clarificationsDeadline: formatDateOffset(15),
      clarificationsResponseDeadline: formatDateOffset(22),
      submissionDeadline: formatDateOffset(30),
      submissionTime: '12:00',
      submissionChannel: 'PHYSICAL_BOX',
      allowSplitAward: false,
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
        ? '1. כתב כמויות מבוצע ומאושר ע״י מפקח\n2. אישורי בדיקות מעבדה מאושרת\n3. תוכניות עדות (As-Made) ותיק מתקן\n4. תעודת גמר ותקופת בדק בת 12 חודשים'
        : '1. תוכנית עבודה שנתית וחודשית מאושרת\n2. דוח ביצוע חודשי מפורט הכולל בקרת איכות\n3. מענה לקריאות חירום תוך 4 שעות עבודה\n4. תיעוד דיגיטלי של עמידה בלוחות זמנים',
      insuranceTier: isWorks
        ? 'CONSTRUCTION_WORKS'
        : isGoods
          ? 'LIGHT_SUPPLY'
          : 'STANDARD_SERVICES',
      includeConfidentiality: true,
      involvesPersonalData: isEvents,
      includePrivacyAndInfoSec: isEvents,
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

export function normalizeWizardData(raw: Partial<TenderWizardData> | undefined): TenderWizardData {
  const cat = normalizeCategory(raw?.general?.category as string | undefined);
  const base = createDefaultWizardData(cat, raw?.general?.tenderNumber || '14/2026');
  const rawGen = raw?.general as Partial<TenderWizardData['general']> | undefined;
  const rawThr = raw?.thresholds as Partial<TenderWizardData['thresholds']> | undefined;
  const rawPrc = raw?.pricing as Partial<TenderWizardData['pricing']> | undefined;
  const rawMgt = raw?.management as Partial<TenderWizardData['management']> | undefined;
  const rawCnt = raw?.contract as Partial<TenderWizardData['contract']> | undefined;
  const rawRev = raw?.review as Partial<TenderWizardData['review']> | undefined;

  return {
    general: {
      ...base.general,
      ...(rawGen ?? {}),
      category: cat,
      isFramework: rawGen?.isFramework ?? rawGen?.procedureType === 'FRAMEWORK',
      winnerMode:
        rawGen?.winnerMode ?? (rawMgt?.allowSplitAward ? 'DISCRETIONARY_SPLIT' : 'SINGLE'),
      winnerCount: rawGen?.winnerCount ?? 2,
    },
    thresholds: {
      ...base.thresholds,
      ...(rawThr ?? {}),
      customConditions: rawThr?.customConditions ?? base.thresholds.customConditions,
    },
    criteria: {
      ...base.criteria,
      ...(raw?.criteria ?? {}),
      items: raw?.criteria?.items ?? base.criteria.items,
    },
    pricing: {
      ...base.pricing,
      ...(rawPrc ?? {}),
      pricingItems:
        rawPrc?.pricingItems && rawPrc.pricingItems.length > 0
          ? rawPrc.pricingItems
          : base.pricing.pricingItems,
    },
    management: {
      ...base.management,
      ...(rawMgt ?? {}),
      clarificationsResponseDeadline:
        rawMgt?.clarificationsResponseDeadline || base.management.clarificationsResponseDeadline,
    },
    contract: {
      ...base.contract,
      ...(rawCnt ?? {}),
      declarations: {
        ...base.contract.declarations,
        ...(rawCnt?.declarations ?? {}),
      },
    },
    review: {
      ...base.review,
      ...(rawRev ?? {}),
    },
  };
}

export function createSeedTenders(): TenderRecord[] {
  const now = new Date().toISOString();
  const t1Data = createDefaultWizardData('SERVICES_MAINTENANCE', '14/2026', 300);
  const t2Data = createDefaultWizardData('INFRASTRUCTURE_WORKS', '18/2026', 300);
  const t3Data = createDefaultWizardData('SUPPLY_EQUIPMENT', '07/2026', 0);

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
