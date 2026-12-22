import { SEED_MUNICIPALITIES, createSeedTenders } from '../src/data/defaults';
import type { MunicipalityProfile, TenderRecord, TenderWizardData } from '../src/types/tender';

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
}

const JSON_HEADERS: HeadersInit = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

function errorJson(message: string, status = 400): Response {
  return json({ error: message }, status);
}

let schemaInitialized = false;

async function ensureDbReady(db: D1Database): Promise<void> {
  if (schemaInitialized) return;

  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS municipalities (
        id TEXT PRIMARY KEY,
        official_name TEXT NOT NULL,
        authority_type TEXT NOT NULL,
        logo_data_url TEXT,
        address TEXT NOT NULL,
        tender_box_location TEXT NOT NULL,
        committee_name TEXT NOT NULL,
        department_name TEXT NOT NULL,
        legal_advisor_title TEXT NOT NULL,
        contact_phone TEXT NOT NULL,
        contact_email TEXT NOT NULL,
        website TEXT NOT NULL,
        default_court_city TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
    )
    .run();

  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS tenders (
        id TEXT PRIMARY KEY,
        municipality_id TEXT NOT NULL,
        tender_number TEXT NOT NULL,
        title TEXT NOT NULL,
        category TEXT NOT NULL,
        procedure_type TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'DRAFT',
        current_step INTEGER NOT NULL DEFAULT 1,
        wizard_data_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
    )
    .run();

  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS tender_versions (
        id TEXT PRIMARY KEY,
        tender_id TEXT NOT NULL,
        version_number INTEGER NOT NULL,
        note TEXT NOT NULL,
        snapshot_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`,
    )
    .run();

  const existing = await db
    .prepare('SELECT COUNT(*) as count FROM municipalities')
    .first<{ count: number }>();

  if (!existing || existing.count === 0) {
    const now = new Date().toISOString();
    for (const m of SEED_MUNICIPALITIES) {
      await db
        .prepare(
          `INSERT OR IGNORE INTO municipalities (
            id, official_name, authority_type, logo_data_url, address, tender_box_location,
            committee_name, department_name, legal_advisor_title, contact_phone,
            contact_email, website, default_court_city, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          m.id,
          m.officialName,
          m.authorityType,
          m.logoDataUrl ?? null,
          m.address,
          m.tenderBoxLocation,
          m.committeeName,
          m.departmentName,
          m.legalAdvisorTitle,
          m.contactPhone,
          m.contactEmail,
          m.website,
          m.defaultCourtCity,
          now,
          now,
        )
        .run();
    }

    const seedTenders = createSeedTenders();
    for (const t of seedTenders) {
      await db
        .prepare(
          `INSERT OR IGNORE INTO tenders (
            id, municipality_id, tender_number, title, category, procedure_type,
            status, current_step, wizard_data_json, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          t.id,
          t.municipalityId,
          t.tenderNumber,
          t.title,
          t.category,
          t.procedureType,
          t.status,
          t.currentStep,
          JSON.stringify(t.wizardData),
          t.createdAt,
          t.updatedAt,
        )
        .run();

      await db
        .prepare(
          `INSERT OR IGNORE INTO tender_versions (
            id, tender_id, version_number, note, snapshot_json, created_at
          ) VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          `ver-${t.id}-1`,
          t.id,
          1,
          'גרסה ראשונית',
          JSON.stringify(t.wizardData),
          t.createdAt,
        )
        .run();
    }
  }

  schemaInitialized = true;
}

interface MunicipalityRow {
  id: string;
  official_name: string;
  authority_type: MunicipalityProfile['authorityType'];
  logo_data_url: string | null;
  address: string;
  tender_box_location: string;
  committee_name: string;
  department_name: string;
  legal_advisor_title: string;
  contact_phone: string;
  contact_email: string;
  website: string;
  default_court_city: string;
  created_at: string;
  updated_at: string;
}

function mapMunicipality(row: MunicipalityRow): MunicipalityProfile {
  return {
    id: row.id,
    officialName: row.official_name,
    authorityType: row.authority_type,
    logoDataUrl: row.logo_data_url ?? undefined,
    address: row.address,
    tenderBoxLocation: row.tender_box_location,
    committeeName: row.committee_name,
    departmentName: row.department_name,
    legalAdvisorTitle: row.legal_advisor_title,
    contactPhone: row.contact_phone,
    contactEmail: row.contact_email,
    website: row.website,
    defaultCourtCity: row.default_court_city,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

interface TenderRow {
  id: string;
  municipality_id: string;
  tender_number: string;
  title: string;
  category: TenderRecord['category'];
  procedure_type: TenderRecord['procedureType'];
  status: TenderRecord['status'];
  current_step: number;
  wizard_data_json: string;
  created_at: string;
  updated_at: string;
}

function mapTender(row: TenderRow): TenderRecord {
  return {
    id: row.id,
    municipalityId: row.municipality_id,
    tenderNumber: row.tender_number,
    title: row.title,
    category: row.category,
    procedureType: row.procedure_type,
    status: row.status,
    currentStep: row.current_step,
    wizardData: JSON.parse(row.wizard_data_json) as TenderWizardData,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    if (!pathname.startsWith('/api/')) {
      return env.ASSETS.fetch(request);
    }

    try {
      await ensureDbReady(env.DB);

      if (pathname === '/api/health' && request.method === 'GET') {
        return json({ ok: true, service: 'michrazit', db: 'connected', timestamp: new Date().toISOString() });
      }

      // ---- MUNICIPALITIES ----
      if (pathname === '/api/municipalities' && request.method === 'GET') {
        const res = await env.DB.prepare('SELECT * FROM municipalities ORDER BY created_at ASC').all<MunicipalityRow>();
        return json({ municipalities: (res.results ?? []).map(mapMunicipality) });
      }

      if (pathname === '/api/municipalities' && request.method === 'POST') {
        const body = (await request.json()) as Partial<MunicipalityProfile>;
        if (!body.officialName?.trim() || !body.tenderBoxLocation?.trim()) {
          return errorJson('חובה להזין שם רשות ומיקום תיבת מכרזים');
        }
        if (body.logoDataUrl && body.logoDataUrl.length > 750_000) {
          return errorJson('קובץ הלוגו גדול מדי (מקסימום 500KB)');
        }
        const now = new Date().toISOString();
        const id = `muni-${crypto.randomUUID().slice(0, 8)}`;
        const record: MunicipalityProfile = {
          id,
          officialName: body.officialName.trim(),
          authorityType: body.authorityType ?? 'עירייה',
          logoDataUrl: body.logoDataUrl,
          address: body.address?.trim() || 'בניין הרשות המקומית',
          tenderBoxLocation: body.tenderBoxLocation.trim(),
          committeeName: body.committeeName?.trim() || 'ועדת המכרזים העירונית',
          departmentName: body.departmentName?.trim() || 'מחלקת התקשרויות וביטוח',
          legalAdvisorTitle: body.legalAdvisorTitle?.trim() || 'היועץ המשפטי לרשות',
          contactPhone: body.contactPhone?.trim() || '03-0000000',
          contactEmail: body.contactEmail?.trim() || 'tenders@muni.gov.il',
          website: body.website?.trim() || 'https://www.muni.gov.il',
          defaultCourtCity: body.defaultCourtCity?.trim() || 'תל אביב',
          createdAt: now,
          updatedAt: now,
        };

        await env.DB.prepare(
          `INSERT INTO municipalities (
            id, official_name, authority_type, logo_data_url, address, tender_box_location,
            committee_name, department_name, legal_advisor_title, contact_phone,
            contact_email, website, default_court_city, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
          .bind(
            record.id,
            record.officialName,
            record.authorityType,
            record.logoDataUrl ?? null,
            record.address,
            record.tenderBoxLocation,
            record.committeeName,
            record.departmentName,
            record.legalAdvisorTitle,
            record.contactPhone,
            record.contactEmail,
            record.website,
            record.defaultCourtCity,
            now,
            now,
          )
          .run();

        return json({ municipality: record }, 201);
      }

      const muniMatch = pathname.match(/^\/api\/municipalities\/([^/]+)$/);
      if (muniMatch && request.method === 'PUT') {
        const id = decodeURIComponent(muniMatch[1]);
        const body = (await request.json()) as Partial<MunicipalityProfile>;
        if (!body.officialName?.trim() || !body.tenderBoxLocation?.trim()) {
          return errorJson('חובה להזין שם רשות ומיקום תיבת מכרזים');
        }
        if (body.logoDataUrl && body.logoDataUrl.length > 750_000) {
          return errorJson('קובץ הלוגו גדול מדי (מקסימום 500KB)');
        }
        const now = new Date().toISOString();
        const existing = await env.DB.prepare('SELECT * FROM municipalities WHERE id = ?')
          .bind(id)
          .first<MunicipalityRow>();
        if (!existing) return errorJson('הרשות לא נמצאה', 404);

        await env.DB.prepare(
          `UPDATE municipalities SET
            official_name = ?, authority_type = ?, logo_data_url = ?, address = ?,
            tender_box_location = ?, committee_name = ?, department_name = ?,
            legal_advisor_title = ?, contact_phone = ?, contact_email = ?,
            website = ?, default_court_city = ?, updated_at = ?
           WHERE id = ?`,
        )
          .bind(
            body.officialName.trim(),
            body.authorityType ?? existing.authority_type,
            body.logoDataUrl !== undefined ? body.logoDataUrl || null : existing.logo_data_url,
            body.address?.trim() ?? existing.address,
            body.tenderBoxLocation.trim(),
            body.committeeName?.trim() ?? existing.committee_name,
            body.departmentName?.trim() ?? existing.department_name,
            body.legalAdvisorTitle?.trim() ?? existing.legal_advisor_title,
            body.contactPhone?.trim() ?? existing.contact_phone,
            body.contactEmail?.trim() ?? existing.contact_email,
            body.website?.trim() ?? existing.website,
            body.defaultCourtCity?.trim() ?? existing.default_court_city,
            now,
            id,
          )
          .run();

        const updated = await env.DB.prepare('SELECT * FROM municipalities WHERE id = ?')
          .bind(id)
          .first<MunicipalityRow>();
        return json({ municipality: updated ? mapMunicipality(updated) : null });
      }

      // ---- TENDERS ----
      if (pathname === '/api/tenders' && request.method === 'GET') {
        const municipalityId = url.searchParams.get('municipalityId');
        if (!municipalityId) {
          return errorJson('חובה לציין municipalityId (בידוד רשויות)');
        }
        const res = await env.DB.prepare(
          'SELECT * FROM tenders WHERE municipality_id = ? ORDER BY updated_at DESC',
        )
          .bind(municipalityId)
          .all<TenderRow>();
        return json({ tenders: (res.results ?? []).map(mapTender) });
      }

      if (pathname === '/api/tenders' && request.method === 'POST') {
        const body = (await request.json()) as {
          municipalityId?: string;
          wizardData?: TenderWizardData;
          status?: TenderRecord['status'];
          currentStep?: number;
        };
        if (!body.municipalityId || !body.wizardData) {
          return errorJson('נתוני מכרז חסרים');
        }
        const now = new Date().toISOString();
        const id = `tender-${crypto.randomUUID().slice(0, 10)}`;
        const wd = body.wizardData;

        await env.DB.prepare(
          `INSERT INTO tenders (
            id, municipality_id, tender_number, title, category, procedure_type,
            status, current_step, wizard_data_json, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
          .bind(
            id,
            body.municipalityId,
            wd.general.tenderNumber,
            wd.general.title,
            wd.general.category,
            wd.general.procedureType,
            body.status ?? 'DRAFT',
            body.currentStep ?? 1,
            JSON.stringify(wd),
            now,
            now,
          )
          .run();

        await env.DB.prepare(
          `INSERT INTO tender_versions (id, tender_id, version_number, note, snapshot_json, created_at)
           VALUES (?, ?, 1, ?, ?, ?)`,
        )
          .bind(`ver-${id}-1`, id, 'יצירת מכרז חדש', JSON.stringify(wd), now)
          .run();

        const created = await env.DB.prepare('SELECT * FROM tenders WHERE id = ?')
          .bind(id)
          .first<TenderRow>();
        return json({ tender: created ? mapTender(created) : null }, 201);
      }

      const tenderMatch = pathname.match(/^\/api\/tenders\/([^/]+)$/);
      if (tenderMatch) {
        const id = decodeURIComponent(tenderMatch[1]);
        const municipalityIdParam = url.searchParams.get('municipalityId');
        const existing = await env.DB.prepare('SELECT * FROM tenders WHERE id = ?')
          .bind(id)
          .first<TenderRow>();

        if (!existing) return errorJson('המכרז לא נמצא', 404);
        if (municipalityIdParam && existing.municipality_id !== municipalityIdParam) {
          return errorJson('אין הרשאה למכרז של רשות אחרת', 403);
        }

        if (request.method === 'GET') {
          return json({ tender: mapTender(existing) });
        }

        if (request.method === 'PUT') {
          const body = (await request.json()) as {
            municipalityId?: string;
            wizardData?: TenderWizardData;
            status?: TenderRecord['status'];
            currentStep?: number;
            saveVersionNote?: string;
          };
          if (body.municipalityId && body.municipalityId !== existing.municipality_id) {
            return errorJson('אין הרשאה לערוך מכרז של רשות אחרת', 403);
          }

          const wd = body.wizardData ?? (JSON.parse(existing.wizard_data_json) as TenderWizardData);
          const now = new Date().toISOString();

          await env.DB.prepare(
            `UPDATE tenders SET
              tender_number = ?, title = ?, category = ?, procedure_type = ?,
              status = ?, current_step = ?, wizard_data_json = ?, updated_at = ?
             WHERE id = ?`,
          )
            .bind(
              wd.general.tenderNumber,
              wd.general.title,
              wd.general.category,
              wd.general.procedureType,
              body.status ?? existing.status,
              body.currentStep ?? existing.current_step,
              JSON.stringify(wd),
              now,
              id,
            )
            .run();

          if (body.saveVersionNote) {
            const maxVer = await env.DB.prepare(
              'SELECT COALESCE(MAX(version_number), 0) as maxVer FROM tender_versions WHERE tender_id = ?',
            )
              .bind(id)
              .first<{ maxVer: number }>();
            const nextVer = (maxVer?.maxVer ?? 0) + 1;
            await env.DB.prepare(
              `INSERT INTO tender_versions (id, tender_id, version_number, note, snapshot_json, created_at)
               VALUES (?, ?, ?, ?, ?, ?)`,
            )
              .bind(`ver-${id}-${nextVer}`, id, nextVer, body.saveVersionNote, JSON.stringify(wd), now)
              .run();
          }

          const updated = await env.DB.prepare('SELECT * FROM tenders WHERE id = ?')
            .bind(id)
            .first<TenderRow>();
          return json({ tender: updated ? mapTender(updated) : null });
        }

        if (request.method === 'DELETE') {
          await env.DB.prepare('DELETE FROM tender_versions WHERE tender_id = ?').bind(id).run();
          await env.DB.prepare('DELETE FROM tenders WHERE id = ?').bind(id).run();
          return json({ ok: true });
        }
      }

      const dupMatch = pathname.match(/^\/api\/tenders\/([^/]+)\/duplicate$/);
      if (dupMatch && request.method === 'POST') {
        const id = decodeURIComponent(dupMatch[1]);
        const existing = await env.DB.prepare('SELECT * FROM tenders WHERE id = ?')
          .bind(id)
          .first<TenderRow>();
        if (!existing) return errorJson('המכרז לא נמצא', 404);

        const now = new Date().toISOString();
        const newId = `tender-${crypto.randomUUID().slice(0, 10)}`;
        const wd = JSON.parse(existing.wizard_data_json) as TenderWizardData;
        wd.general.tenderNumber = `${wd.general.tenderNumber}-עותק`;
        wd.general.title = `${wd.general.title} (עותק)`;

        await env.DB.prepare(
          `INSERT INTO tenders (
            id, municipality_id, tender_number, title, category, procedure_type,
            status, current_step, wizard_data_json, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, 'DRAFT', 1, ?, ?, ?)`,
        )
          .bind(
            newId,
            existing.municipality_id,
            wd.general.tenderNumber,
            wd.general.title,
            wd.general.category,
            wd.general.procedureType,
            JSON.stringify(wd),
            now,
            now,
          )
          .run();

        const duplicated = await env.DB.prepare('SELECT * FROM tenders WHERE id = ?')
          .bind(newId)
          .first<TenderRow>();
        return json({ tender: duplicated ? mapTender(duplicated) : null }, 201);
      }

      const verMatch = pathname.match(/^\/api\/tenders\/([^/]+)\/versions$/);
      if (verMatch && request.method === 'GET') {
        const id = decodeURIComponent(verMatch[1]);
        const res = await env.DB.prepare(
          'SELECT * FROM tender_versions WHERE tender_id = ? ORDER BY version_number DESC',
        )
          .bind(id)
          .all<{
            id: string;
            tender_id: string;
            version_number: number;
            note: string;
            snapshot_json: string;
            created_at: string;
          }>();

        return json({
          versions: (res.results ?? []).map((v) => ({
            id: v.id,
            tenderId: v.tender_id,
            versionNumber: v.version_number,
            note: v.note,
            snapshot: JSON.parse(v.snapshot_json) as TenderWizardData,
            createdAt: v.created_at,
          })),
        });
      }

      return errorJson('הנתיב לא נמצא', 404);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'שגיאת שרת פנימית';
      return errorJson(message, 500);
    }
  },
};
