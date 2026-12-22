import { useMemo, useState } from 'react';
import {
  Award,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  MessageSquareText,
  Plus,
  Trash2,
  UserCheck,
} from 'lucide-react';
import type { MunicipalityProfile, TenderRecord } from '../types/tender';
import { assembleTenderDocument } from '../engine/assembler';
import {
  buildAwardLetterDocx,
  buildBidEvaluationDocx,
  buildBidEvaluationXlsx,
  buildClarificationsProtocolDocx,
  buildSingleSupplierDocx,
  type ClarificationQA,
} from '../docx/complementary';
import { downloadDocxBytes, downloadXlsxBytes } from '../docx/generator';

interface ComplementaryWizardsPageProps {
  municipality: MunicipalityProfile;
  tenders: TenderRecord[];
}

type ExtraTab = 'evaluation' | 'award' | 'clarifications' | 'single_supplier';

export function ComplementaryWizardsPage({
  municipality,
  tenders,
}: ComplementaryWizardsPageProps) {
  const [tab, setTab] = useState<ExtraTab>('evaluation');
  const [selectedTenderId, setSelectedTenderId] = useState<string>(tenders[0]?.id ?? '');
  const [busy, setBusy] = useState<string | null>(null);

  // Tab 1: Bid Evaluation
  const [biddersText, setBiddersText] = useState('חברת אלפא שירותים בע״מ\nחברת ביתא פתרונות בע״מ\nקבוצת גמא אחזקות בע״מ');

  // Tab 2: Winner / Non-winner Letter
  const [letterMode, setLetterMode] = useState<'WINNER' | 'LOSER'>('WINNER');
  const [recipientName, setRecipientName] = useState('חברת אלפא שירותים בע״מ');
  const [recipientCompanyId, setRecipientCompanyId] = useState('514000123');
  const [winningAmount, setWinningAmount] = useState('1,850,000');
  const [decisionDate, setDecisionDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [signDeadlineDays, setSignDeadlineDays] = useState(14);
  const [winnerNameForLoser, setWinnerNameForLoser] = useState('חברת אלפא שירותים בע״מ');

  // Tab 3: Clarifications Protocol
  const [protocolNumber, setProtocolNumber] = useState(1);
  const [protocolDate, setProtocolDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [qaItems, setQaItems] = useState<ClarificationQA[]>([
    {
      id: 'qa-1',
      sectionRef: 'פרק 2 — תנאי סף',
      question: 'האם ניתן להציג ניסיון שנצבר בחברת בת בבעלות מלאה של המציע?',
      answer: 'לא. העמידה בתנאי הסף נדרשת מהמציע עצמו כישות משפטית אחת בלבד.',
    },
    {
      id: 'qa-2',
      sectionRef: 'נספח א׳ — הצעת המחיר',
      question: 'האם המחירים בטבלת הרכיבים כוללים הוצאות הובלה וביטוחים?',
      answer: 'כן. כל המחירים המוצעים כוללים את כלל ההוצאות הישירות והעקיפות כמפורט בתנאי המכרז.',
    },
  ]);

  // Tab 4: Single Supplier Notice (Regulation 3(4) Beer Sheva blueprint)
  const [ssNum, setSsNum] = useState('93/2026');
  const [ssSupplier, setSsSupplier] = useState('חב׳ תעצומות תוכניות חינוך בע״מ');
  const [ssTitle, setSsTitle] = useState('הפעלת תוכנית חינוכית ייעודית בבתי הספר העירוניים');
  const [ssAmount, setSsAmount] = useState(420000);
  const [ssJustification, setSsJustification] = useState(
    'הספק הוא בעל הזכויות הבלעדי בישראל במתודולוגיה ובמערכת הממוחשבת הנדרשת, ולאחר בדיקת שוק מקיפה לא נמצא ספק חלופי המסוגל לספק מענה תואם לצורכי הרשות.',
  );
  const [ssDeadlineDate, setSsDeadlineDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });
  const [ssDeadlineTime, setSsDeadlineTime] = useState('12:00');
  const [ssReviewerName, setSsReviewerName] = useState('מנהל/ת האגף המקצועי');
  const [ssReviewerRole, setSsReviewerRole] = useState('ראש אגף חינוך וקהילה');

  const selectedTender = useMemo(
    () => tenders.find((t) => t.id === selectedTenderId) ?? tenders[0] ?? null,
    [tenders, selectedTenderId],
  );

  const assembled = useMemo(
    () => (selectedTender ? assembleTenderDocument(municipality, selectedTender.wizardData) : null),
    [municipality, selectedTender],
  );

  const bidderList = biddersText
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <div className="space-y-6">
      <div>
        <div className="text-xs font-bold text-blue-700">{municipality.officialName}</div>
        <h1 className="text-2xl font-black text-slate-900">אשפים משלימים לניהול המכרז</h1>
        <p className="mt-1 text-sm text-slate-600">
          כלים משלימים המושכים אוטומטית את נתוני המכרזים ופרופיל הרשות — ומפיקים מסמכי Word ו-Excel מוכנים לעבודה.
        </p>
      </div>

      {/* 4 Wizard Selector Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            id: 'evaluation' as const,
            title: 'טופס בדיקת הצעות',
            desc: 'Word + Excel עם מחשבון ניקוד אוטומטי',
            icon: ClipboardCheck,
          },
          {
            id: 'award' as const,
            title: 'מכתב לזוכה / לא זכו',
            desc: 'הודעות רשמיות מוועדת המכרזים',
            icon: Award,
          },
          {
            id: 'clarifications' as const,
            title: 'בקשה ופרוטוקול הבהרות',
            desc: 'פרוטוקול תשובות מחייב לחתימת המציע',
            icon: MessageSquareText,
          },
          {
            id: 'single_supplier' as const,
            title: 'הודעת ספק יחיד',
            desc: 'נוסח תקנה 3(4) + חוות דעת מקצועית',
            icon: UserCheck,
          },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-start rounded-2xl border p-4 text-right transition cursor-pointer ${
                active
                  ? 'border-blue-600 bg-blue-50 text-blue-950 ring-2 ring-blue-100'
                  : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
              }`}
            >
              <Icon className={`h-5 w-5 ${active ? 'text-blue-700' : 'text-slate-400'}`} />
              <div className="mt-2.5 text-sm font-black">{item.title}</div>
              <div className="mt-0.5 text-xs text-slate-600">{item.desc}</div>
            </button>
          );
        })}
      </div>

      {/* Tender Selector (for tabs 1-3) */}
      {tab !== 'single_supplier' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <label htmlFor="extra-tender-select" className="mb-1.5 block text-xs font-extrabold text-slate-700">
            בחר מכרז קיים של {municipality.officialName} למשיכת נתונים אוטומטית:
          </label>
          {tenders.length === 0 ? (
            <p className="text-sm text-amber-700">
              אין עדיין מכרזים לרשות זו — צרו מכרז בלוח המכרזים כדי להשתמש באשף זה.
            </p>
          ) : (
            <select
              id="extra-tender-select"
              value={selectedTender?.id ?? ''}
              onChange={(e) => setSelectedTenderId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-blue-600"
            >
              {tenders.map((t) => (
                <option key={t.id} value={t.id}>
                  מכרז {t.tenderNumber} — {t.title}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {/* Active Wizard Panel */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        {tab !== 'single_supplier' && !assembled && (
          <div className="py-8 text-center text-sm text-slate-600">
            אין עדיין מכרזים לרשות <strong>{municipality.officialName}</strong>. צרו מכרז ראשון
            בלוח המכרזים כדי להפיק טופס בדיקת הצעות, מכתב לזוכה או פרוטוקול הבהרות.
          </div>
        )}

        {/* TAB 1: BID EVALUATION */}
        {tab === 'evaluation' && assembled && (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-black text-slate-900">אשף 1: טופס בדיקת הצעות (Word + Excel)</h2>
              <p className="mt-1 text-sm text-slate-600">
                מושך אוטומטית את {assembled.executiveSummary.thresholdConditionsSummary.length} תנאי הסף ו-{assembled.executiveSummary.evaluationWeightsSummary.length} אמות המידה של מכרז {assembled.tenderNumber}.
              </p>
            </div>

            <div>
              <label htmlFor="bidders-input" className="mb-1 block text-xs font-bold text-slate-700">
                שמות המציעים שהגישו הצעות (מציע אחד בכל שורה)
              </label>
              <textarea
                id="bidders-input"
                rows={4}
                value={biddersText}
                onChange={(e) => setBiddersText(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
              />
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={busy !== null}
                onClick={async () => {
                  setBusy('eval-docx');
                  try {
                    const bytes = await buildBidEvaluationDocx(assembled, bidderList);
                    downloadDocxBytes(bytes, `בדיקת_הצעות_מכרז_${assembled.tenderNumber.replace(/[^\w\u0590-\u05ff-]+/g, '_')}.docx`);
                  } finally {
                    setBusy(null);
                  }
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-800 cursor-pointer"
              >
                <Download className="h-4 w-4" />
                {busy === 'eval-docx' ? 'מפיק...' : 'הורדת טופס בדיקת הצעות (Word)'}
              </button>

              <button
                type="button"
                disabled={busy !== null}
                onClick={() => {
                  setBusy('eval-xlsx');
                  try {
                    const bytes = buildBidEvaluationXlsx(assembled, bidderList);
                    downloadXlsxBytes(bytes, `מחשבון_ניקוד_מכרז_${assembled.tenderNumber.replace(/[^\w\u0590-\u05ff-]+/g, '_')}.xlsx`);
                  } finally {
                    setBusy(null);
                  }
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 cursor-pointer"
              >
                <FileSpreadsheet className="h-4 w-4" />
                הורדת מחשבון ניקוד וצ׳קליסט (Excel .xlsx)
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: WINNER / LOSER LETTERS */}
        {tab === 'award' && assembled && (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-black text-slate-900">אשף 2: מכתב לזוכה / הודעה למציע שלא זכה</h2>
              <p className="mt-1 text-sm text-slate-600">
                מפיק מכתב רשמי ממותג הכולל אוטומטית את דרישות ערבות הביצוע, הביטוחים וזכות העיון בפרוטוקול.
              </p>
            </div>

            <div className="flex gap-2">
              {[
                { id: 'WINNER' as const, label: 'הודעה למציע הזוכה' },
                { id: 'LOSER' as const, label: 'הודעה למציע שלא זכה' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setLetterMode(m.id)}
                  className={`rounded-xl border px-4 py-2 text-xs font-bold cursor-pointer ${
                    letterMode === m.id
                      ? 'border-blue-600 bg-blue-50 text-blue-900'
                      : 'border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">שם המציע הנמען</label>
                <input
                  type="text"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">ח.פ. / ע.מ.</label>
                <input
                  type="text"
                  value={recipientCompanyId}
                  onChange={(e) => setRecipientCompanyId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">תאריך החלטת ועדת המכרזים</label>
                <input
                  type="date"
                  value={decisionDate}
                  onChange={(e) => setDecisionDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              {letterMode === 'WINNER' ? (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">סכום הזכייה (ש״ח)</label>
                    <input
                      type="text"
                      value={winningAmount}
                      onChange={(e) => setWinningAmount(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      ימים להמצאת חוזה חתום, ערבות ביצוע וביטוחים
                    </label>
                    <input
                      type="number"
                      min={5}
                      max={60}
                      value={signDeadlineDays}
                      onChange={(e) => setSignDeadlineDays(Number(e.target.value) || 14)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">שם המציע שזכה במכרז</label>
                  <input
                    type="text"
                    value={winnerNameForLoser}
                    onChange={(e) => setWinnerNameForLoser(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={busy !== null || qaItems.length === 0}
              onClick={async () => {
                setBusy('award-docx');
                try {
                  const bytes = await buildAwardLetterDocx(assembled, {
                    mode: letterMode,
                    recipientName,
                    recipientCompanyId,
                    winningAmountNis: winningAmount,
                    decisionDate,
                    contractSignDeadlineDays: signDeadlineDays,
                    winnerNameForLoserNotice: winnerNameForLoser,
                  });
                  downloadDocxBytes(
                    bytes,
                    `${letterMode === 'WINNER' ? 'מכתב_זכיה' : 'הודעה_למציע'}_${assembled.tenderNumber.replace(/[^\w\u0590-\u05ff-]+/g, '_')}.docx`,
                  );
                } finally {
                  setBusy(null);
                }
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-800 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              {busy === 'award-docx' ? 'מפיק...' : 'הורדת מכתב רשמי (Word .docx)'}
            </button>
          </div>
        )}

        {/* TAB 3: CLARIFICATIONS PROTOCOL */}
        {tab === 'clarifications' && assembled && (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-black text-slate-900">אשף 3: פרוטוקול שאלות ותשובות הבהרה</h2>
              <p className="mt-1 text-sm text-slate-600">
                מייצר פרוטוקול הבהרות מסודר במבנה העירוני כולל שורת חתימה ואישור מציע לצירוף למעטפת ההצעה.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">מספר פרוטוקול הבהרות</label>
                <input
                  type="number"
                  min={1}
                  value={protocolNumber}
                  onChange={(e) => setProtocolNumber(Number(e.target.value) || 1)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">תאריך פרסום הפרוטוקול</label>
                <input
                  type="date"
                  value={protocolDate}
                  onChange={(e) => setProtocolDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="space-y-3">
              {qaItems.map((qa, idx) => (
                <div key={qa.id} className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-slate-700">שאלה #{idx + 1}</span>
                    <button
                      type="button"
                      aria-label={`הסר שאלה ${idx + 1}`}
                      onClick={() => setQaItems((prev) => prev.filter((x) => x.id !== qa.id))}
                      className="text-xs font-semibold text-rose-600 hover:text-rose-800 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="הפניה לסעיף (למשל פרק 2.4)"
                    value={qa.sectionRef}
                    onChange={(e) =>
                      setQaItems((p) =>
                        p.map((x) => (x.id === qa.id ? { ...x, sectionRef: e.target.value } : x)),
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                  />
                  <textarea
                    rows={2}
                    placeholder="נוסח שאלת המציע"
                    value={qa.question}
                    onChange={(e) =>
                      setQaItems((p) =>
                        p.map((x) => (x.id === qa.id ? { ...x, question: e.target.value } : x)),
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                  />
                  <textarea
                    rows={2}
                    placeholder="תשובת הרשות המחייבת"
                    value={qa.answer}
                    onChange={(e) =>
                      setQaItems((p) =>
                        p.map((x) => (x.id === qa.id ? { ...x, answer: e.target.value } : x)),
                      )
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                  />
                </div>
              ))}

              <button
                type="button"
                onClick={() =>
                  setQaItems((p) => [
                    ...p,
                    { id: `qa-${Date.now()}`, sectionRef: '', question: '', answer: '' },
                  ])
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-blue-300 bg-blue-50 px-3.5 py-2 text-xs font-bold text-blue-800 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                הוספת שאלת הבהרה
              </button>
            </div>

            <button
              type="button"
              disabled={busy !== null || qaItems.length === 0}
              onClick={async () => {
                setBusy('clar-docx');
                try {
                  const bytes = await buildClarificationsProtocolDocx(
                    assembled,
                    protocolNumber,
                    protocolDate,
                    qaItems,
                  );
                  downloadDocxBytes(
                    bytes,
                    `פרוטוקול_הבהרות_${protocolNumber}_מכרז_${assembled.tenderNumber.replace(/[^\w\u0590-\u05ff-]+/g, '_')}.docx`,
                  );
                } finally {
                  setBusy(null);
                }
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-800 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              {busy === 'clar-docx' ? 'מפיק...' : 'הורדת פרוטוקול הבהרות (Word .docx)'}
            </button>
          </div>
        )}

        {/* TAB 4: SINGLE SUPPLIER NOTICE */}
        {tab === 'single_supplier' && (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-black text-slate-900">
                אשף 4: הודעה על כוונה להתקשר עם ספק יחיד (תקנה 3(4))
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                בנוי לפי נוסח תקנה 3(4) לתקנות העיריות (מכרזים), התשמ״ח-1987, הכולל חוות דעת מקצועית וחלון להגשת השגות.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">מספר הליך ספק יחיד</label>
                <input
                  type="text"
                  value={ssNum}
                  onChange={(e) => setSsNum(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">שם הספק היחיד</label>
                <input
                  type="text"
                  value={ssSupplier}
                  onChange={(e) => setSsSupplier(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-bold text-slate-700">מהות השירות / הטובין</label>
                <input
                  type="text"
                  value={ssTitle}
                  onChange={(e) => setSsTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">היקף כספי מוערך (ש״ח)</label>
                <input
                  type="number"
                  value={ssAmount}
                  onChange={(e) => setSsAmount(Number(e.target.value) || 0)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">מועד אחרון להשגות</label>
                  <input
                    type="date"
                    value={ssDeadlineDate}
                    onChange={(e) => setSsDeadlineDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">שעה</label>
                  <input
                    type="time"
                    value={ssDeadlineTime}
                    onChange={(e) => setSsDeadlineTime(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">שם הגורם המקצועי המאשר</label>
                <input
                  type="text"
                  value={ssReviewerName}
                  onChange={(e) => setSsReviewerName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">תפקיד הגורם המקצועי</label>
                <input
                  type="text"
                  value={ssReviewerRole}
                  onChange={(e) => setSsReviewerRole(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  תמצית חוות הדעת המקצועית (נימוק לבלעדיות הספק)
                </label>
                <textarea
                  rows={4}
                  value={ssJustification}
                  onChange={(e) => setSsJustification(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={busy !== null || qaItems.length === 0}
              onClick={async () => {
                setBusy('ss-docx');
                try {
                  const bytes = await buildSingleSupplierDocx(municipality, {
                    procedureNumber: ssNum,
                    supplierName: ssSupplier,
                    serviceTitle: ssTitle,
                    estimatedAmountNis: ssAmount,
                    professionalJustification: ssJustification,
                    objectionDeadlineDate: ssDeadlineDate,
                    objectionDeadlineTime: ssDeadlineTime,
                    professionalReviewerName: ssReviewerName,
                    professionalReviewerRole: ssReviewerRole,
                  });
                  downloadDocxBytes(
                    bytes,
                    `הודעת_ספק_יחיד_${ssNum.replace(/[^\w\u0590-\u05ff-]+/g, '_')}.docx`,
                  );
                } finally {
                  setBusy(null);
                }
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-800 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              {busy === 'ss-docx' ? 'מפיק...' : 'הורדת הודעת ספק יחיד (Word .docx)'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
