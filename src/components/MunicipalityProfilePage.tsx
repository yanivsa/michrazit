import { useEffect, useState } from 'react';
import { Building2, CheckCircle2, ImagePlus, Plus, Save, Trash2 } from 'lucide-react';
import type { AuthorityType, MunicipalityProfile } from '../types/tender';

interface MunicipalityProfilePageProps {
  municipality: MunicipalityProfile;
  onSave: (id: string, data: Partial<MunicipalityProfile>) => Promise<void>;
  onCreateNew: (data: Omit<MunicipalityProfile, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
}

const AUTHORITY_TYPES: AuthorityType[] = [
  'עירייה',
  'מועצה מקומית',
  'מועצה אזורית',
  'תאגיד עירוני',
];

const BLANK_NEW_MUNI: Omit<MunicipalityProfile, 'id' | 'createdAt' | 'updatedAt'> = {
  officialName: '',
  authorityType: 'עירייה',
  logoDataUrl: undefined,
  address: '',
  tenderBoxLocation: '',
  committeeName: 'ועדת המכרזים העירונית',
  departmentName: 'מחלקת התקשרויות וביטוח',
  legalAdvisorTitle: 'היועץ המשפטי לרשות',
  contactPhone: '',
  contactEmail: '',
  accessibilityEmail: '',
  officeHours: 'ימים א׳, ב׳, ג׳, ה׳ בין השעות 08:30–12:30',
  onlinePaymentUrl: '',
  defaultDocumentFeeNis: 300,
  website: '',
  defaultCourtCity: '',
};

export function MunicipalityProfilePage({
  municipality,
  onSave,
  onCreateNew,
}: MunicipalityProfilePageProps) {
  const [mode, setMode] = useState<'edit' | 'create'>('edit');
  const [form, setForm] = useState<Omit<MunicipalityProfile, 'id' | 'createdAt' | 'updatedAt'>>({
    officialName: municipality.officialName,
    authorityType: municipality.authorityType,
    logoDataUrl: municipality.logoDataUrl,
    address: municipality.address,
    tenderBoxLocation: municipality.tenderBoxLocation,
    committeeName: municipality.committeeName,
    departmentName: municipality.departmentName,
    legalAdvisorTitle: municipality.legalAdvisorTitle,
    contactPhone: municipality.contactPhone,
    contactEmail: municipality.contactEmail,
    accessibilityEmail: municipality.accessibilityEmail,
    officeHours: municipality.officeHours,
    onlinePaymentUrl: municipality.onlinePaymentUrl,
    defaultDocumentFeeNis: municipality.defaultDocumentFeeNis,
    website: municipality.website,
    defaultCourtCity: municipality.defaultCourtCity,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState<string | null>(null);

  useEffect(() => {
    if (mode === 'edit') {
      setForm({
        officialName: municipality.officialName,
        authorityType: municipality.authorityType,
        logoDataUrl: municipality.logoDataUrl,
        address: municipality.address,
        tenderBoxLocation: municipality.tenderBoxLocation,
        committeeName: municipality.committeeName,
        departmentName: municipality.departmentName,
        legalAdvisorTitle: municipality.legalAdvisorTitle,
        contactPhone: municipality.contactPhone,
        contactEmail: municipality.contactEmail,
        accessibilityEmail: municipality.accessibilityEmail,
        officeHours: municipality.officeHours,
        onlinePaymentUrl: municipality.onlinePaymentUrl,
        defaultDocumentFeeNis: municipality.defaultDocumentFeeNis,
        website: municipality.website,
        defaultCourtCity: municipality.defaultCourtCity,
      });
    }
  }, [municipality, mode]);

  function handleLogoUpload(file: File | null) {
    if (!file) return;
    if (!/^image\/(png|jpeg|jpg)$/i.test(file.type)) {
      setError('יש להעלות קובץ תמונה בפורמט PNG או JPG בלבד (לתמיכה מלאה ב-Word).');
      return;
    }
    if (file.size > 450 * 1024) {
      setError('גודל הלוגו חורג מ-450KB. יש להקטין את התמונה ולנסות שוב.');
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, logoDataUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedToast(null);
    if (!form.officialName.trim() || !form.tenderBoxLocation.trim()) {
      setError('שם הרשות ומיקום תיבת המכרזים הם שדות חובה.');
      return;
    }
    setSaving(true);
    try {
      if (mode === 'create') {
        await onCreateNew(form);
        setMode('edit');
        setSavedToast('רשות מקומית חדשה נוצרה והוגדרה כפעילה!');
      } else {
        await onSave(municipality.id, form);
        setSavedToast('פרטי הרשות נשמרו בהצלחה ויעודכנו בכל המכרזים המופקים.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'שגיאה בשמירת פרטי הרשות');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900">
            {mode === 'create' ? 'הוספת רשות מקומית חדשה' : 'פרופיל רשות מקומית'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            כל פרט שמוגדר כאן משובץ אוטומטית בשער המכרז, בטופס ההצעה, בערבויות ובחוזה — ללא צורך
            בהקלדה חוזרת.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {mode === 'edit' ? (
            <button
              type="button"
              onClick={() => {
                setMode('create');
                setForm({ ...BLANK_NEW_MUNI });
                setError(null);
                setSavedToast(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-bold text-blue-800 transition hover:bg-blue-100 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              הוספת רשות חדשה למערכת
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMode('edit');
                setError(null);
              }}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              חזרה לעריכת {municipality.officialName}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          {error}
        </div>
      )}

      {savedToast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800">
          <CheckCircle2 className="h-4 w-4" />
          {savedToast}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="grid gap-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:grid-cols-12"
      >
        {/* Logo Column */}
        <div className="lg:col-span-4">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center">
            <div className="mx-auto flex h-28 w-28 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-inner">
              {form.logoDataUrl ? (
                <img
                  src={form.logoDataUrl}
                  alt={`סמל ${form.officialName || 'הרשות'}`}
                  className="h-full w-full object-contain p-2"
                />
              ) : (
                <Building2 className="h-12 w-12 text-slate-300" />
              )}
            </div>
            <h3 className="mt-3 text-sm font-bold text-slate-800">סמל הרשות (לשער ה-Word)</h3>
            <p className="mt-1 text-xs text-slate-500">
              PNG או JPG עד 450KB. מוטמע עם טקסט חלופי (Alt Text) נגיש.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <label
                htmlFor="muni-logo-upload"
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-blue-800 cursor-pointer"
              >
                <ImagePlus className="h-4 w-4" />
                העלאת סמל
              </label>
              <input
                id="muni-logo-upload"
                type="file"
                accept="image/png,image/jpeg"
                className="sr-only"
                onChange={(e) => handleLogoUpload(e.target.files?.[0] ?? null)}
              />
              {form.logoDataUrl && (
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, logoDataUrl: undefined }))}
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  הסר
                </button>
              )}
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/70 p-4 text-xs leading-relaxed text-blue-900">
            <div className="font-bold">הפרדת רשויות ואפס זליגה</div>
            <p className="mt-1">
              כל מכרז שתפיקו תחת רשות זו יישמר בבידוד מלא ויופק אך ורק עם פרטי הרשות, ועדת
              המכרזים, הכתובת והסמל שהוגדרו כאן.
            </p>
          </div>
        </div>

        {/* Fields Column */}
        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-8">
          <div className="sm:col-span-1">
            <label htmlFor="muni-official-name" className="mb-1 block text-xs font-bold text-slate-700">
              שם רשמי של הרשות *
            </label>
            <input
              id="muni-official-name"
              type="text"
              required
              placeholder="למשל: עיריית אשדוד / מועצה מקומית להבים"
              value={form.officialName}
              onChange={(e) => setForm({ ...form, officialName: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="sm:col-span-1">
            <label htmlFor="muni-authority-type" className="mb-1 block text-xs font-bold text-slate-700">סוג רשות</label>
            <select
              id="muni-authority-type"
              value={form.authorityType}
              onChange={(e) =>
                setForm({ ...form, authorityType: e.target.value as AuthorityType })
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            >
              {AUTHORITY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="muni-address" className="mb-1 block text-xs font-bold text-slate-700">
              כתובת בניין הרשות *
            </label>
            <input
              id="muni-address"
              type="text"
              required
              placeholder="רחוב, מספר בית, עיר"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="muni-tender-box" className="mb-1 block text-xs font-bold text-slate-700">
              מיקום מדויק של תיבת המכרזים *
            </label>
            <input
              id="muni-tender-box"
              type="text"
              required
              placeholder="בניין העירייה, קומת קרקע, חדר 105 — תיבת המכרזים"
              value={form.tenderBoxLocation}
              onChange={(e) => setForm({ ...form, tenderBoxLocation: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label htmlFor="muni-committee" className="mb-1 block text-xs font-bold text-slate-700">
              שם ועדת המכרזים
            </label>
            <input
              id="muni-committee"
              type="text"
              value={form.committeeName}
              onChange={(e) => setForm({ ...form, committeeName: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label htmlFor="muni-department" className="mb-1 block text-xs font-bold text-slate-700">
              שם המחלקה המטפלת
            </label>
            <input
              id="muni-department"
              type="text"
              value={form.departmentName}
              onChange={(e) => setForm({ ...form, departmentName: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label htmlFor="muni-legal-advisor" className="mb-1 block text-xs font-bold text-slate-700">
              תואר היועץ המשפטי
            </label>
            <input
              id="muni-legal-advisor"
              type="text"
              value={form.legalAdvisorTitle}
              onChange={(e) => setForm({ ...form, legalAdvisorTitle: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label htmlFor="muni-court-city" className="mb-1 block text-xs font-bold text-slate-700">
              עיר סמכות שיפוט מקומית (בחוזה)
            </label>
            <input
              id="muni-court-city"
              type="text"
              placeholder="למשל: תל אביב / חיפה / נצרת / אשקלון"
              value={form.defaultCourtCity}
              onChange={(e) => setForm({ ...form, defaultCourtCity: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label htmlFor="muni-email" className="mb-1 block text-xs font-bold text-slate-700">
              דוא״ל לשאלות הבהרה
            </label>
            <input
              id="muni-email"
              type="email"
              dir="ltr"
              placeholder="tenders@muni.gov.il"
              value={form.contactEmail}
              onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-left text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label htmlFor="muni-phone" className="mb-1 block text-xs font-bold text-slate-700">טלפון מחלקה</label>
            <input
              id="muni-phone"
              type="text"
              dir="ltr"
              placeholder="03-5551234"
              value={form.contactPhone}
              onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-left text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label htmlFor="muni-accessibility-email" className="mb-1 block text-xs font-bold text-slate-700">
              דוא״ל פניות נגישות
            </label>
            <input
              id="muni-accessibility-email"
              type="email"
              dir="ltr"
              placeholder="negishut@muni.gov.il"
              value={form.accessibilityEmail}
              onChange={(e) => setForm({ ...form, accessibilityEmail: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-left text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label htmlFor="muni-office-hours" className="mb-1 block text-xs font-bold text-slate-700">
              שעות קבלת קהל במחלקה
            </label>
            <input
              id="muni-office-hours"
              type="text"
              placeholder="ימים א׳, ב׳, ג׳, ה׳ בין השעות 08:30–12:30"
              value={form.officeHours}
              onChange={(e) => setForm({ ...form, officeHours: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label htmlFor="muni-payment-url" className="mb-1 block text-xs font-bold text-slate-700">
              קישור לתשלום מקוון (רכישת מסמכי מכרז)
            </label>
            <input
              id="muni-payment-url"
              type="url"
              dir="ltr"
              placeholder="https://payments.muni.gov.il/tenders"
              value={form.onlinePaymentUrl}
              onChange={(e) => setForm({ ...form, onlinePaymentUrl: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-left text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label htmlFor="muni-default-fee" className="mb-1 block text-xs font-bold text-slate-700">
              עלות רכישת מסמכים ברירת מחדל (ש״ח)
            </label>
            <input
              id="muni-default-fee"
              type="number"
              min={0}
              step={50}
              value={form.defaultDocumentFeeNis}
              onChange={(e) => setForm({ ...form, defaultDocumentFeeNis: Number(e.target.value) || 0 })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="muni-website" className="mb-1 block text-xs font-bold text-slate-700">
              כתובת עמוד המכרזים באתר הרשות
            </label>
            <input
              id="muni-website"
              type="url"
              dir="ltr"
              placeholder="https://www.muni.gov.il/tenders"
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-left text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="flex justify-end pt-2 sm:col-span-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
            >
              <Save className="h-4 w-4" />
              {saving
                ? 'שומר...'
                : mode === 'create'
                  ? 'יצירת רשות והפעלתה'
                  : 'שמירת פרופיל הרשות'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
