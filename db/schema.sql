CREATE TABLE IF NOT EXISTS municipalities (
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
);

CREATE TABLE IF NOT EXISTS tenders (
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
  updated_at TEXT NOT NULL,
  FOREIGN KEY (municipality_id) REFERENCES municipalities(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS tender_versions (
  id TEXT PRIMARY KEY,
  tender_id TEXT NOT NULL,
  version_number INTEGER NOT NULL,
  note TEXT NOT NULL,
  snapshot_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (tender_id) REFERENCES tenders(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_tenders_municipality ON tenders(municipality_id);
CREATE INDEX IF NOT EXISTS idx_versions_tender ON tender_versions(tender_id);
