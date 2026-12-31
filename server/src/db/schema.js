export const CREATE_TABLES = `
  CREATE TABLE IF NOT EXISTS jobs (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    company TEXT NOT NULL,
    location TEXT,
    description TEXT,
    url TEXT,
    salary TEXT,
    job_type TEXT,
    remote INTEGER DEFAULT 0,
    ats_source TEXT NOT NULL,
    ats_job_id TEXT,
    company_slug TEXT,
    department TEXT,
    posted_at TEXT,
    scraped_at TEXT DEFAULT (datetime('now')),
    is_active INTEGER DEFAULT 1,
    UNIQUE(ats_source, ats_job_id)
  );

  CREATE TABLE IF NOT EXISTS applications (
    id TEXT PRIMARY KEY,
    job_id TEXT NOT NULL,
    status TEXT DEFAULT 'saved',
    applied_at TEXT,
    method TEXT,
    notes TEXT,
    recruiter_email TEXT,
    recruiter_name TEXT,
    email_sent INTEGER DEFAULT 0,
    email_sent_at TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (job_id) REFERENCES jobs(id)
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT
  );

  CREATE TABLE IF NOT EXISTS search_profiles (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    roles TEXT,
    locations TEXT,
    keywords TEXT,
    exclude_keywords TEXT,
    remote_only INTEGER DEFAULT 1,
    ats_sources TEXT,
    is_active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS email_templates (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    subject TEXT NOT NULL,
    body TEXT NOT NULL,
    is_default INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_jobs_ats_source ON jobs(ats_source);
  CREATE INDEX IF NOT EXISTS idx_jobs_company ON jobs(company);
  CREATE INDEX IF NOT EXISTS idx_jobs_remote ON jobs(remote);
  CREATE INDEX IF NOT EXISTS idx_jobs_title ON jobs(title);
  CREATE INDEX IF NOT EXISTS idx_applications_status ON applications(status);
  CREATE INDEX IF NOT EXISTS idx_applications_job_id ON applications(job_id);
`;
