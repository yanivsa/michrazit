import {
  SEED_MUNICIPALITIES,
  createSeedTenders,
  normalizeMunicipalityProfile,
  normalizeWizardData,
} from '../data/defaults';
import type {
  MunicipalityProfile,
  TenderRecord,
  TenderStatus,
  TenderVersionRecord,
  TenderWizardData,
} from '../types/tender';

const LS_MUNIS_KEY = 'michrazit_municipalities_v1';
const LS_TENDERS_KEY = 'michrazit_tenders_v1';
const LS_VERSIONS_KEY = 'michrazit_versions_v1';

export type StorageBackendMode = 'cloud_d1' | 'local_fallback';

let activeMode: StorageBackendMode = 'cloud_d1';

export function getStorageMode(): StorageBackendMode {
  return activeMode;
}

function loadLocal<T>(key: string, fallback: () => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as T;
  } catch {
    // ignore storage parse error
  }
  const initial = fallback();
  try {
    localStorage.setItem(key, JSON.stringify(initial));
  } catch {
    // ignore quota error
  }
  return initial;
}

function saveLocal<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore
  }
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('API_UNAVAILABLE');
  }
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  activeMode = 'cloud_d1';
  return data;
}

export async function fetchMunicipalities(): Promise<MunicipalityProfile[]> {
  try {
    const res = await apiFetch<{ municipalities: MunicipalityProfile[] }>('/api/municipalities');
    return res.municipalities.map((m) => normalizeMunicipalityProfile(m));
  } catch {
    activeMode = 'local_fallback';
    return loadLocal(LS_MUNIS_KEY, () => SEED_MUNICIPALITIES).map((m) =>
      normalizeMunicipalityProfile(m),
    );
  }
}

export async function createMunicipality(
  input: Omit<MunicipalityProfile, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<MunicipalityProfile> {
  try {
    const res = await apiFetch<{ municipality: MunicipalityProfile }>('/api/municipalities', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.municipality;
  } catch (err) {
    if (err instanceof Error && err.message !== 'API_UNAVAILABLE' && activeMode === 'cloud_d1') {
      throw err;
    }
    activeMode = 'local_fallback';
    const all = loadLocal(LS_MUNIS_KEY, () => SEED_MUNICIPALITIES);
    const now = new Date().toISOString();
    const created: MunicipalityProfile = {
      ...input,
      id: `muni-${Math.random().toString(36).slice(2, 10)}`,
      createdAt: now,
      updatedAt: now,
    };
    saveLocal(LS_MUNIS_KEY, [...all, created]);
    return created;
  }
}

export async function updateMunicipality(
  id: string,
  input: Partial<MunicipalityProfile>,
): Promise<MunicipalityProfile> {
  try {
    const res = await apiFetch<{ municipality: MunicipalityProfile }>(
      `/api/municipalities/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(input),
      },
    );
    return res.municipality;
  } catch (err) {
    if (err instanceof Error && err.message !== 'API_UNAVAILABLE' && activeMode === 'cloud_d1') {
      throw err;
    }
    activeMode = 'local_fallback';
    const all = loadLocal(LS_MUNIS_KEY, () => SEED_MUNICIPALITIES);
    const updatedList = all.map((m) =>
      m.id === id ? { ...m, ...input, updatedAt: new Date().toISOString() } : m,
    );
    saveLocal(LS_MUNIS_KEY, updatedList);
    const found = updatedList.find((m) => m.id === id);
    if (!found) throw new Error('הרשות לא נמצאה');
    return found;
  }
}

export async function fetchTenders(municipalityId: string): Promise<TenderRecord[]> {
  try {
    const res = await apiFetch<{ tenders: TenderRecord[] }>(
      `/api/tenders?municipalityId=${encodeURIComponent(municipalityId)}`,
    );
    return res.tenders.map((t) => ({ ...t, wizardData: normalizeWizardData(t.wizardData) }));
  } catch {
    activeMode = 'local_fallback';
    const all = loadLocal(LS_TENDERS_KEY, () => createSeedTenders());
    return all
      .filter((t) => t.municipalityId === municipalityId)
      .map((t) => ({ ...t, wizardData: normalizeWizardData(t.wizardData) }))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
}

export async function createTender(payload: {
  municipalityId: string;
  wizardData: TenderWizardData;
  status?: TenderStatus;
  currentStep?: number;
}): Promise<TenderRecord> {
  try {
    const res = await apiFetch<{ tender: TenderRecord }>('/api/tenders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.tender;
  } catch (err) {
    if (err instanceof Error && err.message !== 'API_UNAVAILABLE' && activeMode === 'cloud_d1') {
      throw err;
    }
    activeMode = 'local_fallback';
    const all = loadLocal(LS_TENDERS_KEY, () => createSeedTenders());
    const now = new Date().toISOString();
    const created: TenderRecord = {
      id: `tender-${Math.random().toString(36).slice(2, 10)}`,
      municipalityId: payload.municipalityId,
      tenderNumber: payload.wizardData.general.tenderNumber,
      title: payload.wizardData.general.title,
      category: payload.wizardData.general.category,
      procedureType: payload.wizardData.general.procedureType,
      status: payload.status ?? 'DRAFT',
      currentStep: payload.currentStep ?? 1,
      wizardData: payload.wizardData,
      createdAt: now,
      updatedAt: now,
    };
    saveLocal(LS_TENDERS_KEY, [created, ...all]);
    return created;
  }
}

export async function saveTender(
  id: string,
  payload: {
    municipalityId: string;
    wizardData: TenderWizardData;
    status?: TenderStatus;
    currentStep?: number;
    saveVersionNote?: string;
  },
): Promise<TenderRecord> {
  try {
    const res = await apiFetch<{ tender: TenderRecord }>(
      `/api/tenders/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
    );
    return res.tender;
  } catch (err) {
    if (err instanceof Error && err.message !== 'API_UNAVAILABLE' && activeMode === 'cloud_d1') {
      throw err;
    }
    activeMode = 'local_fallback';
    const all = loadLocal(LS_TENDERS_KEY, () => createSeedTenders());
    const now = new Date().toISOString();
    const updatedList = all.map((t) =>
      t.id === id
        ? {
            ...t,
            tenderNumber: payload.wizardData.general.tenderNumber,
            title: payload.wizardData.general.title,
            category: payload.wizardData.general.category,
            procedureType: payload.wizardData.general.procedureType,
            status: payload.status ?? t.status,
            currentStep: payload.currentStep ?? t.currentStep,
            wizardData: payload.wizardData,
            updatedAt: now,
          }
        : t,
    );
    saveLocal(LS_TENDERS_KEY, updatedList);
    if (payload.saveVersionNote) {
      const vers = loadLocal<TenderVersionRecord[]>(LS_VERSIONS_KEY, () => []);
      const count = vers.filter((v) => v.tenderId === id).length;
      saveLocal(LS_VERSIONS_KEY, [
        {
          id: `ver-${id}-${count + 1}`,
          tenderId: id,
          versionNumber: count + 1,
          note: payload.saveVersionNote,
          snapshot: payload.wizardData,
          createdAt: now,
        },
        ...vers,
      ]);
    }
    const found = updatedList.find((t) => t.id === id);
    if (!found) throw new Error('המכרז לא נמצא');
    return found;
  }
}

export async function duplicateTender(id: string): Promise<TenderRecord> {
  try {
    const res = await apiFetch<{ tender: TenderRecord }>(
      `/api/tenders/${encodeURIComponent(id)}/duplicate`,
      { method: 'POST' },
    );
    return res.tender;
  } catch (err) {
    if (err instanceof Error && err.message !== 'API_UNAVAILABLE' && activeMode === 'cloud_d1') {
      throw err;
    }
    activeMode = 'local_fallback';
    const all = loadLocal(LS_TENDERS_KEY, () => createSeedTenders());
    const source = all.find((t) => t.id === id);
    if (!source) throw new Error('המכרז לא נמצא');
    const now = new Date().toISOString();
    const clonedData: TenderWizardData = JSON.parse(JSON.stringify(source.wizardData));
    clonedData.general.tenderNumber = `${clonedData.general.tenderNumber}-עותק`;
    clonedData.general.title = `${clonedData.general.title} (עותק)`;
    const dup: TenderRecord = {
      ...source,
      id: `tender-${Math.random().toString(36).slice(2, 10)}`,
      tenderNumber: clonedData.general.tenderNumber,
      title: clonedData.general.title,
      status: 'DRAFT',
      currentStep: 1,
      wizardData: clonedData,
      createdAt: now,
      updatedAt: now,
    };
    saveLocal(LS_TENDERS_KEY, [dup, ...all]);
    return dup;
  }
}

export async function deleteTender(id: string): Promise<void> {
  try {
    await apiFetch<{ ok: boolean }>(`/api/tenders/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  } catch (err) {
    if (err instanceof Error && err.message !== 'API_UNAVAILABLE' && activeMode === 'cloud_d1') {
      throw err;
    }
    activeMode = 'local_fallback';
    const all = loadLocal(LS_TENDERS_KEY, () => createSeedTenders());
    saveLocal(
      LS_TENDERS_KEY,
      all.filter((t) => t.id !== id),
    );
  }
}

export async function fetchTenderVersions(tenderId: string): Promise<TenderVersionRecord[]> {
  try {
    const res = await apiFetch<{ versions: TenderVersionRecord[] }>(
      `/api/tenders/${encodeURIComponent(tenderId)}/versions`,
    );
    return res.versions;
  } catch {
    activeMode = 'local_fallback';
    const all = loadLocal<TenderVersionRecord[]>(LS_VERSIONS_KEY, () => []);
    return all.filter((v) => v.tenderId === tenderId);
  }
}
