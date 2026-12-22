import {
  Building2,
  Cloud,
  FilePlus2,
  HardDrive,
  Home,
  LayoutDashboard,
  Scale,
  Settings2,
  Wrench,
} from 'lucide-react';
import type { MunicipalityProfile } from '../types/tender';
import type { StorageBackendMode } from '../api/client';

export type AppView = 'landing' | 'dashboard' | 'municipality' | 'wizard' | 'extras';

interface AppShellProps {
  activeView: AppView;
  municipalities: MunicipalityProfile[];
  activeMunicipality: MunicipalityProfile;
  storageMode: StorageBackendMode;
  onSelectMunicipality: (id: string) => void;
  onNavigate: (view: AppView) => void;
  onCreateNewTender: () => void;
  children: React.ReactNode;
}

export function AppShell({
  activeView,
  municipalities,
  activeMunicipality,
  storageMode,
  onSelectMunicipality,
  onNavigate,
  onCreateNewTender,
  children,
}: AppShellProps) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          {/* Brand + Nav */}
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="flex items-center gap-2.5 text-right cursor-pointer"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 to-blue-700 text-white shadow-sm">
                <Scale className="h-5 w-5" />
              </div>
              <div>
                <div className="text-lg font-black leading-none text-slate-900">מכרזית</div>
                <div className="mt-0.5 text-[11px] font-medium text-slate-500">
                  סביבת עריכת מכרזים
                </div>
              </div>
            </button>

            <nav className="hidden items-center gap-1 md:flex">
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition cursor-pointer ${
                  activeView === 'dashboard'
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <LayoutDashboard className="h-4 w-4" />
                לוח מכרזים
              </button>
              <button
                type="button"
                onClick={() => onNavigate('extras')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition cursor-pointer ${
                  activeView === 'extras'
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Wrench className="h-4 w-4" />
                אשפים משלימים
              </button>
              <button
                type="button"
                onClick={() => onNavigate('municipality')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition cursor-pointer ${
                  activeView === 'municipality'
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Settings2 className="h-4 w-4" />
                פרופיל רשות
              </button>
              <button
                type="button"
                onClick={() => onNavigate('landing')}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
              >
                <Home className="h-4 w-4" />
                דף הבית
              </button>
            </nav>
          </div>

          {/* Right Controls: Municipality Switcher + New Tender + Storage Status */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5">
              <Building2 className="h-4 w-4 shrink-0 text-blue-700" />
              <label htmlFor="muni-switcher" className="sr-only">
                בחירת רשות מקומית פעילה
              </label>
              <select
                id="muni-switcher"
                value={activeMunicipality.id}
                onChange={(e) => onSelectMunicipality(e.target.value)}
                className="bg-transparent text-xs font-bold text-slate-800 outline-none sm:text-sm cursor-pointer"
              >
                {municipalities.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.officialName}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={onCreateNewTender}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-blue-800 sm:text-sm cursor-pointer"
            >
              <FilePlus2 className="h-4 w-4" />
              מכרז חדש
            </button>

            <span
              title={
                storageMode === 'cloud_d1'
                  ? 'שמירה פעילה במסד הנתונים בענן (Cloudflare D1)'
                  : 'מצב מקומי בדפדפן'
              }
              className={`hidden items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold lg:inline-flex ${
                storageMode === 'cloud_d1'
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                  : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
              }`}
            >
              {storageMode === 'cloud_d1' ? (
                <>
                  <Cloud className="h-3.5 w-3.5" />
                  שמור בענן D1
                </>
              ) : (
                <>
                  <HardDrive className="h-3.5 w-3.5" />
                  מצב מקומי
                </>
              )}
            </span>
          </div>
        </div>

        {/* Mobile Nav Bar */}
        <div className="flex items-center justify-around border-t border-slate-100 bg-slate-50/70 px-2 py-1.5 md:hidden">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
              activeView === 'dashboard' ? 'bg-blue-100 text-blue-800' : 'text-slate-600'
            }`}
          >
            לוח מכרזים
          </button>
          <button
            type="button"
            onClick={() => onNavigate('extras')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
              activeView === 'extras' ? 'bg-blue-100 text-blue-800' : 'text-slate-600'
            }`}
          >
            אשפים משלימים
          </button>
          <button
            type="button"
            onClick={() => onNavigate('municipality')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
              activeView === 'municipality' ? 'bg-blue-100 text-blue-800' : 'text-slate-600'
            }`}
          >
            פרופיל רשות
          </button>
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-500"
          >
            דף הבית
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}
