import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import { CREATE_TABLES } from './schema.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_PATH = path.join(__dirname, '..', '..', 'career_ops.db');

let db;

export function getDb() {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    db.exec(CREATE_TABLES);
    seedDefaults(db);
  }
  return db;
}

function seedDefaults(db) {
  const existing = db.prepare('SELECT COUNT(*) as count FROM email_templates').get();
  if (existing.count === 0) {
    db.prepare(`
      INSERT INTO email_templates (id, name, subject, body, is_default) VALUES (?, ?, ?, ?, ?)
    `).run(
      'tpl-default',
      'Default Application',
      'Application for {{jobTitle}} - {{applicantName}}',
      `Dear {{recruiterName}},

I am writing to express my strong interest in the {{jobTitle}} position at {{company}}. I came across this opportunity on your careers page and I believe my skills and experience make me an excellent fit.

I have attached my resume for your review. I would welcome the opportunity to discuss how my background aligns with the needs of your team.

Key highlights:
• Strong experience with modern web technologies (React, Node.js, TypeScript)
• Proven track record of delivering scalable, production-ready applications
• Passionate about clean code, testing, and collaborative development

I am available for an interview at your convenience and look forward to hearing from you.

Best regards,
{{applicantName}}
{{applicantEmail}}`,
      1
    );

    db.prepare(`
      INSERT INTO email_templates (id, name, subject, body, is_default) VALUES (?, ?, ?, ?, ?)
    `).run(
      'tpl-followup',
      'Follow Up',
      'Following up: {{jobTitle}} Application - {{applicantName}}',
      `Dear {{recruiterName}},

I hope this message finds you well. I wanted to follow up on my application for the {{jobTitle}} position at {{company}}, which I submitted recently.

I remain very enthusiastic about this opportunity and would love to discuss how I can contribute to your team. Please let me know if there is any additional information I can provide.

Thank you for your time and consideration.

Best regards,
{{applicantName}}
{{applicantEmail}}`,
      0
    );
  }
}

export function closeDb() {
  if (db) {
    db.close();
    db = null;
  }
}
