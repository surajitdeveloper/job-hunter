import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { getDb, closeDb } from './db/database.js';
import jobsRouter from './routes/jobs.js';
import applicationsRouter from './routes/applications.js';
import scraperRouter from './routes/scraper.js';
import settingsRouter from './routes/settings.js';
import emailRouter from './routes/email.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

// Initialize database
getDb();

// API Routes
app.use('/api/jobs', jobsRouter);
app.use('/api/applications', applicationsRouter);
app.use('/api/scraper', scraperRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/email', emailRouter);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Stats endpoint
app.get('/api/stats', (req, res) => {
  try {
    const db = getDb();
    const totalJobs = db.prepare('SELECT COUNT(*) as count FROM jobs WHERE is_active = 1').get().count;
    const totalApplications = db.prepare('SELECT COUNT(*) as count FROM applications').get().count;
    const applied = db.prepare("SELECT COUNT(*) as count FROM applications WHERE status = 'applied'").get().count;
    const interviews = db.prepare("SELECT COUNT(*) as count FROM applications WHERE status = 'interview'").get().count;
    const saved = db.prepare("SELECT COUNT(*) as count FROM applications WHERE status = 'saved'").get().count;
    const emailsSent = db.prepare('SELECT COUNT(*) as count FROM applications WHERE email_sent = 1').get().count;

    const bySource = db.prepare(`
      SELECT ats_source, COUNT(*) as count
      FROM jobs WHERE is_active = 1
      GROUP BY ats_source ORDER BY count DESC
    `).all();

    const byCompany = db.prepare(`
      SELECT company, COUNT(*) as count
      FROM jobs WHERE is_active = 1
      GROUP BY company ORDER BY count DESC LIMIT 10
    `).all();

    const recentApplications = db.prepare(`
      SELECT a.*, j.title, j.company, j.ats_source
      FROM applications a
      JOIN jobs j ON a.job_id = j.id
      ORDER BY a.created_at DESC LIMIT 5
    `).all();

    res.json({
      totalJobs,
      totalApplications,
      applied,
      interviews,
      saved,
      emailsSent,
      bySource,
      byCompany,
      recentApplications
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Graceful shutdown
process.on('SIGINT', () => {
  closeDb();
  process.exit(0);
});

process.on('SIGTERM', () => {
  closeDb();
  process.exit(0);
});

app.listen(PORT, () => {
  console.log(`\n🚀 Career Ops Server running on http://localhost:${PORT}`);
  console.log(`📊 Dashboard: http://localhost:5173`);
  console.log(`🔍 API Health: http://localhost:${PORT}/api/health\n`);
});
