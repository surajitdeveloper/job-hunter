import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../db/database.js';
import { sendApplicationEmail, verifyEmailConnection } from '../services/emailService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = Router();

// Configure multer for CV uploads
const uploadsDir = path.join(__dirname, '..', '..', 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `cv-${Date.now()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const allowed = ['.pdf', '.doc', '.docx'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF, DOC, and DOCX files are allowed'));
    }
  },
});

// POST /api/email/upload-cv - Upload CV
router.post('/upload-cv', upload.single('cv'), (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    const db = getDb();
    db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('cv_path', ?)").run(req.file.filename);

    res.json({
      filename: req.file.filename,
      originalName: req.file.originalname,
      size: req.file.size,
      path: req.file.filename,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/email/cv - Get current CV info
router.get('/cv', (req, res) => {
  try {
    const db = getDb();
    const setting = db.prepare("SELECT value FROM settings WHERE key = 'cv_path'").get();
    if (!setting) return res.json({ hasCv: false });

    const fullPath = path.join(uploadsDir, setting.value);
    const exists = fs.existsSync(fullPath);

    res.json({
      hasCv: exists,
      filename: setting.value,
      path: exists ? `/uploads/${setting.value}` : null,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/email/send - Send application email
router.post('/send', async (req, res) => {
  try {
    const {
      job_id,
      recruiter_email,
      recruiter_name,
      template_id,
      custom_subject,
      custom_body,
    } = req.body;

    if (!recruiter_email) return res.status(400).json({ error: 'recruiter_email is required' });

    const db = getDb();

    // Get job info
    let jobTitle = 'Open Position';
    let company = 'Company';
    if (job_id) {
      const job = db.prepare('SELECT title, company FROM jobs WHERE id = ?').get(job_id);
      if (job) {
        jobTitle = job.title;
        company = job.company;
      }
    }

    // Get CV path
    const cvSetting = db.prepare("SELECT value FROM settings WHERE key = 'cv_path'").get();
    const cvPath = cvSetting?.value || null;

    // Get applicant info from settings
    const applicantName = process.env.SMTP_FROM_NAME || 'Applicant';
    const applicantEmail = process.env.SMTP_FROM_EMAIL || '';

    // Send email
    const result = await sendApplicationEmail({
      recruiterEmail: recruiter_email,
      recruiterName: recruiter_name || 'Hiring Manager',
      jobTitle,
      company,
      templateId: template_id,
      cvPath,
      customSubject: custom_subject,
      customBody: custom_body,
      applicantName,
      applicantEmail,
    });

    // Update application record
    if (job_id) {
      const app = db.prepare('SELECT id FROM applications WHERE job_id = ?').get(job_id);
      if (app) {
        db.prepare(`
          UPDATE applications
          SET email_sent = 1, email_sent_at = ?, recruiter_email = ?, recruiter_name = ?,
              status = CASE WHEN status = 'saved' THEN 'applied' ELSE status END,
              applied_at = CASE WHEN applied_at IS NULL THEN ? ELSE applied_at END,
              updated_at = ?
          WHERE id = ?
        `).run(
          new Date().toISOString(),
          recruiter_email,
          recruiter_name || null,
          new Date().toISOString(),
          new Date().toISOString(),
          app.id
        );
      } else {
        // Create application record
        db.prepare(`
          INSERT INTO applications (id, job_id, status, method, recruiter_email, recruiter_name, email_sent, email_sent_at, applied_at)
          VALUES (?, ?, 'applied', 'email', ?, ?, 1, ?, ?)
        `).run(
          uuidv4(), job_id, recruiter_email, recruiter_name || null,
          new Date().toISOString(), new Date().toISOString()
        );
      }
    }

    res.json({ success: true, ...result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/email/verify - Verify SMTP connection
router.get('/verify', async (req, res) => {
  try {
    const result = await verifyEmailConnection();
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/email/templates - Get email templates
router.get('/templates', (req, res) => {
  try {
    const db = getDb();
    const templates = db.prepare('SELECT * FROM email_templates ORDER BY is_default DESC, name').all();
    res.json(templates);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/email/templates - Create email template
router.post('/templates', (req, res) => {
  try {
    const db = getDb();
    const { name, subject, body, is_default } = req.body;
    const id = `tpl-${uuidv4().slice(0, 8)}`;

    db.prepare('INSERT INTO email_templates (id, name, subject, body, is_default) VALUES (?, ?, ?, ?, ?)').run(
      id, name, subject, body, is_default ? 1 : 0
    );

    res.status(201).json({ id, name, subject, body, is_default });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PUT /api/email/templates/:id - Update email template
router.put('/templates/:id', (req, res) => {
  try {
    const db = getDb();
    const { name, subject, body, is_default } = req.body;

    db.prepare('UPDATE email_templates SET name = ?, subject = ?, body = ?, is_default = ? WHERE id = ?').run(
      name, subject, body, is_default ? 1 : 0, req.params.id
    );

    res.json({ id: req.params.id, name, subject, body, is_default });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
