import type {
  CopilotSuggestionBundle,
  EvaluationCriterion,
  PricingLineItem,
  TenderCategory,
  ThresholdCondition,
} from '../types/tender';

/**
 * Suggestion-Only Copilot Helper.
 * Never writes or mutates legal boilerplate clauses directly.
 * Produces structured suggestions (thresholds, criteria, pricing table items, risk flags)
 * that the user explicitly reviews and approves before inserting into the wizard.
 *
 * Uses optional backend Gemini API (/api/copilot/suggest) when configured in Cloudflare Worker,
 * with a fast, reliable deterministic Hebrew spec analyzer fallback so it ALWAYS works.
 */
export function extractDeterministicSuggestions(rawSpec: string): CopilotSuggestionBundle {
  const text = rawSpec.trim();
  const currentYear = new Date().getFullYear();

  // Infer category (check specific procurement types before beneficiary mentions like מוסדות חינוך)
  let suggestedCategory: TenderCategory = 'SERVICES_MAINTENANCE';
  if (/השכרת|מכירת|מקלט|נכס|מגרש|זכויות/.test(text)) {
    suggestedCategory = 'ASSETS_LEASING';
  } else if (/בינוי|שיפוץ|קבלן|הנגשה|הצלל|תשתיות|כביש/.test(text)) {
    suggestedCategory = 'INFRASTRUCTURE_WORKS';
  } else if (/אספק|רכש|ציוד|מחשב|מסך|ריהוט|כוסות|סל מוצרים/.test(text)) {
    suggestedCategory = 'SUPPLY_EQUIPMENT';
  } else if (/ייעוץ|פיקוח|בקרה|ליווי ארגוני|חוות דעת|שמאות/.test(text)) {
    suggestedCategory = 'CONSULTING';
  } else if (/חינוך|רווחה|אירוע|חידון|תרבות|נוער|הסעות/.test(text)) {
    suggestedCategory = 'EDUCATION_WELFARE_EVENTS';
  }

  // Detect legal risks in pasted draft
  const detectedRisks: string[] = [];
  if (/השנים\s+האחרונות|שנים\s+אחרונות|בשנה\s+האחרונה|לאחרונה/.test(text)) {
    detectedRisks.push(
      `בטיוטה שהודבקה זוהה ניסוח זמן עמום ("שנים אחרונות") — ההצעה תוקנה אוטומטית לשנה מפורשת ("החל משנת ${currentYear - 3}", הלכת אלישרא).`,
    );
  }
  if (/כדוגמת פרויקט זה|פרויקט דומה|ניסיון דומה/.test(text)) {
    detectedRisks.push('זוהה ניסוח היקף עמום ("פרויקט דומה") — מומלץ להגדיר תחום מפורש ומדיד.');
  }
  if (/(cisco|microsoft|apple|dell|samsung|bosch|siemens|פיליפס|מיקרוסופט|סיסקו)/i.test(text) && !/שווה[\s-]?ערך/.test(text)) {
    detectedRisks.push('זוהה אזכור שם מותג/יצרן ללא "או שווה ערך" — יש להסיר או להוסיף "או שווה ערך טכני".');
  }
  if (/התרשמות כללית/.test(text)) {
    detectedRisks.push('זוהה ביטוי "התרשמות כללית" — יש להחליף בקריטריונים כמותיים מדידים.');
  }

  // Extract budget hint if mentioned
  const budgetMatch = text.match(/(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?\s*מיליון)/);
  let estimatedTurnover = 1_500_000;
  if (budgetMatch) {
    if (budgetMatch[0].includes('מיליון')) {
      const n = parseFloat(budgetMatch[0]);
      if (!Number.isNaN(n)) estimatedTurnover = Math.round(n * 1_000_000);
    } else {
      const n = Number(budgetMatch[0].replace(/,/g, ''));
      if (n >= 200_000) estimatedTurnover = Math.round(n * 1.2);
    }
  }

  const sectorLabel =
    suggestedCategory === 'INFRASTRUCTURE_WORKS'
      ? 'בינוי, שיפוץ והנגשת מבני ציבור'
      : suggestedCategory === 'CONSULTING'
        ? 'ייעוץ ופיקוח מקצועי ברשויות מקומיות'
        : suggestedCategory === 'EDUCATION_WELFARE_EVENTS'
          ? 'הפקה והפעלת תוכניות חינוך וקהילה ברשויות מקומיות'
          : suggestedCategory === 'SUPPLY_EQUIPMENT'
            ? 'אספקת ציוד ותחזוקה למוסדות ציבור'
            : suggestedCategory === 'ASSETS_LEASING'
              ? 'ניהול והפעלת נכסים ומתקנים קהילתיים'
              : 'שירותי תחזוקה ותפעול שוטף ברשויות מקומיות';

  const suggestedThresholds: ThresholdCondition[] = [
    {
      id: `ai-tc-exp-${Date.now().toString(36)}`,
      kind: 'EXPERIENCE',
      title: 'ניסיון מוכח בתחום ההתקשרות (החל משנה מפורשת)',
      description: `ניסיון בביצוע התקשרויות עבור רשויות מקומיות או גופים ציבוריים בתחום ${sectorLabel}.`,
      experienceSinceYear: currentYear - 3,
      projectCount: 3,
      projectSector: sectorLabel,
      sec2aChecks: { servesPurpose: true, notOverlyStrict: true, notTailored: true },
    },
    {
      id: `ai-tc-turn-${Date.now().toString(36)}`,
      kind: 'TURNOVER',
      title: 'מחזור כספי שנתי מינימלי',
      description: `מחזור כספי שנתי ממוצע החל משנת ${currentYear - 3} באישור רואה חשבון.`,
      minAnnualTurnoverNis: estimatedTurnover,
      sec2aChecks: { servesPurpose: true, notOverlyStrict: true, notTailored: true },
    },
  ];

  if (suggestedCategory === 'INFRASTRUCTURE_WORKS') {
    suggestedThresholds.push({
      id: `ai-tc-lic-${Date.now().toString(36)}`,
      kind: 'LICENSE',
      title: 'רישום בפנקס הקבלנים',
      description: 'רישום תקף ברשם הקבלנים בסיווג מתאים להיקף העבודות.',
      licenseOrClassification: 'ענף 100 בסיווג ג-2 ומעלה (לפי היקף האומדן)',
      sec2aChecks: { servesPurpose: true, notOverlyStrict: true, notTailored: true },
    });
  }

  const suggestedCriteria: EvaluationCriterion[] = [
    {
      id: 'ai-cr-price',
      type: 'PRICE',
      title: 'הצעת המחיר',
      weight: suggestedCategory === 'SUPPLY_EQUIPMENT' ? 80 : 60,
      measurementMethod: 'הצעה זולה ביותר מקבלת 100% מציון המחיר; יתר ההצעות מנוקדות ביחס הפוך.',
    },
    {
      id: 'ai-cr-exp',
      type: 'QUALITY',
      title: 'ניסיון נוסף מעבר לתנאי הסף ברשויות מקומיות',
      weight: suggestedCategory === 'SUPPLY_EQUIPMENT' ? 10 : 20,
      measurementMethod: `5 נקודות לכל לקוח ציבורי נוסף החל משנת ${currentYear - 3} עד למקסימום המשקל.`,
    },
    {
      id: 'ai-cr-sla',
      type: 'QUALITY',
      title: 'זמינות, כוח אדם ייעודי ומדדי איכות (SLA)',
      weight: suggestedCategory === 'SUPPLY_EQUIPMENT' ? 10 : 20,
      measurementMethod: 'ניקוד מדורג לפי תקן כוח אדם, זמני תגובה מובטחים ומערך בקרת איכות כמותי.',
    },
  ];

  // Parse bullet lines / sentences from user spec to propose pricing items
  const lines = text
    .split(/\n|[.;•-]+/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 10 && l.length <= 120);

  const suggestedPricingItems: PricingLineItem[] =
    lines.length >= 2
      ? lines.slice(0, 4).map((l, idx) => ({
          id: `ai-pi-${idx + 1}`,
          description: l,
          unitOrMonthlyVolume: idx === 0 ? 'חודשי / קומפלט' : 'לפי קריאה / יחידה',
        }))
      : [
          { id: 'ai-pi-1', description: 'ביצוע השירות/עבודה העיקרי לפי המפרט', unitOrMonthlyVolume: '12 חודשים' },
          { id: 'ai-pi-2', description: 'קריאות תגבור / שירות דחוף', unitOrMonthlyVolume: '10 קריאות מוערכות' },
          { id: 'ai-pi-3', description: 'דיווח, בקרת איכות ותחזוקה מונעת', unitOrMonthlyVolume: 'חודשי' },
        ];

  return {
    source: 'deterministic_extractor',
    summaryNote:
      'ההצעות הופקו מניתוח הטקסט שהודבק ואינן משנות את הסעיפים המשפטיים הקבועים — יש לאשר במפורש כל פריט שתרצו להוסיף לאשף.',
    suggestedCategory,
    suggestedPurpose: text.slice(0, 320),
    suggestedThresholds,
    suggestedCriteria,
    suggestedPricingItems,
    detectedRisks,
  };
}

export async function requestCopilotSuggestions(rawSpec: string): Promise<CopilotSuggestionBundle> {
  try {
    const res = await fetch('/api/copilot/suggest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ specText: rawSpec }),
    });
    if (res.ok) {
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        const json = (await res.json()) as { suggestions?: CopilotSuggestionBundle };
        if (json.suggestions) return json.suggestions;
      }
    }
  } catch {
    // Fallback cleanly to local deterministic extractor
  }
  return extractDeterministicSuggestions(rawSpec);
}
