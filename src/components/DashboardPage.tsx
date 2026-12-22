import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  FilePlus2,
  FileText,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  STATUS_LABELS,
  type MunicipalityProfile,
  type TenderCategory,
  type TenderRecord,
  type TenderStatus,
} from '../types/tender';
import { assembleTenderDocument } from '../engine/assembler';
import { buildTenderDocx, downloadDocxBytes } from '../docx/generator';

interface DashboardPageProps {
  municipality: MunicipalityProfile;
  tenders: TenderRecord[];
  loading: boolean;
  onOpenWizard: (tenderId: string) => void;
  onCreateTender: (category: TenderCategory, tenderNumber: string) => Promise<void>;
  onDuplicateTender: (tenderId: string) => Promise<void>;
  onDeleteTender: (tenderId: string) => Promise<void>;
  onChangeStatus: (tender: TenderRecord, status: TenderStatus) => Promise<void>;
}

const STATUS_BADGE: Record<TenderStatus, string> = {
  DRAFT: 'bg-slate-100 text-slate-700 ring-slate-200',
  LEGAL_REVIEW: 'bg-amber-50 text-amber-800 ring-amber-200',
  READY: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
};

export function DashboardPage({
  municipality,
  tenders,
  loading,
  onOpenWizard,
  onCreateTender,
  onDuplicateTender,
  onDeleteTender,
  onChangeStatus,
}: DashboardPageProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | TenderStatus>('ALL');
  const [showNewModal, setShowNewModal] = useState(false);
  const [newCategory, setNewCategory] = useState<TenderCategory>('SERVICES');
  const [newNumber, setNewNumber] = useState(() => `${Math.floor(20 + Math.random() * 70)}/2026`);
  const [creating, setCreating] = useState(false);
  const [exportingId, setExportingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tenders.filter((t) => {
      if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.tenderNumber.toLowerCase().includes(q) ||
        CATEGORY_LABELS[t.category].toLowerCase().includes(q)
      );
    });
  }, [tenders, search, statusFilter]);

  const stats = useMemo(
    () => ({
      total: tenders.length,
      draft: tenders.filter((t) => t.status === 'DRAFT').length,
      review: tenders.filter((t) => t.status === 'LEGAL_REVIEW').length,
      ready: tenders.filter((t) => t.status === 'READY').length,
    }),
    [tenders],
  );

  async function handleQuickExport(tender: TenderRecord) {
    setExportingId(tender.id);
    try {
      const assembled = assembleTenderDocument(municipality, tender.wizardData);
      const bytes = await buildTenderDocx(assembled, {
        highlightChanges: tender.wizardData.review.highlightChangesInDocx,
      });
      const safeNum = tender.tenderNumber.replace(/[^\w\u0590-\u05ff-]+/g, '-');
      downloadDocxBytes(bytes, `מכרז-${safeNum}-מכרזית.docx`);
    } finally {
      setExportingId(null);
    }
  }

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      await onCreateTender(newCategory, newNumber.trim() || '25/2026');
      setShowNewModal(false);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-bold text-blue-700">{municipality.officialName}</div>
          <h1 className="text-2xl font-black text-slate-900">לוח ניהול מכרזים</h1>
          <p className="mt-0.5 text-sm text-slate-600">
            עריכה, בקרה משפטית והפקת חוברות Word נגישות לפי תבנית-העל האחידה.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setNewNumber(`${Math.floor(20 + Math.random() * 75)}/2026`);
            setShowNewModal(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-800 cursor-pointer"
        >
          <FilePlus2 className="h-4 w-4" />
          יצירת מכרז חדש
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'סה״כ מכרזים ברשות', value: stats.total, tone: 'text-slate-900' },
          { label: 'טיוטות בעבודה', value: stats.draft, tone: 'text-blue-700' },
          { label: 'לבדיקת יועמ״ש', value: stats.review, tone: 'text-amber-700' },
          { label: 'מוכנים לפרסום', value: stats.ready, tone: 'text-emerald-700' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
          >
            <div className="text-xs font-semibold text-slate-500">{kpi.label}</div>
            <div className={`mt-1 text-2xl font-black ${kpi.tone}`}>{kpi.value}</div>
          </div>
        ))}
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="חיפוש לפי שם מכרז, מספר מכרז או קטגוריה..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-9 pl-3 text-sm outline-none focus:border-blue-500 focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['ALL', 'DRAFT', 'LEGAL_REVIEW', 'READY'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                statusFilter === st
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st === 'ALL' ? 'הכל' : STATUS_LABELS[st]}
            </button>
          ))}
        </div>
      </div>

      {/* Tender List */}
      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          טוען מכרזים...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <FileText className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-base font-bold text-slate-800">אין מכרזים תואמים לתצוגה</h3>
          <p className="mt-1 text-sm text-slate-500">
            התחילו ליצור מכרז חדש באמצעות אשף 7 השלבים המובנה.
          </p>
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-sm font-bold text-white hover:bg-blue-800 cursor-pointer"
          >
            <FilePlus2 className="h-4 w-4" />
            יצירת מכרז ראשון
          </button>
        </div>
      ) : (
        <div className="grid gap-4">
          {filtered.map((tender) => {
            const assembled = assembleTenderDocument(municipality, tender.wizardData);
            const linter = assembled.linterReport;
            return (
              <div
                key={tender.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-blue-200 hover:shadow-md md:flex-row md:items-center"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-extrabold text-blue-800">
                      מכרז {tender.tenderNumber}
                    </span>
                    <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                      {CATEGORY_LABELS[tender.category]}
                    </span>
                    <select
                      aria-label="סטטוס מכרז"
                      value={tender.status}
                      onChange={(e) =>
                        onChangeStatus(tender, e.target.value as TenderStatus)
                      }
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 outline-none cursor-pointer ${STATUS_BADGE[tender.status]}`}
                    >
                      <option value="DRAFT">{STATUS_LABELS.DRAFT}</option>
                      <option value="LEGAL_REVIEW">{STATUS_LABELS.LEGAL_REVIEW}</option>
                      <option value="READY">{STATUS_LABELS.READY}</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenWizard(tender.id)}
                    className="block text-right text-lg font-extrabold text-slate-900 hover:text-blue-700 cursor-pointer"
                  >
                    {tender.title}
                  </button>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                    <span>שלב נוכחי: {tender.currentStep} מתוך 7</span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1 font-semibold">
                      {linter.errorCount > 0 ? (
                        <>
                          <AlertTriangle className="h-3.5 w-3.5 text-rose-600" />
                          <span className="text-rose-700">
                            {linter.errorCount} שגיאות חוסמות (ציון {linter.score}/100)
                          </span>
                        </>
                      ) : linter.warningCount > 0 ? (
                        <>
                          <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                          <span className="text-amber-700">
                            {linter.warningCount} אזהרות לבדיקה (ציון {linter.score}/100)
                          </span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                          <span className="text-emerald-700">
                            עבר בקרה משפטית (ציון 100/100)
                          </span>
                        </>
                      )}
                    </span>
                    <span>•</span>
                    <span>
                      עודכן: {new Date(tender.updatedAt).toLocaleDateString('he-IL')}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenWizard(tender.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white transition hover:bg-blue-700 cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    עריכה באשף
                  </button>

                  <button
                    type="button"
                    disabled={exportingId === tender.id}
                    onClick={() => handleQuickExport(tender)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-bold text-blue-800 transition hover:bg-blue-100 disabled:opacity-50 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {exportingId === tender.id ? 'מפיק...' : 'Word'}
                  </button>

                  <button
                    type="button"
                    title="שכפול מכרז"
                    onClick={() => onDuplicateTender(tender.id)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    שכפול
                  </button>

                  <button
                    type="button"
                    title="מחיקת מכרז"
                    onClick={() => {
                      if (window.confirm(`למחוק את מכרז ${tender.tenderNumber}?`)) {
                        void onDeleteTender(tender.id);
                      }
                    }}
                    className="inline-flex items-center justify-center rounded-xl border border-rose-200 bg-white p-2 text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create New Tender Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <h2 className="text-xl font-black text-slate-900">יצירת מכרז חדש</h2>
            <p className="mt-1 text-sm text-slate-600">
              בחר את סוג המכרז — האשף יטען את הסעיפים, תנאי הסף ונספחי הביטוח המתאימים אוטומטית.
            </p>

            <form onSubmit={handleCreateSubmit} className="mt-5 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">מספר מכרז</label>
                <input
                  type="text"
                  required
                  value={newNumber}
                  onChange={(e) => setNewNumber(e.target.value)}
                  placeholder="למשל: 25/2026"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-bold text-slate-700">קטגוריית מכרז</label>
                <div className="grid grid-cols-2 gap-2.5">
                  {(['SERVICES', 'WORKS', 'GOODS', 'FRAMEWORK'] as TenderCategory[]).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setNewCategory(cat)}
                      className={`flex items-center justify-between rounded-xl border p-3 text-right text-sm font-bold transition cursor-pointer ${
                        newCategory === cat
                          ? 'border-blue-600 bg-blue-50 text-blue-900 ring-2 ring-blue-100'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span>{CATEGORY_LABELS[cat]}</span>
                      {newCategory === cat && (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-600" />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  ביטול
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-xl bg-blue-700 px-5 py-2 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
                >
                  {creating ? 'יוצר מכרז...' : 'התחל באשף 7 השלבים ←'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
