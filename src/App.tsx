import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  createMunicipality,
  createTender,
  deleteTender,
  duplicateTender,
  fetchMunicipalities,
  fetchTenders,
  getStorageMode,
  saveTender,
  updateMunicipality,
  type StorageBackendMode,
} from './api/client';
import { createDefaultWizardData, SEED_MUNICIPALITIES } from './data/defaults';
import type {
  MunicipalityProfile,
  TenderCategory,
  TenderRecord,
  TenderStatus,
  TenderWizardData,
} from './types/tender';
import { LandingPage } from './components/LandingPage';
import { AppShell, type AppView } from './components/AppShell';
import { DashboardPage } from './components/DashboardPage';
import { MunicipalityProfilePage } from './components/MunicipalityProfilePage';
import { TenderWizard } from './components/TenderWizard';
import { ComplementaryWizardsPage } from './components/ComplementaryWizardsPage';

export function App() {
  const [view, setView] = useState<AppView>('landing');
  const [municipalities, setMunicipalities] = useState<MunicipalityProfile[]>(SEED_MUNICIPALITIES);
  const [activeMuniId, setActiveMuniId] = useState<string>(SEED_MUNICIPALITIES[0].id);
  const [tenders, setTenders] = useState<TenderRecord[]>([]);
  const [activeTenderId, setActiveTenderId] = useState<string | null>(null);
  const [loadingTenders, setLoadingTenders] = useState(false);
  const [storageMode, setStorageMode] = useState<StorageBackendMode>('cloud_d1');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3500);
  }, []);

  const activeMunicipality = useMemo(
    () => municipalities.find((m) => m.id === activeMuniId) ?? municipalities[0],
    [municipalities, activeMuniId],
  );

  const activeTender = useMemo(
    () => tenders.find((t) => t.id === activeTenderId) ?? null,
    [tenders, activeTenderId],
  );

  // Reset scroll to top on top-level view changes
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [view]);

  // Initial load of municipalities
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const list = await fetchMunicipalities();
      if (cancelled) return;
      if (list.length > 0) {
        setMunicipalities(list);
        setActiveMuniId((prev) => (list.some((m) => m.id === prev) ? prev : list[0].id));
      }
      setStorageMode(getStorageMode());
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Load tenders whenever active municipality changes
  const reloadTenders = useCallback(async (muniId: string) => {
    setLoadingTenders(true);
    try {
      const list = await fetchTenders(muniId);
      setTenders(list);
      setStorageMode(getStorageMode());
    } finally {
      setLoadingTenders(false);
    }
  }, []);

  useEffect(() => {
    if (activeMunicipality?.id) {
      void reloadTenders(activeMunicipality.id);
    }
  }, [activeMunicipality?.id, reloadTenders]);

  async function handleCreateTender(category: TenderCategory, tenderNumber: string) {
    const wizardData = createDefaultWizardData(
      category,
      tenderNumber,
      activeMunicipality.defaultDocumentFeeNis ?? 300,
    );
    const created = await createTender({
      municipalityId: activeMunicipality.id,
      wizardData,
      status: 'DRAFT',
      currentStep: 1,
    });
    setTenders((prev) => [created, ...prev]);
    setActiveTenderId(created.id);
    setView('wizard');
    setStorageMode(getStorageMode());
    showToast(`מכרז ${created.tenderNumber} נוצר בהצלחה`);
  }

  async function handleQuickStartFromLanding() {
    setView('dashboard');
    const num = `${Math.floor(20 + Math.random() * 75)}/2026`;
    await handleCreateTender('SERVICES_MAINTENANCE', num);
  }

  async function handleSaveTender(
    tenderId: string,
    wizardData: TenderWizardData,
    currentStep: number,
    status?: TenderStatus,
    saveVersionNote?: string,
  ) {
    const updated = await saveTender(tenderId, {
      municipalityId: activeMunicipality.id,
      wizardData,
      currentStep,
      status,
      saveVersionNote,
    });
    setTenders((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    setStorageMode(getStorageMode());
    if (saveVersionNote) {
      showToast(`נשמרה גרסה חדשה: ${saveVersionNote}`);
    }
    return updated;
  }

  async function handleDuplicateTender(tenderId: string) {
    const dup = await duplicateTender(tenderId);
    setTenders((prev) => [dup, ...prev]);
    showToast(`שוכפל מכרז חדש: ${dup.tenderNumber}`);
  }

  async function handleDeleteTender(tenderId: string) {
    await deleteTender(tenderId);
    setTenders((prev) => prev.filter((t) => t.id !== tenderId));
    if (activeTenderId === tenderId) {
      setActiveTenderId(null);
      setView('dashboard');
    }
    showToast('המכרז נמחק');
  }

  async function handleChangeStatus(tender: TenderRecord, status: TenderStatus) {
    const updated = await saveTender(tender.id, {
      municipalityId: activeMunicipality.id,
      wizardData: tender.wizardData,
      status,
      currentStep: tender.currentStep,
    });
    setTenders((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    showToast('סטטוס המכרז עודכן');
  }

  async function handleSaveMunicipality(id: string, data: Partial<MunicipalityProfile>) {
    const updated = await updateMunicipality(id, data);
    setMunicipalities((prev) => prev.map((m) => (m.id === id ? updated : m)));
    setStorageMode(getStorageMode());
    showToast('פרופיל הרשות עודכן');
  }

  async function handleCreateMunicipality(
    data: Omit<MunicipalityProfile, 'id' | 'createdAt' | 'updatedAt'>,
  ) {
    const created = await createMunicipality(data);
    setMunicipalities((prev) => [...prev, created]);
    setActiveMuniId(created.id);
    setActiveTenderId(null);
    setStorageMode(getStorageMode());
    showToast(`הרשות "${created.officialName}" נוספה למערכת`);
  }

  if (view === 'landing') {
    return (
      <LandingPage
        onEnterApp={() => setView('dashboard')}
        onStartNewTender={() => void handleQuickStartFromLanding()}
      />
    );
  }

  return (
    <AppShell
      activeView={view}
      municipalities={municipalities}
      activeMunicipality={activeMunicipality}
      storageMode={storageMode}
      onSelectMunicipality={(id) => {
        setActiveMuniId(id);
        setActiveTenderId(null);
        if (view === 'wizard') setView('dashboard');
      }}
      onNavigate={(next) => setView(next)}
      onCreateNewTender={() => {
        const num = `${Math.floor(20 + Math.random() * 75)}/2026`;
        void handleCreateTender('SERVICES_MAINTENANCE', num);
      }}
    >
      {toast && (
        <div className="fixed bottom-5 left-5 z-50 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white shadow-xl">
          {toast}
        </div>
      )}

      {view === 'extras' && (
        <ComplementaryWizardsPage municipality={activeMunicipality} tenders={tenders} />
      )}

      {view === 'municipality' && (
        <MunicipalityProfilePage
          municipality={activeMunicipality}
          onSave={handleSaveMunicipality}
          onCreateNew={handleCreateMunicipality}
        />
      )}

      {view === 'dashboard' && (
        <DashboardPage
          municipality={activeMunicipality}
          tenders={tenders}
          loading={loadingTenders}
          onOpenWizard={(id) => {
            setActiveTenderId(id);
            setView('wizard');
          }}
          onCreateTender={handleCreateTender}
          onDuplicateTender={handleDuplicateTender}
          onDeleteTender={handleDeleteTender}
          onChangeStatus={handleChangeStatus}
        />
      )}

      {view === 'wizard' && activeTender && (
        <TenderWizard
          municipality={activeMunicipality}
          tender={activeTender}
          onSave={handleSaveTender}
          onBackToDashboard={() => setView('dashboard')}
        />
      )}

      {view === 'wizard' && !activeTender && (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm text-slate-600">לא נבחר מכרז לעריכה.</p>
          <button
            type="button"
            onClick={() => setView('dashboard')}
            className="mt-3 rounded-xl bg-blue-700 px-4 py-2 text-sm font-bold text-white cursor-pointer"
          >
            חזרה ללוח המכרזים
          </button>
        </div>
      )}
    </AppShell>
  );
}
export default App;
