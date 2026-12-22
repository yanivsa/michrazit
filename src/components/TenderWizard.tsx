import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
  CheckCircle2,
  Download,
  Eye,
  FileArchive,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  GitCompare,
  Highlighter,
  History,
  Info,
  Plus,
  Scale,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  FRAMEWORK_ALLOCATION_LABELS,
  INDEXATION_LABELS,
  INSURANCE_TIER_LABELS,
  PRICING_MODEL_LABELS,
  PROCEDURE_LABELS,
  PROCUREMENT_TYPE_LABELS,
  type CopilotSuggestionBundle,
  type EvaluationCriterion,
  type FrameworkAllocationMethod,
  type MunicipalityProfile,
  type ProcurementType,
  type TenderCategory,
  type TenderRecord,
  type TenderStatus,
  type TenderVersionRecord,
  type TenderWizardData,
  type ThresholdCondition,
  type ThresholdConditionKind,
  type WinnerMode,
} from '../types/tender';
import { assembleTenderDocument } from '../engine/assembler';
import { requestCopilotSuggestions } from '../engine/copilot';
import {
  buildBidFormOnlyDocx,
  buildContractOnlyDocx,
  buildExecutiveSummaryDocx,
  buildLegalReviewDocx,
  buildTenderBodyOnlyDocx,
  buildTenderDocx,
  buildTenderSuiteZip,
  downloadDocxBytes,
  downloadZipBytes,
} from '../docx/generator';
import { fetchTenderVersions } from '../api/client';

interface TenderWizardProps {
  municipality: MunicipalityProfile;
  tender: TenderRecord;
  onSave: (
    tenderId: string,
    wizardData: TenderWizardData,
    currentStep: number,
    status?: TenderStatus,
    saveVersionNote?: string,
  ) => Promise<TenderRecord>;
  onBackToDashboard: () => void;
}

const STEPS = [
  { num: 1, title: 'כללי', subtitle: 'פרטי המכרז ותקופה' },
  { num: 2, title: 'תנאי הסף', subtitle: 'תנאים בינאריים וסעיף 2א' },
  { num: 3, title: 'אמות המידה', subtitle: 'משקלות ומדידות (100%)' },
  { num: 4, title: 'הצעת המחיר', subtitle: 'מבנה מחיר וערבות הצעה' },
  { num: 5, title: 'ניהול המכרז', subtitle: 'מועדים וכללי המשחק' },
  { num: 6, title: 'החוזה ונספחיו', subtitle: 'מפרט, ביטוחים ופרטיות' },
  { num: 7, title: 'סיום והורדה', subtitle: 'בקרה משפטית ו-Word' },
] as const;

const STEP_LEGAL_TIPS: Record<number, { heading: string; bullets: string[] }> = {
  1: {
    heading: 'טיפ משפטי — הקדמה ומבנה המכרז',
    bullets: [
      'לכל מכרז מצורף חוזה: חלק המכרז מסדיר את התחרות, והחוזה מסדיר את תנאי ההתקשרות.',
      'האומדן התקציבי מופיע בתמצית המנהלים הפנימית בלבד ולא נחשף בחוברת המכרז למציעים.',
      'בסגנון האחיד של מכרזית (תבנית ב״ש המנורמלת), ברירת המחדל היא ישות משפטית אחת ללא "מיזם משותף".',
    ],
  },
  2: {
    heading: 'טיפ משפטי — הלכת אלישרא וסעיף 2א',
    bullets: [
      'הלכת אלישרא: דרישה הניתנת ליותר מפירוש סביר אחד תפורש לטובת המציע ולרעת הרשות.',
      'במקום "ניסיון בשלוש השנים האחרונות" — הזינו שנת התחלה מדויקת (למשל "החל משנת 2023").',
      'כל תנאי סף הוא בינארי (עובר/נכשל) וחייב לעמוד ב-3 מבחנים: תכלית, מידתיות, ואי-תפירה.',
    ],
  },
  3: {
    heading: 'טיפ משפטי — אמות מידה להכרעה',
    bullets: [
      'אמות המידה מבטאות את סדר העדיפויות של הרשות ומבנות את שיקול דעת ועדת המכרזים.',
      'חובה שהמשקלות יסתכמו בדיוק ל-100%, ושכל אמת מידה תהיה מדידה וכמותית.',
      'הימנעו מ"התרשמות כללית" — המערכת תתריע אוטומטית על ניסוחים לא מדידים.',
    ],
  },
  4: {
    heading: 'טיפ משפטי — טופס ההצעה וערבות הצעה',
    bullets: [
      'טופס הצעה אחיד מבטיח בדיקה שוויונית ומונע טעויות טכניות של מציעים.',
      'נוסח ערבות הצעה הוא רגיש במיוחד בפסיקה — תוקף הערבות חייב לחול לפחות 60–90 יום אחרי ההגשה.',
      'סכום ערבות הצעה מקובל נע לרוב בין 2% ל-5% מהאומדן.',
    ],
  },
  5: {
    heading: 'טיפ משפטי — כללי המשחק ולוחות זמנים',
    bullets: [
      'הקפידו על סדר כרונולוגי תקין: פרסום ← סיור מציעים ← שאלות הבהרה ← הגשת הצעות.',
      'שמרו מרווח של לפחות 7 ימים בין שאלות הבהרה להגשה כדי להפיץ פרוטוקול הבהרות מסודר.',
      'חיוב חתימה וצירוף פרוטוקול ההבהרות מונע טענות של מציעים על אי-ידיעה.',
    ],
  },
  6: {
    heading: 'טיפ משפטי — החוזה, מפרט ואיסור מותגים',
    bullets: [
      'הימנעו מדרישת שמות מותגים במפרט — הדבר הופך מציעים לקהל שבוי ופוגע בשוויון (או הוסיפו "או שווה ערך").',
      'אם ההתקשרות כוללת גישה למידע אישי או מערכות מידע — חובה להדליק נספח הגנת פרטיות ואבטחת מידע.',
      'נספח הביטוחים כולל אוטומטית את הרשות כמבוטח נוסף וויתור על זכות תחלוף (סוברוגציה).',
    ],
  },
  7: {
    heading: 'שלב הגמר — בקרה משפטית והפקת קבצים',
    bullets: [
      'הורידו תחילה את "טיוטת העבודה עם סימון צהוב" ושלחו ליועמ״ש הרשות בצירוף דוח הבקרה.',
      'לאחר אישור היועמ״ש, הפיקו בלחיצה אחת את "העותק הנקי לפרסום" (ללא סימון צהוב).',
      'תמצית המנהלים מיועדת לוועדת המכרזים, המנכ״ל והגזבר בלבד וכוללת את האומדן.',
    ],
  },
};

export function TenderWizard({
  municipality,
  tender,
  onSave,
  onBackToDashboard,
}: TenderWizardProps) {
  const [step, setStep] = useState<number>(Math.min(Math.max(tender.currentStep || 1, 1), 7));
  const [data, setData] = useState<TenderWizardData>(tender.wizardData);
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'dirty'>('saved');
  const [previewTab, setPreviewTab] = useState<'summary' | 'document' | 'changes' | 'versions'>('summary');
  const [versions, setVersions] = useState<TenderVersionRecord[]>([]);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [exportHighlighted, setExportHighlighted] = useState<boolean>(true);
  const [milestoneBanner, setMilestoneBanner] = useState<number | null>(null);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [copilotInput, setCopilotInput] = useState('');
  const [copilotLoading, setCopilotLoading] = useState(false);
  const [copilotResult, setCopilotResult] = useState<CopilotSuggestionBundle | null>(null);
  const [appliedCopilot, setAppliedCopilot] = useState<Record<string, boolean>>({});
  const onSaveRef = useRef(onSave);
  onSaveRef.current = onSave;
  const lastSavedDataSigRef = useRef<string>(
    JSON.stringify({ id: tender.id, data: tender.wizardData }),
  );
  const lastSavedStepRef = useRef<number>(Math.min(Math.max(tender.currentStep || 1, 1), 7));

  useEffect(() => {
    const initialStep = Math.min(Math.max(tender.currentStep || 1, 1), 7);
    lastSavedDataSigRef.current = JSON.stringify({
      id: tender.id,
      data: tender.wizardData,
    });
    lastSavedStepRef.current = initialStep;
    setData(tender.wizardData);
    setStep(initialStep);
    setSaveState('saved');
  }, [tender.id]);

  // Assemble document and run deterministic Legal Linter live on every change
  const assembled = useMemo(
    () => assembleTenderDocument(municipality, data),
    [municipality, data],
  );
  const linter = assembled.linterReport;
  const effectiveHighlight = !linter.canExportFinal ? true : exportHighlighted;

  // Scroll smoothly to top when switching steps or milestone
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step, milestoneBanner]);

  // Debounced auto-save (shows dirty/saving indicator ONLY when data actually changed;
  // step-only navigation persists silently in the background)
  useEffect(() => {
    const currentDataSig = JSON.stringify({ id: tender.id, data });
    const dataChanged = currentDataSig !== lastSavedDataSigRef.current;
    const stepChanged = step !== lastSavedStepRef.current;

    if (!dataChanged && !stepChanged) {
      return;
    }

    if (dataChanged) {
      setSaveState('dirty');
    }

    const timer = setTimeout(() => {
      if (dataChanged) {
        setSaveState('saving');
      }
      void onSaveRef
        .current(tender.id, data, step)
        .then(() => {
          lastSavedDataSigRef.current = currentDataSig;
          lastSavedStepRef.current = step;
          if (dataChanged) {
            setSaveState('saved');
          }
        })
        .catch(() => {
          if (dataChanged) {
            setSaveState('dirty');
          }
        });
    }, dataChanged ? 650 : 300);

    return () => clearTimeout(timer);
  }, [data, step, tender.id]);

  // Load versions when opening Step 7 or versions tab
  useEffect(() => {
    if (step === 7) {
      void fetchTenderVersions(tender.id).then(setVersions);
    }
  }, [step, tender.id]);

  const progressPct = Math.round((step / 7) * 100);
  const currentStepFindings = linter.findings.filter((f) => f.step === step);
  const totalCriteriaWeight = data.criteria.items.reduce(
    (sum, item) => sum + Number(item.weight || 0),
    0,
  );

  function findingsCountForStep(s: number) {
    const items = linter.findings.filter((f) => f.step === s);
    return {
      errors: items.filter((f) => f.severity === 'ERROR').length,
      warnings: items.filter((f) => f.severity === 'WARNING').length,
    };
  }

  function addThresholdCondition(kind: ThresholdConditionKind) {
    const id = `tc-${Date.now().toString(36)}`;
    const defaults: Record<ThresholdConditionKind, Partial<ThresholdCondition>> = {
      EXPERIENCE: {
        title: 'ניסיון בביצוע פרויקטים במגזר הציבורי',
        description: 'ניסיון מוכח בביצוע עבודות או שירותים תואמים עבור רשויות מקומיות.',
        experienceSinceYear: 2023,
        projectCount: 2,
        projectSector: 'מוסדות חינוך ומבני ציבור',
      },
      TURNOVER: {
        title: 'מחזור כספי שנתי מינימלי',
        description: 'מחזור כספי שנתי ממוצע בתחומי המכרז החל משנת 2023 לפי אישור רואה חשבון.',
        minAnnualTurnoverNis: 1500000,
      },
      LICENSE: {
        title: 'רישיון / סיווג קבלני נדרש',
        description: 'המציע מחזיק ברישיון או סיווג בתוקף במועד ההגשה.',
        licenseOrClassification: 'רישיון קבלן רשום ענף 100 סיווג ג-2 ומעלה',
      },
      STAFF: {
        title: 'צוות מקצועי ובעלי תפקידים',
        description: 'העמדת מנהל פרויקט בעל ניסיון מוכח החל משנת 2021 ותעודת הסמכה מתאימה.',
      },
      CUSTOM: {
        title: 'תנאי סף מקצועי נוסף',
        description: 'יש לנסח תנאי ברור, חד-משמעי ובינארי (עובר/נכשל).',
      },
    };

    const next: ThresholdCondition = {
      id,
      kind,
      title: defaults[kind].title ?? 'תנאי סף חדש',
      description: defaults[kind].description ?? '',
      experienceSinceYear: defaults[kind].experienceSinceYear,
      projectCount: defaults[kind].projectCount,
      projectSector: defaults[kind].projectSector,
      minAnnualTurnoverNis: defaults[kind].minAnnualTurnoverNis,
      licenseOrClassification: defaults[kind].licenseOrClassification,
      sec2aChecks: {
        servesPurpose: false,
        notOverlyStrict: false,
        notTailored: false,
      },
    };

    setData((prev) => ({
      ...prev,
      thresholds: {
        ...prev.thresholds,
        customConditions: [...prev.thresholds.customConditions, next],
      },
    }));
  }

  function updateThresholdCondition(id: string, patch: Partial<ThresholdCondition>) {
    setData((prev) => ({
      ...prev,
      thresholds: {
        ...prev.thresholds,
        customConditions: prev.thresholds.customConditions.map((c) =>
          c.id === id ? { ...c, ...patch } : c,
        ),
      },
    }));
  }

  function removeThresholdCondition(id: string) {
    setData((prev) => ({
      ...prev,
      thresholds: {
        ...prev.thresholds,
        customConditions: prev.thresholds.customConditions.filter((c) => c.id !== id),
      },
    }));
  }

  function handleAwardMethodChange(method: 'LOWEST_PRICE' | 'QUALITY_AND_PRICE') {
    setData((prev) => {
      if (method === 'LOWEST_PRICE') {
        return {
          ...prev,
          criteria: {
            ...prev.criteria,
            awardMethod: method,
            items: [
              {
                id: 'cr-price',
                type: 'PRICE',
                title: 'הצעת המחיר',
                weight: 100,
                measurementMethod:
                  'הצעת המחיר הזולה ביותר תקבל 100 נקודות; יתר ההצעות ינוקדו ביחס הפוך.',
              },
            ],
          },
        };
      }
      const hasQuality = prev.criteria.items.some((i) => i.type === 'QUALITY');
      return {
        ...prev,
        criteria: {
          ...prev.criteria,
          awardMethod: method,
          items: hasQuality
            ? prev.criteria.items
            : [
                {
                  id: 'cr-price',
                  type: 'PRICE',
                  title: 'הצעת המחיר',
                  weight: 60,
                  measurementMethod: 'ניקוד יחסי לפי הנוסחה (מחיר זול / מחיר הצעה) × משקל.',
                },
                {
                  id: 'cr-qual-1',
                  type: 'QUALITY',
                  title: 'ניסיון נוסף מעבר לתנאי הסף',
                  weight: 20,
                  measurementMethod:
                    '5 נקודות לכל פרויקט רלוונטי שהושלם החל משנת 2023, עד 20 נקודות.',
                },
                {
                  id: 'cr-qual-2',
                  type: 'QUALITY',
                  title: 'כוח אדם מקצועי ומערך בקרת איכות',
                  weight: 20,
                  measurementMethod:
                    'ניקוד מדורג לפי תקן צוות (10 נק׳), זמני תגובה (5 נק׳) ותוכנית עבודה (5 נק׳).',
                },
              ],
        },
      };
    });
  }

  function addQualityCriterion() {
    const newItem: EvaluationCriterion = {
      id: `cr-${Date.now().toString(36)}`,
      type: 'QUALITY',
      title: 'אמת מידה מקצועית נוספת',
      weight: Math.max(0, 100 - totalCriteriaWeight),
      measurementMethod: 'יש להגדיר סולם ניקוד כמותי ומדיד (למשל מדרגות של 0 / 5 / 10 נקודות).',
    };
    setData((prev) => ({
      ...prev,
      criteria: {
        ...prev.criteria,
        items: [...prev.criteria.items, newItem],
      },
    }));
  }

  function updateCriterion(id: string, patch: Partial<EvaluationCriterion>) {
    setData((prev) => ({
      ...prev,
      criteria: {
        ...prev.criteria,
        items: prev.criteria.items.map((c) => (c.id === id ? { ...c, ...patch } : c)),
      },
    }));
  }

  function removeCriterion(id: string) {
    setData((prev) => ({
      ...prev,
      criteria: {
        ...prev.criteria,
        items: prev.criteria.items.filter((c) => c.id !== id),
      },
    }));
  }

  async function handleDownload(
    kind: 'zip' | 'draft' | 'clean' | 'tender_only' | 'contract_only' | 'bid_form' | 'summary' | 'legal',
  ) {
    setDownloading(kind);
    try {
      const safeNum = (data.general.tenderNumber || 'tender').replace(/[^\w\u0590-\u05ff-]+/g, '_');
      const safeTitle = (data.general.title || 'מכרז').replace(/[^\w\u0590-\u05ff-]+/g, '_').slice(0, 28);
      if (kind === 'zip') {
        const bytes = await buildTenderSuiteZip(assembled, { highlightChanges: effectiveHighlight });
        downloadZipBytes(
          bytes,
          `חבילת_מכרז_${safeNum}_${effectiveHighlight ? 'טיוטה_צהובה' : 'נקי_לפרסום'}.zip`,
        );
      } else if (kind === 'draft') {
        const bytes = await buildTenderDocx(assembled, { highlightChanges: true });
        downloadDocxBytes(bytes, `מכרז-${safeNum}-חוברת-מלאה-מסומנת.docx`);
      } else if (kind === 'clean') {
        const bytes = await buildTenderDocx(assembled, { highlightChanges: false });
        downloadDocxBytes(bytes, `מכרז-${safeNum}-חוברת-מלאה-נקייה.docx`);
      } else if (kind === 'tender_only') {
        const bytes = await buildTenderBodyOnlyDocx(assembled, { highlightChanges: effectiveHighlight });
        downloadDocxBytes(bytes, `מכרז_${safeNum}_${safeTitle}.docx`);
      } else if (kind === 'contract_only') {
        const bytes = await buildContractOnlyDocx(assembled, { highlightChanges: effectiveHighlight });
        downloadDocxBytes(bytes, `חוזה_${safeNum}.docx`);
      } else if (kind === 'bid_form') {
        const bytes = await buildBidFormOnlyDocx(assembled, { highlightChanges: effectiveHighlight });
        downloadDocxBytes(bytes, `טופס_ההצעה_${safeNum}.docx`);
      } else if (kind === 'summary') {
        const bytes = await buildExecutiveSummaryDocx(assembled);
        downloadDocxBytes(bytes, `תמצית_מנהלים_${safeNum}.docx`);
      } else {
        const bytes = await buildLegalReviewDocx(assembled);
        downloadDocxBytes(bytes, `דוח_שינויים_מהתבנית_${safeNum}.docx`);
      }
    } finally {
      setDownloading(null);
    }
  }

  async function handleRunCopilot() {
    if (copilotInput.trim().length < 15) return;
    setCopilotLoading(true);
    setAppliedCopilot({});
    try {
      const bundle = await requestCopilotSuggestions(copilotInput);
      setCopilotResult(bundle);
    } finally {
      setCopilotLoading(false);
    }
  }

  function handleNextStep() {
    if (step === 1 && milestoneBanner !== 2) {
      setMilestoneBanner(2);
      return;
    }
    setMilestoneBanner(null);
    setStep((s) => Math.min(7, s + 1));
  }

  async function handleSaveSnapshot() {
    const note = `גרסת עבודה (שלב ${step}, ציון מוכנות ${linter.score}/100)`;
    setSaveState('saving');
    await onSave(tender.id, data, step, undefined, note);
    setSaveState('saved');
    const updatedVers = await fetchTenderVersions(tender.id);
    setVersions(updatedVers);
  }

  async function handleUpdateStatus(status: TenderStatus) {
    setSaveState('saving');
    await onSave(tender.id, data, step, status, `שינוי סטטוס ל-${status}`);
    setSaveState('saved');
  }

  const tip = STEP_LEGAL_TIPS[step];

  return (
    <div className="space-y-4">
      {/* Top Wizard Subheader + Progress Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToDashboard}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              לוח מכרזים
            </button>
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-blue-50 px-2 py-0.5 text-xs font-extrabold text-blue-800">
                  מכרז {data.general.tenderNumber || 'חדש'}
                </span>
                <span className="text-xs font-medium text-slate-500">
                  {municipality.officialName}
                </span>
              </div>
              <h1 className="mt-0.5 text-base font-black text-slate-900 sm:text-lg">
                {data.general.title || 'מכרז חדש ללא כותרת'}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-semibold text-slate-500">
              {saveState === 'saving'
                ? 'שומר...'
                : saveState === 'dirty'
                  ? 'שינויים ממתינים לשמירה...'
                  : 'נשמר אוטומטית ✓'}
            </span>
            <button
              type="button"
              onClick={() => void handleSaveSnapshot()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              שמור גרסה
            </button>
            <div
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${
                linter.errorCount > 0
                  ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                  : linter.warningCount > 0
                    ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                    : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              מוכנות משפטית: {linter.score}/100
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-gradient-to-l from-sky-500 to-blue-700 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <span className="text-xs font-extrabold text-blue-800">
            שלב {step} מתוך 7 ({progressPct}%)
          </span>
        </div>
      </div>

      {/* Main 3-Column RTL Grid: Right Step Rail + Center Form + Left Legal Advisor Panel */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* RIGHT RAIL: 7 Steps Navigation (RTL first column) */}
        <aside className="lg:col-span-3">
          <div className="sticky top-20 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
            <div className="mb-2 px-2 text-xs font-extrabold text-slate-500">
              שלבי בניית המכרז
            </div>
            <nav className="space-y-1">
              {STEPS.map((s) => {
                const isActive = s.num === step;
                const isPast = s.num < step;
                const counts = findingsCountForStep(s.num);
                return (
                  <button
                    key={s.num}
                    type="button"
                    onClick={() => {
                      setMilestoneBanner(null);
                      setStep(s.num);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-right transition cursor-pointer ${
                      isActive
                        ? 'bg-blue-50 text-blue-900 ring-1 ring-blue-200'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                          isActive
                            ? 'bg-blue-700 text-white'
                            : isPast && counts.errors === 0
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {isPast && counts.errors === 0 ? (
                          <CheckCircle2 className="h-4 w-4" />
                        ) : (
                          s.num
                        )}
                      </span>
                      <div>
                        <div className="text-sm font-bold leading-tight">{s.title}</div>
                        <div className="text-[11px] text-slate-500">{s.subtitle}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      {counts.errors > 0 && (
                        <span
                          title={`${counts.errors} שגיאות חוסמות`}
                          className="rounded-full bg-rose-100 px-1.5 py-0.5 text-[10px] font-black text-rose-700"
                        >
                          {counts.errors}
                        </span>
                      )}
                      {counts.warnings > 0 && (
                        <span
                          title={`${counts.warnings} אזהרות`}
                          className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-black text-amber-800"
                        >
                          {counts.warnings}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* CENTER CONTENT: Step Form */}
        <section className="space-y-5 lg:col-span-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
            {/* MILESTONE TRANSITION SCREEN */}
            {milestoneBanner === 2 && (
              <div className="mb-6 space-y-4 rounded-2xl border border-blue-200 bg-gradient-to-l from-blue-50 to-sky-50 p-6 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                  <CheckCircle2 className="h-7 w-7" />
                </div>
                <h3 className="text-xl font-black text-slate-900">
                  עברתם את השלב הראשון בשאלון, ברכות!
                </h3>
                <p className="mx-auto max-w-md text-sm text-slate-700">
                  הגדרות ההליך, כנס המציעים, מתכונת המסגרת ומספר הזוכים נקלטו בהצלחה. עתה נציג
                  בפניכם שאלות נוספות לגיבוש פרק <strong>תנאי הסף</strong> להתמודדות במכרז.
                </p>
                <div className="flex items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setMilestoneBanner(null)}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    חזור לשלב 1
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMilestoneBanner(null);
                      setStep(2);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-extrabold text-white shadow-sm hover:bg-blue-800 cursor-pointer"
                  >
                    מוכנים להמשיך לשלב 2 (תנאי הסף)
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 1: GENERAL */}
            {step === 1 && milestoneBanner === null && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-black text-slate-900">שלב 1: פרטים כלליים והגדרת ההליך</h2>
                    <p className="mt-1 text-sm text-slate-600">
                      הגדירו את סוג ההליך, הקטגוריה, כנס המציעים, מכרז מסגרת ומספר הזוכים.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCopilotOpen((o) => !o)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-extrabold text-indigo-800 hover:bg-indigo-100 cursor-pointer"
                  >
                    <Sparkles className="h-4 w-4" />
                    {copilotOpen ? 'סגור עוזר הצעות AI' : 'עוזר AI (הצעות ממפרט קיים)'}
                  </button>
                </div>

                {copilotOpen && (
                  <div className="space-y-3 rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4">
                    <div className="text-xs font-black text-indigo-950">
                      עוזר הצעות חכם (באישור המשתמש בלבד — נוסח הסעיפים המשפטיים נשאר דטרמיניסטי)
                    </div>
                    <textarea
                      rows={3}
                      placeholder="הדביקו כאן תיאור קצר או טיוטת מפרט קיימת (למשל: שירותי תחזוקת מזגנים במוסדות חינוך בעיר, תקציב משוער 2 מיליון ש״ח)..."
                      value={copilotInput}
                      onChange={(e) => setCopilotInput(e.target.value)}
                      className="w-full rounded-xl border border-indigo-200 bg-white p-3 text-xs outline-none focus:border-indigo-500"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={copilotLoading || copilotInput.trim().length < 15}
                        onClick={() => void handleRunCopilot()}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-700 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-800 disabled:opacity-50 cursor-pointer"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        {copilotLoading ? 'מנתח טיוטה...' : 'נתח והצע תנאי סף, אמות מידה וטבלת מחיר'}
                      </button>
                      <span className="text-[11px] text-indigo-800">שום דבר לא ישתנה ללא אישור שלך</span>
                    </div>

                    {copilotResult && (
                      <div className="space-y-3 rounded-xl border border-indigo-200 bg-white p-3.5 text-xs">
                        <div className="font-bold text-indigo-900">{copilotResult.summaryNote}</div>
                        {copilotResult.detectedRisks.length > 0 && (
                          <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-amber-900">
                            <div className="font-extrabold">סיכונים שזוהו בטיוטה שהודבקה:</div>
                            <ul className="mt-1 space-y-1">
                              {copilotResult.detectedRisks.map((r, i) => (
                                <li key={i}>• {r}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                        <div className="flex flex-wrap gap-2">
                          {copilotResult.suggestedCategory && (
                            <button
                              type="button"
                              onClick={() => {
                                setData((prev) => ({
                                  ...prev,
                                  general: {
                                    ...prev.general,
                                    category: copilotResult.suggestedCategory!,
                                    purposeDescription:
                                      copilotResult.suggestedPurpose || prev.general.purposeDescription,
                                  },
                                }));
                                setAppliedCopilot((p) => ({ ...p, category: true }));
                              }}
                              className={`rounded-lg px-3 py-1.5 font-bold ring-1 cursor-pointer ${
                                appliedCopilot.category
                                  ? 'bg-emerald-600 text-white ring-emerald-600'
                                  : 'bg-emerald-50 text-emerald-800 ring-emerald-200 hover:bg-emerald-100'
                              }`}
                            >
                              {appliedCopilot.category
                                ? 'הוחל בהצלחה ✓'
                                : `✓ אשר קטגוריה (${CATEGORY_LABELS[copilotResult.suggestedCategory]})`}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setData((prev) => ({
                                ...prev,
                                thresholds: {
                                  ...prev.thresholds,
                                  customConditions: copilotResult.suggestedThresholds,
                                },
                              }));
                              setAppliedCopilot((p) => ({ ...p, thresholds: true }));
                            }}
                            className={`rounded-lg px-3 py-1.5 font-bold ring-1 cursor-pointer ${
                              appliedCopilot.thresholds
                                ? 'bg-emerald-600 text-white ring-emerald-600'
                                : 'bg-emerald-50 text-emerald-800 ring-emerald-200 hover:bg-emerald-100'
                            }`}
                          >
                            {appliedCopilot.thresholds
                              ? 'תנאי הסף הוחלו ✓'
                              : `✓ אשר ${copilotResult.suggestedThresholds.length} תנאי סף מוצעים`}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setData((prev) => ({
                                ...prev,
                                criteria: {
                                  ...prev.criteria,
                                  awardMethod: 'QUALITY_AND_PRICE',
                                  items: copilotResult.suggestedCriteria,
                                },
                              }));
                              setAppliedCopilot((p) => ({ ...p, criteria: true }));
                            }}
                            className={`rounded-lg px-3 py-1.5 font-bold ring-1 cursor-pointer ${
                              appliedCopilot.criteria
                                ? 'bg-emerald-600 text-white ring-emerald-600'
                                : 'bg-emerald-50 text-emerald-800 ring-emerald-200 hover:bg-emerald-100'
                            }`}
                          >
                            {appliedCopilot.criteria ? 'אמות המידה הוחלו ✓' : '✓ אשר אמות מידה (100%)'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setData((prev) => ({
                                ...prev,
                                pricing: {
                                  ...prev.pricing,
                                  pricingItems: copilotResult.suggestedPricingItems,
                                },
                              }));
                              setAppliedCopilot((p) => ({ ...p, pricing: true }));
                            }}
                            className={`rounded-lg px-3 py-1.5 font-bold ring-1 cursor-pointer ${
                              appliedCopilot.pricing
                                ? 'bg-emerald-600 text-white ring-emerald-600'
                                : 'bg-emerald-50 text-emerald-800 ring-emerald-200 hover:bg-emerald-100'
                            }`}
                          >
                            {appliedCopilot.pricing
                              ? 'רכיבי המחיר הוחלו ✓'
                              : `✓ אשר ${copilotResult.suggestedPricingItems.length} רכיבי הצעת מחיר`}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">סוג ההליך *</label>
                    <select
                      value={data.general.procurementType}
                      onChange={(e) =>
                        setData({
                          ...data,
                          general: {
                            ...data.general,
                            procurementType: e.target.value as ProcurementType,
                          },
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                    >
                      {(Object.keys(PROCUREMENT_TYPE_LABELS) as ProcurementType[]).map((k) => (
                        <option key={k} value={k}>
                          {PROCUREMENT_TYPE_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">קטגוריית מכרז (סיווג ב״ש)</label>
                    <select
                      value={data.general.category}
                      onChange={(e) =>
                        setData({
                          ...data,
                          general: {
                            ...data.general,
                            category: e.target.value as TenderCategory,
                          },
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                    >
                      {(Object.keys(CATEGORY_LABELS) as TenderCategory[]).map((k) => (
                        <option key={k} value={k}>
                          {CATEGORY_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">מספר מכרז *</label>
                    <input
                      type="text"
                      value={data.general.tenderNumber}
                      onChange={(e) =>
                        setData({
                          ...data,
                          general: { ...data.general, tenderNumber: e.target.value },
                        })
                      }
                      placeholder="14/2026"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">מתכונת תחרות</label>
                    <select
                      value={data.general.procedureType}
                      onChange={(e) =>
                        setData({
                          ...data,
                          general: {
                            ...data.general,
                            procedureType: e.target.value as TenderWizardData['general']['procedureType'],
                          },
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                    >
                      {(Object.keys(PROCEDURE_LABELS) as Array<keyof typeof PROCEDURE_LABELS>).map((k) => (
                        <option key={k} value={k}>
                          {PROCEDURE_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-bold text-slate-700">שם המכרז המלא *</label>
                    <input
                      type="text"
                      value={data.general.title}
                      onChange={(e) =>
                        setData({
                          ...data,
                          general: { ...data.general, title: e.target.value },
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                    />
                  </div>

                  {/* Video Screen 1: סיור קבלנים / כנס מציעים + דגש משפטי */}
                  <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:col-span-2">
                    <div className="text-sm font-extrabold text-slate-900">
                      סיור קבלנים / כנס מציעים — האם אתם מעוניינים לערוך סיור מציעים? *
                    </div>
                    <div className="rounded-lg border border-blue-100 bg-blue-50/70 p-2.5 text-[11px] leading-relaxed text-blue-950">
                      <strong>דגש משפטי ומקצועי:</strong> ככל הניתן מומלץ להימנע מכנס מציעים, שכן
                      מפגש משותף מקל על העברת מידע וחשש לתיאום מחירים. הצדיקו כנס מציעים רק כשחיוני
                      להראות בשטח פרטים שקשה לתאר בכתב (למשל קרבה לבית ספר או לתשתית רגישה).
                    </div>
                    <div className="space-y-1.5 text-xs">
                      {[
                        { v: 'NONE' as const, label: 'לא ייערך כנס מציעים' },
                        { v: 'OPTIONAL' as const, label: 'ייערך כנס מציעים, אך הנוכחות בו לא תהיה חובה' },
                        {
                          v: 'MANDATORY' as const,
                          label: 'ייערך כנס מציעים, שהנוכחות בו תהיה חובה (תהווה תנאי סף להתמודדות במכרז)',
                        },
                      ].map((opt) => (
                        <label key={opt.v} className="flex items-center gap-2 font-medium text-slate-800 cursor-pointer">
                          <input
                            type="radio"
                            name="step1-site-visit"
                            checked={data.management.siteVisitMode === opt.v}
                            onChange={() =>
                              setData({
                                ...data,
                                management: { ...data.management, siteVisitMode: opt.v },
                              })
                            }
                            className="h-4 w-4 accent-blue-700"
                          />
                          <span>{opt.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Video Screen 2: מכרז מסגרת */}
                  <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:col-span-2">
                    <div className="text-sm font-extrabold text-slate-900">האם מדובר במכרז מסגרת? *</div>
                    <div className="rounded-lg border border-blue-100 bg-blue-50/70 p-2.5 text-[11px] leading-relaxed text-blue-950">
                      <strong>דגש משפטי ומקצועי:</strong> מכרז מסגרת מיועד לבחירת מספר ספקים כאשר
                      זהות הספק שממנו יוזמנו השירותים בפועל נקבעת מפעם לפעם לפי מנגנון שוויוני הקבוע מראש.
                    </div>
                    <div className="flex flex-wrap gap-4 text-xs">
                      {[
                        { v: false, label: 'לא, לא מדובר במכרז מסגרת' },
                        { v: true, label: 'כן, מדובר במכרז מסגרת' },
                      ].map((opt) => (
                        <label key={String(opt.v)} className="flex items-center gap-2 font-medium text-slate-800 cursor-pointer">
                          <input
                            type="radio"
                            name="step1-is-framework"
                            checked={data.general.isFramework === opt.v}
                            onChange={() =>
                              setData({
                                ...data,
                                general: {
                                  ...data.general,
                                  isFramework: opt.v,
                                  procedureType: opt.v
                                    ? 'FRAMEWORK'
                                    : data.general.procedureType === 'FRAMEWORK'
                                      ? 'TWO_STAGE'
                                      : data.general.procedureType,
                                },
                              })
                            }
                            className="h-4 w-4 accent-blue-700"
                          />
                          <span>{opt.label}</span>
                        </label>
                      ))}
                    </div>
                    {data.general.isFramework && (
                      <div className="pt-2">
                        <label className="mb-1 block text-xs font-bold text-slate-700">
                          מנגנון חלוקת העבודה בין ספקי המסגרת:
                        </label>
                        <select
                          value={data.general.frameworkAllocationMethod}
                          onChange={(e) =>
                            setData({
                              ...data,
                              general: {
                                ...data.general,
                                frameworkAllocationMethod: e.target.value as FrameworkAllocationMethod,
                              },
                            })
                          }
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-blue-600"
                        >
                          {(Object.keys(FRAMEWORK_ALLOCATION_LABELS) as FrameworkAllocationMethod[]).map((k) => (
                            <option key={k} value={k}>
                              {FRAMEWORK_ALLOCATION_LABELS[k]}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Video Screen 3: מספר הזוכים במכרז */}
                  <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:col-span-2">
                    <div className="text-sm font-extrabold text-slate-900">
                      מספר הזוכים במכרז — האם קיימת אפשרות שיזכה יותר ממציע אחד? *
                    </div>
                    <div className="space-y-1.5 text-xs">
                      {[
                        { v: 'SINGLE' as WinnerMode, label: 'לא, יזכה במכרז מציע אחד בלבד' },
                        { v: 'DISCRETIONARY_SPLIT' as WinnerMode, label: 'כן, בכפוף לשיקול דעתו של עורך המכרז' },
                        { v: 'FIXED_SPLIT' as WinnerMode, label: 'כן, הזכייה במכרז תפוצל בין כמה זוכים' },
                      ].map((opt) => (
                        <label key={opt.v} className="flex items-center gap-2 font-medium text-slate-800 cursor-pointer">
                          <input
                            type="radio"
                            name="step1-winner-mode"
                            checked={data.general.winnerMode === opt.v}
                            onChange={() =>
                              setData({
                                ...data,
                                general: { ...data.general, winnerMode: opt.v },
                                management: {
                                  ...data.management,
                                  allowSplitAward: opt.v !== 'SINGLE',
                                },
                              })
                            }
                            className="h-4 w-4 accent-blue-700"
                          />
                          <span>{opt.label}</span>
                        </label>
                      ))}
                    </div>

                    {data.general.winnerMode === 'FIXED_SPLIT' && (
                      <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-blue-200 bg-white p-3">
                        <span className="text-xs font-bold text-slate-700">מספר הזוכים:</span>
                        {[2, 3, 4].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() =>
                              setData({ ...data, general: { ...data.general, winnerCount: n } })
                            }
                            className={`rounded-lg px-3 py-1 text-xs font-bold cursor-pointer ${
                              data.general.winnerCount === n
                                ? 'bg-blue-700 text-white'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {n} זוכים
                          </button>
                        ))}
                        <input
                          type="number"
                          min={2}
                          max={20}
                          aria-label="מספר זוכים אחר"
                          value={data.general.winnerCount}
                          onChange={(e) =>
                            setData({
                              ...data,
                              general: { ...data.general, winnerCount: Number(e.target.value) || 2 },
                            })
                          }
                          className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-xs font-bold"
                        />
                      </div>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      תכלית ההתקשרות ותיאור קצר *
                    </label>
                    <textarea
                      rows={3}
                      value={data.general.purposeDescription}
                      onChange={(e) =>
                        setData({
                          ...data,
                          general: { ...data.general, purposeDescription: e.target.value },
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      תקופת התקשרות בסיסית (חודשים)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={120}
                      value={data.general.contractMonths}
                      onChange={(e) =>
                        setData({
                          ...data,
                          general: { ...data.general, contractMonths: Number(e.target.value) || 12 },
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">תקופות אופציה</label>
                      <input
                        type="number"
                        min={0}
                        max={10}
                        value={data.general.optionPeriodsCount}
                        onChange={(e) =>
                          setData({
                            ...data,
                            general: { ...data.general, optionPeriodsCount: Number(e.target.value) || 0 },
                          })
                        }
                        className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-600"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">חודשים לאופציה</label>
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={data.general.optionPeriodMonths}
                        onChange={(e) =>
                          setData({
                            ...data,
                            general: { ...data.general, optionPeriodMonths: Number(e.target.value) || 12 },
                          })
                        }
                        className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-600"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      אומדן תקציבי בש״ח (פנימי בלבד)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={50000}
                      value={data.general.estimatedBudgetNis}
                      onChange={(e) =>
                        setData({
                          ...data,
                          general: { ...data.general, estimatedBudgetNis: Number(e.target.value) || 0 },
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      דמי רכישת מסמכים בש״ח (0 = חינם)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={50}
                      value={data.general.documentPurchaseFeeNis}
                      onChange={(e) =>
                        setData({
                          ...data,
                          general: { ...data.general, documentPurchaseFeeNis: Number(e.target.value) || 0 },
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                    />
                  </div>

                  <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-semibold text-slate-700 sm:col-span-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={data.general.allowJointVenture}
                      onChange={(e) =>
                        setData({
                          ...data,
                          general: { ...data.general, allowJointVenture: e.target.checked },
                        })
                      }
                      className="h-4 w-4 rounded accent-blue-700"
                    />
                    <span>
                      התר הגשת הצעה על ידי מיזם משותף (Joint Venture) — ברירת המחדל בסגנון העירוני היא ישות משפטית אחת בלבד
                    </span>
                  </label>
                </div>
              </div>
            )}

            {/* STEP 2: THRESHOLD CONDITIONS */}
            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-xl font-black text-slate-900">שלב 2: תנאים מוקדמים להשתתפות (תנאי סף)</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    תנאי הסף הם בינאריים (עובר/נכשל). הקפידו על שנות ניסיון מפורשות ועמידה במבחני סעיף 2א.
                  </p>
                </div>

                {/* Video Screen 4 (q_25): תנאי סף מנהליים */}
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="text-sm font-extrabold text-slate-900">
                    תנאי סף מנהליים — האם לאפשר התמודדות במכרז לתאגידים בלבד? *
                  </div>
                  <div className="rounded-lg border border-blue-100 bg-blue-50/70 p-2.5 text-[11px] leading-relaxed text-blue-950">
                    <strong>דגש משפטי ומקצועי:</strong> כברירת מחדל נכללים במכרז 7 תנאי הסף
                    המנהליים: (1) חוק עסקאות גופים ציבוריים; (2) היעדר תיאום הצעות; (3) אי-הימצאות
                    בניגוד עניינים; (4) היעדר הרשעות רלוונטיות; (5) אי-הימצאות בפירוק/חדלות פירעון;
                    (6) שימוש בתוכנות מורשות; (7) היעדר ניסיון שלילי מתועד.
                  </div>
                  <div className="space-y-1.5 text-xs">
                    {[
                      { v: true, label: 'כן, מציע במכרז נדרש להיות תאגיד רשום בלבד' },
                      { v: false, label: 'לא, מציע במכרז יכול להיות גם עוסק מורשה שאינו תאגיד' },
                    ].map((opt) => (
                      <label key={String(opt.v)} className="flex items-center gap-2 font-semibold text-slate-800 cursor-pointer">
                        <input
                          type="radio"
                          name="step2-corp-only"
                          checked={data.thresholds.corporationsOnly === opt.v}
                          onChange={() =>
                            setData({
                              ...data,
                              thresholds: { ...data.thresholds, corporationsOnly: opt.v },
                            })
                          }
                          className="h-4 w-4 accent-blue-700"
                        />
                        <span>{opt.label}</span>
                      </label>
                    ))}
                  </div>

                  <div className="grid gap-1.5 border-t border-slate-200 pt-2.5 sm:grid-cols-2">
                    {[
                      { key: 'requirePublicBodiesLaw' as const, label: 'אישורי חוק עסקאות גופים ציבוריים' },
                      { key: 'requireDisabilityRepresentation' as const, label: 'ייצוג הולם לאנשים עם מוגבלות (2ב1)' },
                      { key: 'requireNoCollusion' as const, label: 'היעדר תיאום הצעות' },
                      { key: 'requireNoConflict' as const, label: 'היעדר ניגוד עניינים' },
                      { key: 'requireNoConvictions' as const, label: 'היעדר הרשעות בעלות זיקה למכרז' },
                      { key: 'requireNotInsolvent' as const, label: 'אי-הימצאות בפירוק / פשיטת רגל' },
                      { key: 'requireLicensedSoftware' as const, label: 'שימוש בתוכנות מורשות בלבד' },
                      { key: 'requireNoNegativeExperience' as const, label: 'היעדר ניסיון שלילי עם הרשות' },
                    ].map((item) => (
                      <label key={item.key} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={data.thresholds[item.key]}
                          onChange={(e) =>
                            setData({
                              ...data,
                              thresholds: { ...data.thresholds, [item.key]: e.target.checked },
                            })
                          }
                          className="h-3.5 w-3.5 accent-blue-700"
                        />
                        <span>{item.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Custom Professional / Financial Conditions */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-slate-900">
                      תנאי סף מקצועיים ופיננסיים ({data.thresholds.customConditions.length})
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          { kind: 'EXPERIENCE', label: '+ ניסיון' },
                          { kind: 'TURNOVER', label: '+ מחזור כספי' },
                          { kind: 'LICENSE', label: '+ רישוי/סיווג' },
                          { kind: 'CUSTOM', label: '+ תנאי מותאם' },
                        ] as const
                      ).map((btn) => (
                        <button
                          key={btn.kind}
                          type="button"
                          onClick={() => addThresholdCondition(btn.kind)}
                          className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-800 hover:bg-blue-100 cursor-pointer"
                        >
                          {btn.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {data.thresholds.customConditions.map((cond, idx) => (
                    <div
                      key={cond.id}
                      className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                          תנאי סף #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeThresholdCondition(cond.id)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-800 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          הסר
                        </button>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="sm:col-span-2">
                          <label className="mb-1 block text-xs font-bold text-slate-700">כותרת התנאי</label>
                          <input
                            type="text"
                            value={cond.title}
                            onChange={(e) => updateThresholdCondition(cond.id, { title: e.target.value })}
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
                          />
                        </div>

                        {cond.kind === 'EXPERIENCE' && (
                          <>
                            <div>
                              <label className="mb-1 block text-xs font-bold text-slate-700">
                                החל משנת (תאריך מפורש — הלכת אלישרא) *
                              </label>
                              <input
                                type="number"
                                min={2005}
                                max={2026}
                                value={cond.experienceSinceYear ?? 2023}
                                onChange={(e) =>
                                  updateThresholdCondition(cond.id, {
                                    experienceSinceYear: Number(e.target.value) || 2023,
                                  })
                                }
                                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-xs font-bold text-slate-700">
                                מספר פרויקטים מינימלי
                              </label>
                              <input
                                type="number"
                                min={1}
                                max={50}
                                value={cond.projectCount ?? 2}
                                onChange={(e) =>
                                  updateThresholdCondition(cond.id, {
                                    projectCount: Number(e.target.value) || 1,
                                  })
                                }
                                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <label className="mb-1 block text-xs font-bold text-slate-700">
                                תחום מדויק ומוגדר (לא "פרויקט דומה")
                              </label>
                              <input
                                type="text"
                                value={cond.projectSector ?? ''}
                                onChange={(e) =>
                                  updateThresholdCondition(cond.id, { projectSector: e.target.value })
                                }
                                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
                              />
                            </div>
                          </>
                        )}

                        {cond.kind === 'TURNOVER' && (
                          <div className="sm:col-span-2">
                            <label className="mb-1 block text-xs font-bold text-slate-700">
                              מחזור כספי שנתי מינימלי (ש״ח ללא מע״מ)
                            </label>
                            <input
                              type="number"
                              min={0}
                              step={100000}
                              value={cond.minAnnualTurnoverNis ?? 0}
                              onChange={(e) =>
                                updateThresholdCondition(cond.id, {
                                  minAnnualTurnoverNis: Number(e.target.value) || 0,
                                })
                              }
                              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
                            />
                          </div>
                        )}

                        {cond.kind === 'LICENSE' && (
                          <div className="sm:col-span-2">
                            <label className="mb-1 block text-xs font-bold text-slate-700">
                              פירוט רישיון / סיווג קבלני מדויק
                            </label>
                            <input
                              type="text"
                              value={cond.licenseOrClassification ?? ''}
                              onChange={(e) =>
                                updateThresholdCondition(cond.id, {
                                  licenseOrClassification: e.target.value,
                                })
                              }
                              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
                            />
                          </div>
                        )}

                        <div className="sm:col-span-2">
                          <label className="mb-1 block text-xs font-bold text-slate-700">
                            ניסוח מפורט להוכחת התנאי
                          </label>
                          <textarea
                            rows={2}
                            value={cond.description}
                            onChange={(e) =>
                              updateThresholdCondition(cond.id, { description: e.target.value })
                            }
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600"
                          />
                        </div>
                      </div>

                      {/* Sec 2A 3-test checklist */}
                      <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 p-3">
                        <div className="mb-1.5 text-[11px] font-extrabold text-amber-900">
                          בקרת חוקיות תנאי סף (סעיף 2א לחוק):
                        </div>
                        <div className="grid gap-1.5 sm:grid-cols-3 text-xs text-amber-950">
                          {[
                            { k: 'servesPurpose' as const, label: 'משרת את תכלית ההתקשרות' },
                            { k: 'notOverlyStrict' as const, label: 'אינו מחמיר יתר על המידה' },
                            { k: 'notTailored' as const, label: 'אינו "תפור" למציע מסוים' },
                          ].map((chk) => (
                            <label key={chk.k} className="flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={cond.sec2aChecks[chk.k]}
                                onChange={(e) =>
                                  updateThresholdCondition(cond.id, {
                                    sec2aChecks: {
                                      ...cond.sec2aChecks,
                                      [chk.k]: e.target.checked,
                                    },
                                  })
                                }
                                className="h-3.5 w-3.5 accent-amber-700"
                              />
                              <span>{chk.label}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* STEP 3: EVALUATION CRITERIA */}
            {step === 3 && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-xl font-black text-slate-900">שלב 3: אמות המידה להכרעה במכרז</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    הגדירו את שיטת השקלול והקפידו שסכום המשקלות יהיה 100% בדיוק עם מדדים כמותיים.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {[
                    { id: 'QUALITY_AND_PRICE' as const, label: 'איכות + מחיר (משוקלל)' },
                    { id: 'LOWEST_PRICE' as const, label: 'מחיר בלבד (100%)' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleAwardMethodChange(m.id)}
                      className={`rounded-xl border p-3.5 text-sm font-bold transition cursor-pointer ${
                        data.criteria.awardMethod === m.id
                          ? 'border-blue-600 bg-blue-50 text-blue-900 ring-2 ring-blue-100'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {data.criteria.awardMethod === 'QUALITY_AND_PRICE' && (
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      ציון איכות מזערי למעבר לשלב המחיר (סף איכות, מתוך 100)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={data.criteria.minQualityScore}
                      onChange={(e) =>
                        setData({
                          ...data,
                          criteria: { ...data.criteria, minQualityScore: Number(e.target.value) || 0 },
                        })
                      }
                      className="w-40 rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-blue-600"
                    />
                  </div>
                )}

                {/* Live 100% Weight Meter */}
                <div
                  className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-extrabold ${
                    totalCriteriaWeight === 100
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-rose-200 bg-rose-50 text-rose-800'
                  }`}
                >
                  <span>סה״כ משקלות אמות המידה: {totalCriteriaWeight}%</span>
                  <span>
                    {totalCriteriaWeight === 100
                      ? 'תקין (100%) ✓'
                      : `יש ${totalCriteriaWeight < 100 ? 'להוסיף' : 'להפחית'} ${Math.abs(100 - totalCriteriaWeight)}%`}
                  </span>
                </div>

                <div className="space-y-3">
                  {data.criteria.items.map((cr, idx) => (
                    <div
                      key={cr.id}
                      className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`rounded-md px-2 py-0.5 text-xs font-bold ${
                            cr.type === 'PRICE'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          #{idx + 1} — {cr.type === 'PRICE' ? 'מחיר' : 'איכות'}
                        </span>
                        {cr.type === 'QUALITY' && (
                          <button
                            type="button"
                            onClick={() => removeCriterion(cr.id)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-800 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            הסר
                          </button>
                        )}
                      </div>

                      <div className="grid gap-3 sm:grid-cols-12">
                        <div className="sm:col-span-9">
                          <label className="mb-1 block text-xs font-bold text-slate-700">
                            שם אמת המידה
                          </label>
                          <input
                            type="text"
                            value={cr.title}
                            onChange={(e) => updateCriterion(cr.id, { title: e.target.value })}
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600"
                          />
                        </div>
                        <div className="sm:col-span-3">
                          <label className="mb-1 block text-xs font-bold text-slate-700">משקל (%)</label>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={cr.weight}
                            onChange={(e) =>
                              updateCriterion(cr.id, { weight: Number(e.target.value) || 0 })
                            }
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold outline-none focus:border-blue-600"
                          />
                        </div>
                        <div className="sm:col-span-12">
                          <label className="mb-1 block text-xs font-bold text-slate-700">
                            אופן המדידה וסולם הניקוד (מדיד וכמותי)
                          </label>
                          <textarea
                            rows={2}
                            value={cr.measurementMethod}
                            onChange={(e) =>
                              updateCriterion(cr.id, { measurementMethod: e.target.value })
                            }
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600"
                          />
                        </div>
                      </div>
                    </div>
                  ))}

                  {data.criteria.awardMethod === 'QUALITY_AND_PRICE' && (
                    <button
                      type="button"
                      onClick={addQualityCriterion}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-blue-300 bg-blue-50/50 px-4 py-2.5 text-xs font-bold text-blue-800 hover:bg-blue-50 cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                      הוספת אמת מידה לאיכות
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* STEP 4: PRICING & BID GUARANTEE */}
            {step === 4 && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-xl font-black text-slate-900">שלב 4: הצעת המחיר וערבות הצעה</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    תשובות שלב זה בונות אוטומטית את נספח א׳ (טופס ההצעה) ואת נספח ג׳ (כתב ערבות הצעה).
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-bold text-slate-700">מבנה התמחור בטופס ההצעה</label>
                    <select
                      value={data.pricing.pricingModel}
                      onChange={(e) =>
                        setData({
                          ...data,
                          pricing: {
                            ...data.pricing,
                            pricingModel: e.target.value as TenderWizardData['pricing']['pricingModel'],
                          },
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                    >
                      {(Object.keys(PRICING_MODEL_LABELS) as Array<keyof typeof PRICING_MODEL_LABELS>).map(
                        (k) => (
                          <option key={k} value={k}>
                            {PRICING_MODEL_LABELS[k]}
                          </option>
                        ),
                      )}
                    </select>
                  </div>

                  <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-semibold text-slate-800 sm:col-span-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={data.pricing.vatIncluded}
                      onChange={(e) =>
                        setData({
                          ...data,
                          pricing: { ...data.pricing, vatIncluded: e.target.checked },
                        })
                      }
                      className="h-4 w-4 accent-blue-700"
                    />
                    <span>סכום ההצעה יוגש כולל מע״מ (כאשר כבוי — ההצעה תוגש ללא מע״מ)</span>
                  </label>

                  <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:col-span-2">
                    <label className="flex items-center gap-2.5 text-sm font-bold text-slate-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={data.pricing.bidGuaranteeRequired}
                        onChange={(e) =>
                          setData({
                            ...data,
                            pricing: { ...data.pricing, bidGuaranteeRequired: e.target.checked },
                          })
                        }
                        className="h-4 w-4 accent-blue-700"
                      />
                      <span>דרישת ערבות הצעה בנקאית אוטונומית (מדליק את נספח ג׳)</span>
                    </label>

                    {data.pricing.bidGuaranteeRequired && (
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-xs font-bold text-slate-700">
                            סכום ערבות הצעה (ש״ח) *
                          </label>
                          <input
                            type="number"
                            min={0}
                            step={5000}
                            value={data.pricing.bidGuaranteeAmountNis}
                            onChange={(e) =>
                              setData({
                                ...data,
                                pricing: {
                                  ...data.pricing,
                                  bidGuaranteeAmountNis: Number(e.target.value) || 0,
                                },
                              })
                            }
                            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                          />
                          {data.general.estimatedBudgetNis > 0 && (
                            <div className="mt-1 text-[11px] text-slate-500">
                              שיעור מהאומדן:{' '}
                              <strong>
                                {((data.pricing.bidGuaranteeAmountNis / data.general.estimatedBudgetNis) * 100).toFixed(1)}%
                              </strong>{' '}
                              (מקובל 2%–5%)
                            </div>
                          )}
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-bold text-slate-700">
                            תוקף ערבות ההצעה לפחות עד *
                          </label>
                          <input
                            type="date"
                            value={data.pricing.bidGuaranteeValidUntil}
                            onChange={(e) =>
                              setData({
                                ...data,
                                pricing: { ...data.pricing, bidGuaranteeValidUntil: e.target.value },
                              })
                            }
                            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                          />
                        </div>
                        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 sm:col-span-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={data.pricing.bidGuaranteeDigitalAllowed}
                            onChange={(e) =>
                              setData({
                                ...data,
                                pricing: { ...data.pricing, bidGuaranteeDigitalAllowed: e.target.checked },
                              })
                            }
                            className="h-4 w-4 accent-blue-700"
                          />
                          <span>אפשר הגשת ערבות בנקאית דיגיטלית תקנית (בנוסף לערבות נייר)</span>
                        </label>
                      </div>
                    )}
                  </div>

                  {/* Interactive Pricing Components Table Builder (Video q_30) */}
                  <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:col-span-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-extrabold text-slate-900">
                          בונה טבלת רכיבי הצעת המחיר (לטופס ההצעה — נספח א׳)
                        </div>
                        <div className="text-[11px] text-slate-500">
                          עמודת "המחיר המבוקש ליחידה" נוצרת אוטומטית כשדה ריק למילוי ע״י המציע.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setData((prev) => ({
                            ...prev,
                            pricing: {
                              ...prev.pricing,
                              pricingItems: [
                                ...prev.pricing.pricingItems,
                                {
                                  id: `pi-${Date.now()}`,
                                  description: '',
                                  unitOrMonthlyVolume: 'יחידה / חודשי',
                                },
                              ],
                            },
                          }))
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-800 ring-1 ring-blue-200 hover:bg-blue-100 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        הוסף רכיב מחיר
                      </button>
                    </div>

                    <div className="space-y-2">
                      {data.pricing.pricingItems.map((item, idx) => (
                        <div key={item.id} className="grid items-center gap-2 sm:grid-cols-12">
                          <span className="text-xs font-extrabold text-slate-500 sm:col-span-1">({idx + 1})</span>
                          <input
                            type="text"
                            placeholder="השירות / העבודה המבוקשת"
                            value={item.description}
                            onChange={(e) =>
                              setData((prev) => ({
                                ...prev,
                                pricing: {
                                  ...prev.pricing,
                                  pricingItems: prev.pricing.pricingItems.map((x) =>
                                    x.id === item.id ? { ...x, description: e.target.value } : x,
                                  ),
                                },
                              }))
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:col-span-7"
                          />
                          <input
                            type="text"
                            placeholder="היקף / יח׳ מידה"
                            value={item.unitOrMonthlyVolume}
                            onChange={(e) =>
                              setData((prev) => ({
                                ...prev,
                                pricing: {
                                  ...prev.pricing,
                                  pricingItems: prev.pricing.pricingItems.map((x) =>
                                    x.id === item.id ? { ...x, unitOrMonthlyVolume: e.target.value } : x,
                                  ),
                                },
                              }))
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:col-span-3"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setData((prev) => ({
                                ...prev,
                                pricing: {
                                  ...prev.pricing,
                                  pricingItems: prev.pricing.pricingItems.filter((x) => x.id !== item.id),
                                },
                              }))
                            }
                            className="flex justify-center text-rose-600 hover:text-rose-800 sm:col-span-1 cursor-pointer"
                            title="הסר רכיב"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      הערות תמחור מחייבות בטופס ההצעה
                    </label>
                    <textarea
                      rows={3}
                      value={data.pricing.pricingNotes}
                      onChange={(e) =>
                        setData({
                          ...data,
                          pricing: { ...data.pricing, pricingNotes: e.target.value },
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* STEP 5: TENDER MANAGEMENT */}
            {step === 5 && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-xl font-black text-slate-900">שלב 5: ניהול המכרז וכללי המשחק</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    לוחות זמנים, סיור מציעים, שאלות הבהרה, אופן הגשה וסמכויות ועדת המכרזים.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">מועד פרסום המכרז</label>
                    <input
                      type="date"
                      value={data.management.publishDate}
                      onChange={(e) =>
                        setData({
                          ...data,
                          management: { ...data.management, publishDate: e.target.value },
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">סיור מציעים / קבלנים</label>
                    <select
                      value={data.management.siteVisitMode}
                      onChange={(e) =>
                        setData({
                          ...data,
                          management: {
                            ...data.management,
                            siteVisitMode: e.target.value as TenderWizardData['management']['siteVisitMode'],
                          },
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                    >
                      <option value="NONE">ללא סיור מציעים</option>
                      <option value="OPTIONAL">סיור רשות (מומלץ להשתתף)</option>
                      <option value="MANDATORY">סיור חובה (תנאי סף להשתתפות)</option>
                    </select>
                  </div>

                  {data.management.siteVisitMode !== 'NONE' && (
                    <>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">מועד סיור מציעים</label>
                        <input
                          type="date"
                          value={data.management.siteVisitDate}
                          onChange={(e) =>
                            setData({
                              ...data,
                              management: { ...data.management, siteVisitDate: e.target.value },
                            })
                          }
                          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">מיקום מפגש הסיור</label>
                        <input
                          type="text"
                          value={data.management.siteVisitLocation}
                          onChange={(e) =>
                            setData({
                              ...data,
                              management: { ...data.management, siteVisitLocation: e.target.value },
                            })
                          }
                          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                        />
                      </div>
                    </>
                  )}

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      מועד אחרון לשאלות הבהרה
                    </label>
                    <input
                      type="date"
                      value={data.management.clarificationsDeadline}
                      onChange={(e) =>
                        setData({
                          ...data,
                          management: { ...data.management, clarificationsDeadline: e.target.value },
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      מועד משוער לפרסום מענה להבהרות
                    </label>
                    <input
                      type="date"
                      value={data.management.clarificationsResponseDeadline}
                      onChange={(e) =>
                        setData({
                          ...data,
                          management: {
                            ...data.management,
                            clarificationsResponseDeadline: e.target.value,
                          },
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                    />
                  </div>

                  <div className="grid gap-4 sm:col-span-2 sm:grid-cols-2">
                    <div>
                      <label htmlFor="step5-sub-date" className="mb-1 block text-xs font-bold text-slate-700">
                        מועד אחרון להגשה *
                      </label>
                      <input
                        id="step5-sub-date"
                        type="date"
                        value={data.management.submissionDeadline}
                        onChange={(e) =>
                          setData({
                            ...data,
                            management: { ...data.management, submissionDeadline: e.target.value },
                          })
                        }
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                      />
                    </div>
                    <div>
                      <label htmlFor="step5-sub-time" className="mb-1 block text-xs font-bold text-slate-700">
                        שעה אחרונה להגשה *
                      </label>
                      <input
                        id="step5-sub-time"
                        type="time"
                        value={data.management.submissionTime}
                        onChange={(e) =>
                          setData({
                            ...data,
                            management: { ...data.management, submissionTime: e.target.value },
                          })
                        }
                        className="w-full min-w-[140px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-bold text-slate-700">אופן הגשת ההצעות</label>
                    <select
                      value={data.management.submissionChannel}
                      onChange={(e) =>
                        setData({
                          ...data,
                          management: {
                            ...data.management,
                            submissionChannel: e.target.value as TenderWizardData['management']['submissionChannel'],
                          },
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                    >
                      <option value="PHYSICAL_BOX">
                        תיבת מכרזים פיזית ({municipality.tenderBoxLocation})
                      </option>
                      <option value="DIGITAL">הגשה דיגיטלית בפורטל הרשות</option>
                      <option value="HYBRID">הגשה היברידית (דיגיטלי + ערבות מקורית בתיבה)</option>
                    </select>
                  </div>

                  <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:col-span-2">
                    <div className="text-xs font-extrabold text-slate-700">סמכויות ועדת המכרזים וכללי הבהרה</div>
                    {[
                      {
                        key: 'clarificationsProtocolMandatory' as const,
                        label: 'חובה על המציע לחתום ולצרף את פרוטוקול שאלות ההבהרה להצעתו',
                      },
                      {
                        key: 'allowNegotiation' as const,
                        label: 'שמירת זכות לניהול מו״מ / התמחרות נוספת בכפוף לתקנות העיריות',
                      },
                      {
                        key: 'allowSplitAward' as const,
                        label: 'שמירת זכות לפיצול הזכייה בין יותר ממציע אחד',
                      },
                    ].map((opt) => (
                      <label key={opt.key} className="flex items-center gap-2.5 text-xs font-medium text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={data.management[opt.key]}
                          onChange={(e) =>
                            setData({
                              ...data,
                              management: { ...data.management, [opt.key]: e.target.checked },
                            })
                          }
                          className="h-4 w-4 accent-blue-700"
                        />
                        <span>{opt.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 6: CONTRACT & APPENDICES */}
            {step === 6 && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-xl font-black text-slate-900">שלב 6: ההסכם, המפרט ונספחי החוזה</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    תנאי ההתקשרות מול הזוכה (חלק ג׳) — מופרד בצורה נקייה מתנאי התחרות.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      תנאי תשלום (שוטף + ימים)
                    </label>
                    <input
                      type="number"
                      min={15}
                      max={90}
                      value={data.contract.paymentTermsDays}
                      onChange={(e) =>
                        setData({
                          ...data,
                          contract: { ...data.contract, paymentTermsDays: Number(e.target.value) || 45 },
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">מנגנון הצמדה למדד</label>
                    <select
                      value={data.contract.indexationType}
                      onChange={(e) =>
                        setData({
                          ...data,
                          contract: {
                            ...data.contract,
                            indexationType: e.target.value as TenderWizardData['contract']['indexationType'],
                          },
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                    >
                      {(Object.keys(INDEXATION_LABELS) as Array<keyof typeof INDEXATION_LABELS>).map(
                        (k) => (
                          <option key={k} value={k}>
                            {INDEXATION_LABELS[k]}
                          </option>
                        ),
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      ערבות ביצוע (% מהיקף ההסכם)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={data.contract.performanceGuaranteePercent}
                      onChange={(e) =>
                        setData({
                          ...data,
                          contract: {
                            ...data.contract,
                            performanceGuaranteePercent: Number(e.target.value) || 5,
                          },
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      פיצוי מוסכם יומי על איחור (ש״ח)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={250}
                      value={data.contract.liquidatedDamagesDailyNis}
                      onChange={(e) =>
                        setData({
                          ...data,
                          contract: {
                            ...data.contract,
                            liquidatedDamagesDailyNis: Number(e.target.value) || 0,
                          },
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      מפרט טכני / מפרט שירותים (נספח 1 לחוזה) *
                    </label>
                    <textarea
                      rows={4}
                      value={data.contract.technicalSpecSummary}
                      onChange={(e) =>
                        setData({
                          ...data,
                          contract: { ...data.contract, technicalSpecSummary: e.target.value },
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      תוצרים ואבני דרך מחייבים
                    </label>
                    <textarea
                      rows={5}
                      value={data.contract.deliverablesList}
                      onChange={(e) =>
                        setData({
                          ...data,
                          contract: { ...data.contract, deliverablesList: e.target.value },
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      מסלול נספח ביטוחים (נספח 2 לחוזה)
                    </label>
                    <select
                      value={data.contract.insuranceTier}
                      onChange={(e) =>
                        setData({
                          ...data,
                          contract: {
                            ...data.contract,
                            insuranceTier: e.target.value as TenderWizardData['contract']['insuranceTier'],
                          },
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                    >
                      {(Object.keys(INSURANCE_TIER_LABELS) as Array<keyof typeof INSURANCE_TIER_LABELS>).map(
                        (k) => (
                          <option key={k} value={k}>
                            {INSURANCE_TIER_LABELS[k]}
                          </option>
                        ),
                      )}
                    </select>
                  </div>

                  {/* Confidentiality & Privacy */}
                  <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:col-span-2">
                    <div className="text-xs font-extrabold text-slate-700">סודיות, הגנת פרטיות ואבטחת מידע</div>
                    <label className="flex items-center gap-2.5 text-xs font-medium text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={data.contract.includeConfidentiality}
                        onChange={(e) =>
                          setData({
                            ...data,
                            contract: { ...data.contract, includeConfidentiality: e.target.checked },
                          })
                        }
                        className="h-4 w-4 accent-blue-700"
                      />
                      <span>צירוף נספח שמירת סודיות לחוזה</span>
                    </label>
                    <label className="flex items-center gap-2.5 text-xs font-medium text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={data.contract.involvesPersonalData}
                        onChange={(e) =>
                          setData({
                            ...data,
                            contract: {
                              ...data.contract,
                              involvesPersonalData: e.target.checked,
                              includePrivacyAndInfoSec: e.target.checked
                                ? true
                                : data.contract.includePrivacyAndInfoSec,
                            },
                          })
                        }
                        className="h-4 w-4 accent-blue-700"
                      />
                      <span>הספק ייחשף למידע אישי של תושבים או למערכות מידע של הרשות</span>
                    </label>
                    <label className="flex items-center gap-2.5 text-xs font-bold text-blue-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={data.contract.includePrivacyAndInfoSec}
                        onChange={(e) =>
                          setData({
                            ...data,
                            contract: {
                              ...data.contract,
                              includePrivacyAndInfoSec: e.target.checked,
                            },
                          })
                        }
                        className="h-4 w-4 accent-blue-700"
                      />
                      <span>צירוף נספח הגנת פרטיות (תיקון 13) ואבטחת מידע לחוזה</span>
                    </label>
                  </div>

                  {/* Declarations */}
                  <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:col-span-2">
                    <div className="text-xs font-extrabold text-slate-700">תצהירים נלווים בנספח ב׳</div>
                    {[
                      { k: 'noConflictOfInterest' as const, label: 'תצהיר היעדר ניגוד עניינים' },
                      { k: 'noCriminalRecord' as const, label: 'תצהיר היעדר עבר פלילי ועבירות קלון' },
                      { k: 'equalRightsDisabilities' as const, label: 'תצהיר ייצוג הולם לאנשים עם מוגבלות' },
                      { k: 'foreignWorkersAndMinWage' as const, label: 'תצהיר חוק עובדים זרים ושכר מינימום' },
                    ].map((d) => (
                      <label key={d.k} className="flex items-center gap-2.5 text-xs font-medium text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={data.contract.declarations[d.k]}
                          onChange={(e) =>
                            setData({
                              ...data,
                              contract: {
                                ...data.contract,
                                declarations: {
                                  ...data.contract.declarations,
                                  [d.k]: e.target.checked,
                                },
                              },
                            })
                          }
                          className="h-4 w-4 accent-blue-700"
                        />
                        <span>{d.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 7: LEGAL QA, PREVIEW & DOWNLOAD */}
            {step === 7 && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-black text-slate-900">
                      שלב 7: בקרה משפטית, תצוגה מקדימה והורדת קבצי Word
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                      המסמך מורכב מ-{assembled.totalClauseCount} סעיפים ({assembled.dynamicClauseCount}{' '}
                      סעיפים דינמיים שיסומנו בצהוב ליועמ״ש).
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleUpdateStatus('LEGAL_REVIEW')}
                      className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100 cursor-pointer"
                    >
                      העבר לבדיקת יועמ״ש
                    </button>
                    <button
                      type="button"
                      disabled={!linter.canExportFinal}
                      onClick={() => void handleUpdateStatus('READY')}
                      className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-40 cursor-pointer"
                    >
                      סמן כמוכן לפרסום
                    </button>
                  </div>
                </div>

                {/* Prepared By Inputs */}
                <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      הוכן על ידי (לתמצית המנהלים)
                    </label>
                    <input
                      type="text"
                      value={data.review.preparedByName}
                      onChange={(e) =>
                        setData({
                          ...data,
                          review: { ...data.review, preparedByName: e.target.value },
                        })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">תפקיד</label>
                    <input
                      type="text"
                      value={data.review.preparedByRole}
                      onChange={(e) =>
                        setData({
                          ...data,
                          review: { ...data.review, preparedByRole: e.target.value },
                        })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-blue-600"
                    />
                  </div>
                </div>

                {/* Full Legal Linter Results */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-extrabold text-slate-900">
                      תוצאות בקרת איכות משפטית ({linter.findings.length} ממצאים)
                    </h3>
                    <span className="text-xs font-bold text-slate-500">ציון: {linter.score}/100</span>
                  </div>

                  {linter.findings.length === 0 ? (
                    <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-bold text-emerald-900">
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                      מצוין! המכרז עבר בהצלחה את כל 14 כללי הבקרה הדטרמיניסטיים ללא שגיאות או אזהרות.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {linter.findings.map((f) => (
                        <div
                          key={f.id}
                          className={`rounded-xl border p-3.5 text-xs ${
                            f.severity === 'ERROR'
                              ? 'border-rose-200 bg-rose-50/90 text-rose-950'
                              : 'border-amber-200 bg-amber-50/90 text-amber-950'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-1.5 font-extrabold">
                              {f.severity === 'ERROR' ? (
                                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                              ) : (
                                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                              )}
                              <span>{f.title}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setStep(f.step)}
                              className="shrink-0 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-slate-800 shadow-2xs ring-1 ring-slate-200 hover:bg-slate-50 cursor-pointer"
                            >
                              תקן בשלב {f.step}
                            </button>
                          </div>
                          <p className="mt-1 leading-relaxed">{f.detail}</p>
                          <p className="mt-1 font-semibold">המלצה: {f.suggestion}</p>
                          <div className="mt-1 text-[10px] opacity-75">בסיס: {f.legalBasis}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 5-DOCX Export Suite + ZIP Download Grid */}
                <div className="space-y-3 rounded-2xl border border-blue-200 bg-gradient-to-l from-blue-50 to-sky-50/60 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-black text-slate-900">
                      <Download className="h-4 w-4 text-blue-700" />
                      חבילת ייצוא מונגשת (5 קבצי Word + הורדת ZIP)
                    </div>

                    <div className="flex items-center gap-1 rounded-xl border border-blue-200 bg-white p-1 text-[11px] font-bold">
                      <button
                        type="button"
                        onClick={() => setExportHighlighted(true)}
                        className={`rounded-lg px-2.5 py-1 cursor-pointer ${
                          effectiveHighlight ? 'bg-amber-200 text-slate-900' : 'text-slate-600'
                        }`}
                      >
                        טיוטה מסומנת בצהוב
                      </button>
                      <button
                        type="button"
                        disabled={!linter.canExportFinal}
                        onClick={() => setExportHighlighted(false)}
                        className={`rounded-lg px-2.5 py-1 disabled:opacity-40 cursor-pointer ${
                          !effectiveHighlight ? 'bg-slate-900 text-white' : 'text-slate-600'
                        }`}
                      >
                        נקי לפרסום
                      </button>
                    </div>
                  </div>

                  {!linter.canExportFinal && (
                    <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
                      יש {linter.errorCount} שגיאות חוסמות — ניתן להוריד טיוטה לעבודה, אך יש לתקן אותן לפני מעבר ל״נקי לפרסום״.
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={downloading !== null}
                    onClick={() => void handleDownload('zip')}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
                  >
                    <FileArchive className="h-4 w-4 text-yellow-300" />
                    {downloading === 'zip'
                      ? 'אורז 5 קבצי Word מונגשים...'
                      : `הורדת חבילת ZIP מלאה (5 קבצי Word — ${effectiveHighlight ? 'עם סימון צהוב' : 'נקי לפרסום'})`}
                  </button>

                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    <button
                      type="button"
                      disabled={downloading !== null}
                      onClick={() => void handleDownload('tender_only')}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 cursor-pointer"
                    >
                      <FileText className="h-3.5 w-3.5 text-blue-700" />
                      1. מסמך המכרז (.docx)
                    </button>
                    <button
                      type="button"
                      disabled={downloading !== null}
                      onClick={() => void handleDownload('contract_only')}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 cursor-pointer"
                    >
                      <FileCheck2 className="h-3.5 w-3.5 text-blue-700" />
                      2. חוזה ונספחים (.docx)
                    </button>
                    <button
                      type="button"
                      disabled={downloading !== null}
                      onClick={() => void handleDownload('bid_form')}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 cursor-pointer"
                    >
                      <Highlighter className="h-3.5 w-3.5 text-amber-600" />
                      3. טופס ההצעה (.docx)
                    </button>
                    <button
                      type="button"
                      disabled={downloading !== null}
                      onClick={() => void handleDownload('summary')}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 cursor-pointer"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                      4. תמצית מנהלים (.docx)
                    </button>
                    <button
                      type="button"
                      disabled={downloading !== null}
                      onClick={() => void handleDownload('legal')}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 cursor-pointer"
                    >
                      <Scale className="h-3.5 w-3.5 text-indigo-700" />
                      5. דוח שינויים ליועמ״ש
                    </button>
                    <button
                      type="button"
                      disabled={downloading !== null}
                      onClick={() => void handleDownload(effectiveHighlight ? 'draft' : 'clean')}
                      className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5 text-sky-300" />
                      חוברת מאוחדת (.docx)
                    </button>
                  </div>
                </div>

                {/* Live Preview Tabs — single crisp horizontal row */}
                <div className="rounded-2xl border border-slate-200 bg-white">
                  <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 px-2 pt-2 text-[11px] font-bold">
                    {[
                      { id: 'summary' as const, label: 'תמצית מנהלים', icon: FileSpreadsheet },
                      { id: 'document' as const, label: 'תצוגת המסמך (צהוב)', icon: Eye },
                      { id: 'changes' as const, label: `שינויים מהתבנית (${assembled.changesFromMaster.length})`, icon: GitCompare },
                      { id: 'versions' as const, label: `גרסאות (${versions.length})`, icon: History },
                    ].map((tab) => {
                      const Icon = tab.icon;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setPreviewTab(tab.id)}
                          className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap border-b-2 px-2.5 py-2 transition cursor-pointer ${
                            previewTab === tab.id
                              ? 'border-blue-700 text-blue-800'
                              : 'border-transparent text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="max-h-[460px] overflow-y-auto p-4 text-xs leading-relaxed">
                    {previewTab === 'summary' && (
                      <div className="space-y-4">
                        <div className="grid gap-2 sm:grid-cols-2">
                          <div className="rounded-lg bg-slate-50 p-2.5">
                            <span className="text-slate-500">רשות: </span>
                            <strong>{assembled.executiveSummary.municipalityName}</strong>
                          </div>
                          <div className="rounded-lg bg-slate-50 p-2.5">
                            <span className="text-slate-500">אומדן פנימי: </span>
                            <strong>{assembled.executiveSummary.estimatedBudgetFormatted}</strong>
                          </div>
                          <div className="rounded-lg bg-slate-50 p-2.5">
                            <span className="text-slate-500">תקופה: </span>
                            <strong>{assembled.executiveSummary.contractPeriodLabel}</strong>
                          </div>
                          <div className="rounded-lg bg-slate-50 p-2.5">
                            <span className="text-slate-500">הליך: </span>
                            <strong>{assembled.executiveSummary.procedureLabel}</strong>
                          </div>
                        </div>

                        <div>
                          <div className="mb-1 font-extrabold text-slate-800">לוחות זמנים:</div>
                          <ul className="space-y-1 text-slate-700">
                            {assembled.executiveSummary.keyDates.map((d) => (
                              <li key={d.label}>
                                • <strong>{d.label}:</strong> {d.value}
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div>
                          <div className="mb-1 font-extrabold text-slate-800">תנאי סף מרכזיים:</div>
                          <ul className="space-y-1 text-slate-700">
                            {assembled.executiveSummary.thresholdConditionsSummary.map((line, i) => (
                              <li key={i}>
                                {i + 1}. {line}
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div>
                          <div className="mb-1 font-extrabold text-slate-800">ערבויות וביטוחים:</div>
                          <ul className="space-y-1 text-slate-700">
                            {assembled.executiveSummary.guaranteesSummary.map((g, i) => (
                              <li key={i}>• {g}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}

                    {previewTab === 'document' && (
                      <div className="space-y-5">
                        {assembled.sections.map((sec) => (
                          <div key={sec.id} className="space-y-2 border-b border-slate-100 pb-4 last:border-0">
                            <div className="text-[11px] font-bold text-blue-700">{sec.partTitle}</div>
                            <h4 className="text-sm font-black text-slate-900">
                              {sec.number}. {sec.title}
                            </h4>
                            {sec.clauses.map((cl) => (
                              <div key={cl.id} className="space-y-1">
                                {cl.title && (
                                  <div className="font-bold text-slate-800">
                                    {cl.number} {cl.title}
                                  </div>
                                )}
                                <p className="text-slate-700">
                                  {cl.segments.map((seg, idx) => (
                                    <span
                                      key={idx}
                                      className={`${seg.highlight ? 'highlight-yellow' : ''} ${
                                        seg.bold ? 'font-bold' : ''
                                      }`}
                                    >
                                      {seg.text}
                                    </span>
                                  ))}
                                </p>
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}

                    {previewTab === 'changes' && (
                      <div className="space-y-2">
                        {assembled.changesFromMaster.map((c, idx) => (
                          <div
                            key={`${c.clauseNumber}-${idx}`}
                            className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-3"
                          >
                            <div className="flex items-center justify-between font-bold text-slate-900">
                              <span>
                                {c.clauseNumber} {c.clauseTitle}
                              </span>
                              <span className="text-[11px] text-slate-500">{c.sectionTitle}</span>
                            </div>
                            <div className="mt-1 flex flex-wrap gap-1.5">
                              {c.dynamicValues.map((val, vIdx) => (
                                <span key={vIdx} className="highlight-yellow text-[11px] font-semibold">
                                  {val.slice(0, 90)}
                                </span>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {previewTab === 'versions' && (
                      <div className="space-y-2">
                        {versions.length === 0 ? (
                          <p className="text-slate-500">
                            עדיין לא נשמרו גרסאות יזומות. לחצו על "שמור גרסה" למעלה כדי לתעד נקודת שמירה.
                          </p>
                        ) : (
                          versions.map((v) => (
                            <div
                              key={v.id}
                              className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5"
                            >
                              <div>
                                <div className="font-bold text-slate-900">
                                  גרסה #{v.versionNumber} — {v.note}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {new Date(v.createdAt).toLocaleString('he-IL')}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => setData(v.snapshot)}
                                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                              >
                                שחזר גרסה
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Wizard Bottom Navigation (hidden while Milestone transition card is shown) */}
            {milestoneBanner === null && (
              <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
                <button
                  type="button"
                  disabled={step === 1}
                  onClick={() => setStep((s) => Math.max(1, s - 1))}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  <ArrowRight className="h-4 w-4" />
                  חזרה
                </button>

                {step < 7 ? (
                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-blue-800 cursor-pointer"
                  >
                    הבא: {STEPS[step].title}
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleDownload('zip')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 cursor-pointer"
                  >
                    <FileArchive className="h-4 w-4" />
                    הורדת חבילת ZIP (5 קבצי Word)
                  </button>
                )}
              </div>
            )}
          </div>
        </section>

        {/* LEFT RAIL: Contextual Legal Tips + Live Step Linter */}
        <aside className="space-y-4 lg:col-span-3">
          <div className="sticky top-20 space-y-4">
            {/* Step Legal Tips */}
            <div className="rounded-2xl border border-blue-100 bg-blue-50/70 p-4 text-xs leading-relaxed text-blue-950">
              <div className="mb-2 flex items-center gap-1.5 font-extrabold text-blue-900">
                <Info className="h-4 w-4 shrink-0 text-blue-700" />
                {tip.heading}
              </div>
              <ul className="space-y-2">
                {tip.bullets.map((b, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Live Step Linter Alerts */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-900">
                  בקרה חיה לשלב {step}
                </span>
                <span className="text-[11px] font-bold text-slate-500">
                  {currentStepFindings.length === 0 ? 'נקי ✓' : `${currentStepFindings.length} הערות`}
                </span>
              </div>

              {currentStepFindings.length === 0 ? (
                <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  לא נמצאו בעיות ניסוח או סתירות בשלב זה.
                </div>
              ) : (
                <div className="space-y-2">
                  {currentStepFindings.map((f) => (
                    <div
                      key={f.id}
                      className={`rounded-xl border p-3 text-xs ${
                        f.severity === 'ERROR'
                          ? 'border-rose-200 bg-rose-50 text-rose-900'
                          : 'border-amber-200 bg-amber-50 text-amber-900'
                      }`}
                    >
                      <div className="font-extrabold">{f.title}</div>
                      <p className="mt-1 text-[11px] leading-relaxed">{f.suggestion}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
