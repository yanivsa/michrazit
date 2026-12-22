import type {
  LinterFinding,
  LinterReport,
  MunicipalityProfile,
  TenderWizardData,
} from '../types/tender';

const VAGUE_TIME_PATTERNS: Array<{ regex: RegExp; label: string }> = [
  { regex: /בשלוש\s+השנים\s+האחרונות/g, label: 'בשלוש השנים האחרונות' },
  { regex: /ב-\s*\d+\s+השנים\s+האחרונות/g, label: 'ב-X השנים האחרונות' },
  { regex: /השנים\s+האחרונות/g, label: 'השנים האחרונות' },
  { regex: /בשנה\s+האחרונה/g, label: 'בשנה האחרונה' },
  { regex: /בחודשים\s+האחרונים/g, label: 'בחודשים האחרונים' },
  { regex: /בתקופה\s+האחרונה/g, label: 'בתקופה האחרונה' },
  { regex: /לאחרונה/g, label: 'לאחרונה' },
];

const VAGUE_SCOPE_PATTERNS: Array<{ regex: RegExp; label: string }> = [
  { regex: /כדוגמת\s+פרויקט\s+זה/g, label: 'כדוגמת פרויקט זה' },
  { regex: /פרויקט(?:ים)?\s+דומ(?:ה|ים)/g, label: 'פרויקט דומה' },
  { regex: /ניסיון\s+דומה/g, label: 'ניסיון דומה' },
  { regex: /ניסיון\s+עשיר/g, label: 'ניסיון עשיר' },
  { regex: /לשביעות\s+רצון/g, label: 'לשביעות רצון' },
  { regex: /בהיקף\s+משמעותי/g, label: 'בהיקף משמעותי' },
];

const GENERAL_IMPRESSION_PATTERNS: RegExp[] = [
  /התרשמות\s+כללית/,
  /התרשמות\s+הוועדה/,
  /התרשמות\s+אישית/,
  /שיקול\s+דעת\s+כללי/,
  /התרשמות\s+סובייקטיבית/,
];

const BRAND_PATTERNS: Array<{ regex: RegExp; brand: string }> = [
  { regex: /\b(?:cisco|סיסקו)\b/i, brand: 'Cisco / סיסקו' },
  { regex: /\b(?:microsoft|מיקרוסופט)\b/i, brand: 'Microsoft / מיקרוסופט' },
  { regex: /\b(?:apple|אפל|ipad|iphone|macbook)\b/i, brand: 'Apple / אפל' },
  { regex: /\b(?:dell|דל)\b/i, brand: 'Dell / דל' },
  { regex: /\b(?:hp|hewlett[\s-]?packard)\b/i, brand: 'HP' },
  { regex: /\b(?:samsung|סמסונג)\b/i, brand: 'Samsung / סמסונג' },
  { regex: /\b(?:lenovo|לנובו)\b/i, brand: 'Lenovo / לנובו' },
  { regex: /\b(?:bosch|בוש)\b/i, brand: 'Bosch / בוש' },
  { regex: /\b(?:makita|מקיטה)\b/i, brand: 'Makita / מקיטה' },
  { regex: /\b(?:caterpillar|קטרפילר)\b/i, brand: 'Caterpillar / קטרפילר' },
  { regex: /\b(?:siemens|סימנס)\b/i, brand: 'Siemens / סימנס' },
  { regex: /\b(?:philips|פיליפס)\b/i, brand: 'Philips / פיליפס' },
  { regex: /\b(?:oracle|אורקל)\b/i, brand: 'Oracle / אורקל' },
  { regex: /\b(?:sap|סאפ)\b/i, brand: 'SAP' },
  { regex: /\b(?:toyota|טויוטה)\b/i, brand: 'Toyota / טויוטה' },
  { regex: /\b(?:xerox|זירוקס)\b/i, brand: 'Xerox / זירוקס' },
  { regex: /\b(?:canon|קנון)\b/i, brand: 'Canon / קנון' },
];

const EQUIVALENT_PHRASE = /או\s+שווה[\s-]?ערך|שווה\s+ערך\s+טכני/;

function collectTextFields(data: TenderWizardData): Array<{ step: number; fieldLabel: string; text: string }> {
  const fields: Array<{ step: number; fieldLabel: string; text: string }> = [
    { step: 1, fieldLabel: 'שם המכרז', text: data.general.title },
    { step: 1, fieldLabel: 'תיאור תכלית ההתקשרות', text: data.general.purposeDescription },
    { step: 4, fieldLabel: 'הערות הצעת המחיר', text: data.pricing.pricingNotes },
    { step: 6, fieldLabel: 'מפרט טכני / שירותים', text: data.contract.technicalSpecSummary },
    { step: 6, fieldLabel: 'תוצרים נדרשים', text: data.contract.deliverablesList },
  ];

  data.thresholds.customConditions.forEach((c, idx) => {
    fields.push({
      step: 2,
      fieldLabel: `תנאי סף #${idx + 1} (${c.title || 'ללא כותרת'})`,
      text: `${c.title} ${c.description} ${c.projectSector ?? ''} ${c.licenseOrClassification ?? ''}`,
    });
  });

  data.criteria.items.forEach((cr, idx) => {
    fields.push({
      step: 3,
      fieldLabel: `אמת מידה #${idx + 1} (${cr.title || 'ללא כותרת'})`,
      text: `${cr.title} ${cr.measurementMethod}`,
    });
  });

  return fields;
}

export function runLegalLinter(
  data: TenderWizardData,
  municipality: MunicipalityProfile,
): LinterReport {
  const findings: LinterFinding[] = [];
  const currentYear = new Date().getFullYear();

  // 0. Required basic fields
  if (!data.general.tenderNumber.trim()) {
    findings.push({
      id: 'missing-tender-number',
      ruleCode: 'GENERAL_NUMBER_REQUIRED',
      severity: 'ERROR',
      step: 1,
      fieldLabel: 'מספר מכרז',
      title: 'חסר מספר מכרז',
      detail: 'יש להזין מספר מכרז מזהה (לדוגמה: 14/2026) לפני הפקת החוברת.',
      suggestion: 'הזן מספר מכרז ושנה בשלב 1 (כללי).',
      legalBasis: 'תקנות העיריות (מכרזים) — זיהוי הליך מכרזי',
    });
  }

  if (data.general.title.trim().length < 8) {
    findings.push({
      id: 'missing-tender-title',
      ruleCode: 'GENERAL_TITLE_REQUIRED',
      severity: 'ERROR',
      step: 1,
      fieldLabel: 'שם המכרז',
      title: 'שם המכרז קצר מדי או חסר',
      detail: 'שם המכרז חייב לתאר בבהירות את נושא ההתקשרות.',
      suggestion: 'הזן כותרת מפורטת בת לפחות 8 תווים.',
      legalBasis: 'עקרון השקיפות והבהירות (פרופ׳ דקל)',
    });
  }

  if (!municipality.officialName.trim() || !municipality.tenderBoxLocation.trim()) {
    findings.push({
      id: 'incomplete-municipality-profile',
      ruleCode: 'MUNICIPALITY_PROFILE_INCOMPLETE',
      severity: 'ERROR',
      step: 1,
      fieldLabel: 'פרופיל הרשות',
      title: 'פרטי פרופיל הרשות חסרים',
      detail: 'יש להשלים שם רשות ומיקום תיבת מכרזים בהגדרות הרשות.',
      suggestion: 'עבור למסך "פרופיל רשות" והשלם את פרטי החובה.',
      legalBasis: 'דרישת פרסום מקום הגשת ההצעות',
    });
  }

  // 1. Elishra Rule: Clarity & Precision (vague time & vague scope) + Brand names + Raw placeholders
  const textFields = collectTextFields(data);
  for (const field of textFields) {
    if (!field.text) continue;

    if (field.text.includes('{{') || field.text.includes('}}')) {
      findings.push({
        id: `raw-placeholder-${field.step}-${field.fieldLabel}`,
        ruleCode: 'NO_UNRESOLVED_PLACEHOLDERS',
        severity: 'ERROR',
        step: field.step,
        fieldLabel: field.fieldLabel,
        title: 'נמצא סימון תבנית פתוח ({{...}})',
        detail: `בשדה "${field.fieldLabel}" מופיעים סוגריים מסולסלים כפולים שעלולים להישאר במסמך הסופי.`,
        suggestion: 'הסר את הסימונים {{ }} והזן ערך ממשי וברור.',
        legalBasis: 'בקרת תקינות מסמך סופי',
      });
    }

    for (const pat of VAGUE_TIME_PATTERNS) {
      pat.regex.lastIndex = 0;
      if (pat.regex.test(field.text)) {
        findings.push({
          id: `elishra-time-${field.step}-${field.fieldLabel}-${pat.label}`,
          ruleCode: 'ELISHRA_VAGUE_TIME',
          severity: 'WARNING',
          step: field.step,
          fieldLabel: field.fieldLabel,
          title: `ניסוח זמן עמום ("${pat.label}")`,
          detail: `נמצא ביטוי זמן יחסי בשדה "${field.fieldLabel}". ביטוי הניתן ליותר מפירוש סביר אחד יפורש לטובת המציע ולרעת עורך המכרז.`,
          suggestion: `החלף את "${pat.label}" בתאריך או שנה מדויקים (למשל: "החל משנת ${currentYear - 3}").`,
          legalBasis: 'ע"א אלישרא מערכות נ׳ רשות שדות התעופה — עקרון הבהירות והחדות',
        });
        break;
      }
    }

    for (const pat of VAGUE_SCOPE_PATTERNS) {
      pat.regex.lastIndex = 0;
      if (pat.regex.test(field.text)) {
        findings.push({
          id: `elishra-scope-${field.step}-${field.fieldLabel}-${pat.label}`,
          ruleCode: 'ELISHRA_VAGUE_SCOPE',
          severity: 'WARNING',
          step: field.step,
          fieldLabel: field.fieldLabel,
          title: `ניסוח היקף לא חד-משמעי ("${pat.label}")`,
          detail: `הביטוי "${pat.label}" בשדה "${field.fieldLabel}" נתון לפרשנות ועלול לייצר מחלוקת בבדיקת ההצעות.`,
          suggestion: 'הגדר תחום קונקרטי ומדיד (לדוגמה: "ניסיון בבניית מוסדות חינוך ומבני ציבור בשטח של 1,000 מ"ר ומעלה").',
          legalBasis: 'ע"א אלישרא — בהירות וחדות בכתיבת המכרז',
        });
        break;
      }
    }

    for (const bp of BRAND_PATTERNS) {
      if (bp.regex.test(field.text) && !EQUIVALENT_PHRASE.test(field.text)) {
        findings.push({
          id: `brand-${field.step}-${field.fieldLabel}-${bp.brand}`,
          ruleCode: 'NO_BRAND_NAMES',
          severity: 'WARNING',
          step: field.step,
          fieldLabel: field.fieldLabel,
          title: `אזכור מותג ספציפי (${bp.brand}) ללא "או שווה ערך"`,
          detail: `דרישת מותג בשדה "${field.fieldLabel}" הופכת את המציעים לקהל שבוי ופוגעת בעקרון השוויון והתחרות.`,
          suggestion: 'החלף בדרישת מפרט ביצועי גנרי, או הוסף מפורשות "או שווה ערך טכני" בתיאום היועמ"ש.',
          legalBasis: 'עקרון השוויון ואיסור דרישת מותגים בדיני מכרזים',
        });
      }
    }
  }

  // 2. Threshold Conditions Rules (Sec. 2A, binary, proportionality, duplicates)
  const seenThresholdTitles = new Set<string>();
  data.thresholds.customConditions.forEach((c, idx) => {
    const normalizedTitle = c.title.trim().toLowerCase();
    if (normalizedTitle && seenThresholdTitles.has(normalizedTitle)) {
      findings.push({
        id: `dup-threshold-${c.id}`,
        ruleCode: 'DUPLICATE_THRESHOLD_TITLES',
        severity: 'WARNING',
        step: 2,
        fieldLabel: `תנאי סף #${idx + 1}`,
        title: `כפילות בתנאי סף ("${c.title}")`,
        detail: 'זוהו שני תנאי סף בעלי כותרת זהה. חזרות במסמך המכרז עלולות ליצור סתירות פרשניות.',
        suggestion: 'אחד את התנאים או הסר את הכפילות.',
        legalBasis: 'עקרון הימנעות מחזרות בכתיבת מכרז',
      });
    }
    seenThresholdTitles.add(normalizedTitle);

    if (
      !c.sec2aChecks.servesPurpose ||
      !c.sec2aChecks.notOverlyStrict ||
      !c.sec2aChecks.notTailored
    ) {
      findings.push({
        id: `sec2a-${c.id}`,
        ruleCode: 'THRESHOLD_SEC2A_CHECKLIST',
        severity: 'WARNING',
        step: 2,
        fieldLabel: `תנאי סף #${idx + 1} (${c.title})`,
        title: 'טרם אושרו 3 מבחני החוקיות של תנאי הסף (סעיף 2א)',
        detail: 'יש לוודא כי תנאי הסף משרת את תכלית ההתקשרות, אינו מחמיר יתר על המידה, ואינו "תפור" למציע מסוים.',
        suggestion: 'סמן את שלוש תיבות בדיקת סעיף 2א בכרטיס תנאי הסף או עדן את הדרישה.',
        legalBasis: 'סעיף 2א לחוק חובת המכרזים ומבחני הסבירות והמידתיות',
      });
    }

    if (c.kind === 'EXPERIENCE') {
      if (!c.experienceSinceYear || c.experienceSinceYear < 2005 || c.experienceSinceYear > currentYear) {
        findings.push({
          id: `exp-year-${c.id}`,
          ruleCode: 'THRESHOLD_EXPERIENCE_YEAR',
          severity: 'ERROR',
          step: 2,
          fieldLabel: `תנאי סף #${idx + 1}`,
          title: 'חסרה שנת התחלה מפורשת לניסיון',
          detail: 'לצורך מניעת עמימות, חובה להגדיר שנת התחלה קלנדרית מפורשת (למשל 2023).',
          suggestion: `הזן שנה תקינה בין 2005 ל-${currentYear}.`,
          legalBasis: 'הלכת אלישרא — בהירות וחדות',
        });
      }
    }

    if (
      c.kind === 'TURNOVER' &&
      c.minAnnualTurnoverNis &&
      data.general.estimatedBudgetNis > 0 &&
      data.general.contractMonths > 0
    ) {
      const annualizedBudget =
        data.general.estimatedBudgetNis / Math.max(data.general.contractMonths / 12, 0.5);
      if (c.minAnnualTurnoverNis > annualizedBudget * 3) {
        findings.push({
          id: `turnover-high-${c.id}`,
          ruleCode: 'THRESHOLD_TURNOVER_PROPORTIONALITY',
          severity: 'WARNING',
          step: 2,
          fieldLabel: `תנאי סף #${idx + 1} (מחזור כספי)`,
          title: 'דרישת מחזור כספי גבוהה ביחס לאומדן השנתי',
          detail: `המחזור הנדרש (${c.minAnnualTurnoverNis.toLocaleString('he-IL')} ש"ח) גבוה מפי 3 מהאומדן השנתי המוערך (${Math.round(annualizedBudget).toLocaleString('he-IL')} ש"ח), דבר העלול להיחשב מחמיר יתר על המידה.`,
          suggestion: 'שקול להפחית את רף המחזור הכספי לכ-1.5 עד 2 מהאומדן השנתי כדי לא לפגוע בתחרות.',
          legalBasis: 'מבחן המידתיות — הימנעות מתנאי סף מחמיר יתר על המידה',
        });
      }
    }
  });

  if (data.thresholds.customConditions.length > 7) {
    findings.push({
      id: 'too-many-thresholds',
      ruleCode: 'THRESHOLD_EXCESSIVE_COUNT',
      severity: 'WARNING',
      step: 2,
      fieldLabel: 'תנאי סף',
      title: `ריבוי חריג של תנאי סף (${data.thresholds.customConditions.length})`,
      detail: 'ריבוי תנאי סף מצטברים עלול לצמצם את התחרות שלא לצורך ולגרום לפסילת הצעות טובות.',
      suggestion: 'בחן אם חלק מהדרישות מתאימות יותר כאמות מידה לאיכות (שלב 3) ולא כתנאי סף פוסל.',
      legalBasis: 'עקרון הימנעות מדרישות שאינן נחוצות',
    });
  }

  // 3. Evaluation Criteria Rules (Weights = 100%, measurable, no "התרשמות כללית")
  const totalWeight = data.criteria.items.reduce((sum, item) => sum + Number(item.weight || 0), 0);
  if (totalWeight !== 100) {
    findings.push({
      id: 'criteria-weights-sum',
      ruleCode: 'CRITERIA_WEIGHTS_SUM',
      severity: 'ERROR',
      step: 3,
      fieldLabel: 'טבלת אמות מידה',
      title: `סכום משקלות אמות המידה הוא ${totalWeight}% (חובה 100%)`,
      detail: 'אמות המידה להכרעה חייבות להסתכם בדיוק ל-100% כדי להבנות כחוק את שיקול דעת ועדת המכרזים.',
      suggestion: 'עדכן את המשקלות בשלב 3 כך שסכומם יהיה 100% בדיוק.',
      legalBasis: 'מבנה אמות המידה להכרעה והבניית שיקול הדעת',
    });
  }

  if (data.criteria.awardMethod === 'QUALITY_AND_PRICE') {
    const hasQuality = data.criteria.items.some((i) => i.type === 'QUALITY' && i.weight > 0);
    const hasPrice = data.criteria.items.some((i) => i.type === 'PRICE' && i.weight > 0);
    if (!hasQuality || !hasPrice) {
      findings.push({
        id: 'criteria-missing-pair',
        ruleCode: 'CRITERIA_QUALITY_PRICE_BOTH',
        severity: 'ERROR',
        step: 3,
        fieldLabel: 'מנגנון הכרעה (איכות + מחיר)',
        title: 'במכרז איכות+מחיר חובה לכלול גם אמת מידה למחיר וגם לאיכות',
        detail: 'נבחר מנגנון איכות ומחיר, אך חסר רכיב איכות או מחיר בעל משקל חיובי.',
        suggestion: 'הוסף אמת מידה חסרה או שנה את מנגנון ההכרעה ל"מחיר בלבד".',
        legalBasis: 'עקביות אמות המידה להכרעה',
      });
    }
  }

  data.criteria.items.forEach((cr, idx) => {
    const combined = `${cr.title} ${cr.measurementMethod}`;
    for (const pat of GENERAL_IMPRESSION_PATTERNS) {
      if (pat.test(combined)) {
        findings.push({
          id: `general-impression-${cr.id}`,
          ruleCode: 'CRITERIA_GENERAL_IMPRESSION',
          severity: 'WARNING',
          step: 3,
          fieldLabel: `אמת מידה #${idx + 1} (${cr.title})`,
          title: 'זוהה שימוש באמת מידה עמומה ("התרשמות כללית")',
          detail: 'הפסיקה רואה בעין ביקורתית "התרשמות כללית" כיוון שאינה מדידה ומקשה על ביקורת שיפוטית ועל שוויון בין מציעים.',
          suggestion: 'פרק את ההערכה לתת-קריטריונים מדידים עם משקלות פנימיים ברורים.',
          legalBasis: 'מבנה אמות המידה — דרישת המדידות והבניית שיקול הדעת',
        });
      }
    }

    if (cr.type === 'QUALITY' && cr.measurementMethod.trim().length < 15) {
      findings.push({
        id: `unmeasurable-criterion-${cr.id}`,
        ruleCode: 'CRITERIA_MEASURABILITY',
        severity: 'WARNING',
        step: 3,
        fieldLabel: `אמת מידה #${idx + 1} (${cr.title})`,
        title: 'אמת מידה לאיכות ללא פירוט שיטת ניקוד מדידה',
        detail: 'יש לפרט במפורש כיצד יינתן הניקוד באמת מידה זו (מדרגות ניקוד / נוסחה).',
        suggestion: 'הוסף תיאור סולם ניקוד כמותי ומדיד בשדה "אופן המדידה והניקוד".',
        legalBasis: 'דרישת המדידות של אמות המידה',
      });
    }
  });

  // 4. Bid Guarantee & Pricing Items Rules
  if (!data.pricing.pricingItems || data.pricing.pricingItems.length === 0) {
    findings.push({
      id: 'pricing-items-empty',
      ruleCode: 'PRICING_ITEMS_REQUIRED',
      severity: 'WARNING',
      step: 4,
      fieldLabel: 'טבלת רכיבי הצעת המחיר',
      title: 'לא הוגדרו רכיבים בטבלת הצעת המחיר',
      detail: 'טבלת רכיבי מחיר ברורה בטופס ההצעה מבטיחה השוואה אחידה ושוויונית בין המציעים.',
      suggestion: 'הוסף לפחות רכיב תמחור אחד בשלב 4 (הצעת המחיר).',
      legalBasis: 'פורמט אחיד לטופס ההצעה (מבנה המכרז)',
    });
  }

  if (data.general.winnerMode === 'FIXED_SPLIT' && (!data.general.winnerCount || data.general.winnerCount < 2)) {
    findings.push({
      id: 'winner-count-invalid',
      ruleCode: 'WINNER_COUNT_INVALID',
      severity: 'ERROR',
      step: 1,
      fieldLabel: 'מספר הזוכים במכרז',
      title: 'בפיצול זכייה חובה להגדיר לפחות 2 זוכים',
      detail: 'נבחרה אפשרות של פיצול הזכייה בין כמה זוכים, אך מספר הזוכים שהוגדר קטן מ-2.',
      suggestion: 'בחר 2, 3, 4 זוכים או מספר מותאם הגדול מ-1 בשלב 1.',
      legalBasis: 'בהירות כללי המשחק והחלוקה בין זוכים',
    });
  }

  if (data.pricing.bidGuaranteeRequired) {
    if (!data.pricing.bidGuaranteeAmountNis || data.pricing.bidGuaranteeAmountNis <= 0) {
      findings.push({
        id: 'bid-guarantee-zero',
        ruleCode: 'BID_GUARANTEE_AMOUNT_REQUIRED',
        severity: 'ERROR',
        step: 4,
        fieldLabel: 'סכום ערבות הצעה',
        title: 'נדרשת ערבות הצעה אך לא הוזן סכום',
        detail: 'כאשר דרישת ערבות הצעה פעילה, חובה לקבוע סכום נקוב ומדויק בש"ח.',
        suggestion: 'הזן סכום ערבות הצעה (לרוב 2%–5% מהאומדן) בשלב 4.',
        legalBasis: 'דיני ערבויות מכרז — ודאות סכום הערבות',
      });
    } else if (
      data.general.estimatedBudgetNis > 0 &&
      data.pricing.bidGuaranteeAmountNis > data.general.estimatedBudgetNis * 0.1
    ) {
      findings.push({
        id: 'bid-guarantee-high',
        ruleCode: 'BID_GUARANTEE_PROPORTIONALITY',
        severity: 'WARNING',
        step: 4,
        fieldLabel: 'סכום ערבות הצעה',
        title: 'סכום ערבות ההצעה עולה על 10% מהאומדן',
        detail: 'ערבות הצעה גבוהה מדי מהווה חסם כניסה ועלולה להרתיע מציעים קטנים ובינוניים.',
        suggestion: 'שקול להעמיד את ערבות ההצעה על 2%–5% מהאומדן.',
        legalBasis: 'עקרון התחרות והמידתיות',
      });
    }
  }

  // 5. Dates Chronology (Step 5 + Bid Guarantee Valid Until)
  const {
    publishDate,
    siteVisitMode,
    siteVisitDate,
    clarificationsDeadline,
    clarificationsResponseDeadline,
    submissionDeadline,
  } = data.management;
  if (publishDate && clarificationsDeadline && publishDate > clarificationsDeadline) {
    findings.push({
      id: 'dates-publish-clarifications',
      ruleCode: 'DATES_CHRONOLOGY',
      severity: 'ERROR',
      step: 5,
      fieldLabel: 'לוחות זמנים',
      title: 'מועד שאלות ההבהרה מוקדם ממועד הפרסום',
      detail: `תאריך הפרסום (${publishDate}) מאוחר מתאריך שאלות ההבהרה (${clarificationsDeadline}).`,
      suggestion: 'עדכן את לוחות הזמנים בסדר כרונולוגי תקין.',
      legalBasis: 'מניעת סתירות ותקלות בלוח זמני המכרז',
    });
  }

  if (
    clarificationsDeadline &&
    clarificationsResponseDeadline &&
    clarificationsResponseDeadline < clarificationsDeadline
  ) {
    findings.push({
      id: 'dates-clarifications-response',
      ruleCode: 'DATES_CHRONOLOGY',
      severity: 'ERROR',
      step: 5,
      fieldLabel: 'מועד מענה לשאלות הבהרה',
      title: 'מועד המענה לשאלות הבהרה מוקדם ממועד הגשת השאלות',
      detail: `מועד המענה (${clarificationsResponseDeadline}) אינו יכול לחול לפני מועד קבלת השאלות (${clarificationsDeadline}).`,
      suggestion: 'קבע מועד מענה המאוחר ממועד השאלות ומוקדם ממועד ההגשה.',
      legalBasis: 'כללי המשחק — הליך הבהרות תקין',
    });
  }

  if (
    clarificationsResponseDeadline &&
    submissionDeadline &&
    clarificationsResponseDeadline >= submissionDeadline
  ) {
    findings.push({
      id: 'dates-response-submission',
      ruleCode: 'DATES_CHRONOLOGY',
      severity: 'ERROR',
      step: 5,
      fieldLabel: 'מועד מענה לשאלות הבהרה',
      title: 'מועד המענה להבהרות אינו מוקדם ממועד ההגשה',
      detail: 'יש לאפשר למציעים זמן סביר להיערך ולהגיש הצעה לאחר פרסום פרוטוקול ההבהרות.',
      suggestion: 'הקדם את מועד המענה להבהרות לפחות 5 ימים לפני מועד ההגשה.',
      legalBasis: 'עקרון ההגינות והשוויון במכרז',
    });
  }

  if (clarificationsDeadline && submissionDeadline && clarificationsDeadline >= submissionDeadline) {
    findings.push({
      id: 'dates-clarifications-submission',
      ruleCode: 'DATES_CHRONOLOGY',
      severity: 'ERROR',
      step: 5,
      fieldLabel: 'לוחות זמנים',
      title: 'מועד שאלות ההבהרה אינו מוקדם ממועד ההגשה',
      detail: `מועד שאלות ההבהרה (${clarificationsDeadline}) חייב לחול מספר ימים לפני המועד האחרון להגשה (${submissionDeadline}) כדי לאפשר פרסום פרוטוקול הבהרות.`,
      suggestion: 'השאר מרווח של לפחות 7 ימים בין שאלות ההבהרה להגשת ההצעות.',
      legalBasis: 'כללי המשחק — הליך שאלות ההבהרה',
    });
  }

  if (siteVisitMode !== 'NONE' && siteVisitDate && submissionDeadline && siteVisitDate >= submissionDeadline) {
    findings.push({
      id: 'dates-sitevisit-submission',
      ruleCode: 'DATES_CHRONOLOGY',
      severity: 'ERROR',
      step: 5,
      fieldLabel: 'מועד סיור מציעים',
      title: 'מועד סיור המציעים אינו מוקדם ממועד הגשת ההצעות',
      detail: 'סיור מציעים חייב להתקיים לפני המועד האחרון להגשת ההצעות ורצוי לפני מועד שאלות ההבהרה.',
      suggestion: 'הקדם את תאריך סיור המציעים בשלב 5.',
      legalBasis: 'כללי המשחק במכרז',
    });
  }

  if (
    data.pricing.bidGuaranteeRequired &&
    data.pricing.bidGuaranteeValidUntil &&
    submissionDeadline &&
    data.pricing.bidGuaranteeValidUntil <= submissionDeadline
  ) {
    findings.push({
      id: 'dates-guarantee-validity',
      ruleCode: 'DATES_CHRONOLOGY',
      severity: 'ERROR',
      step: 4,
      fieldLabel: 'תוקף ערבות הצעה',
      title: 'תוקף ערבות ההצעה פג לפני או ביום הגשת ההצעות',
      detail: `ערבות ההצעה (${data.pricing.bidGuaranteeValidUntil}) חייבת להיות בתוקף ל-60–90 ימים לפחות לאחר המועד האחרון להגשה (${submissionDeadline}).`,
      suggestion: 'הארך את תאריך תוקף ערבות ההצעה בשלב 4.',
      legalBasis: 'תקינות ערבות הצעה בתקופת בדיקת ההצעות',
    });
  }

  // 6. Contract & Appendices Integrity
  if (data.contract.involvesPersonalData && !data.contract.includePrivacyAndInfoSec) {
    findings.push({
      id: 'privacy-appendix-missing',
      ruleCode: 'PRIVACY_APPENDIX_MISMATCH',
      severity: 'ERROR',
      step: 6,
      fieldLabel: 'נספח הגנת פרטיות ואבטחת מידע',
      title: 'ההתקשרות כוללת מידע אישי אך נספח פרטיות ואבטחת מידע כבוי',
      detail: 'סומן כי הספק ייחשף למידע אישי או מערכות מידע של הרשות, ולכן חובה לצרף נספח הגנת פרטיות ואבטחת מידע לחוזה.',
      suggestion: 'הפעל את המתג "צירוף נספח הגנת פרטיות ואבטחת מידע" בשלב 6.',
      legalBasis: 'חוק הגנת הפרטיות (כולל תיקון 13) ותקנות אבטחת מידע',
    });
  }

  if (data.contract.technicalSpecSummary.trim().length < 25) {
    findings.push({
      id: 'tech-spec-short',
      ruleCode: 'TECH_SPEC_MISSING',
      severity: 'ERROR',
      step: 6,
      fieldLabel: 'מפרט טכני / שירותים',
      title: 'חסר פירוט מספק במפרט הטכני / מפרט השירותים',
      detail: 'מפרט עמום או חסר בנספח 1 לחוזה הוא המקור הנפוץ ביותר למחלוקות במהלך ביצוע ההתקשרות.',
      suggestion: 'הזן תיאור ברור של השירותים/העבודות הנדרשים (לפחות 25 תווים) בשלב 6.',
      legalBasis: 'מבנה החוזה ונספחיו — מפרט שירותים/טכני',
    });
  }

  const errorCount = findings.filter((f) => f.severity === 'ERROR').length;
  const warningCount = findings.filter((f) => f.severity === 'WARNING').length;
  const infoCount = findings.filter((f) => f.severity === 'INFO').length;

  const score = Math.max(0, Math.min(100, 100 - errorCount * 22 - warningCount * 8));

  return {
    findings,
    errorCount,
    warningCount,
    infoCount,
    score,
    canExportFinal: errorCount === 0,
  };
}
