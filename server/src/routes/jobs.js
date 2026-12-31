import { Router } from 'express';
import { getDb } from '../db/database.js';

const router = Router();

// GET /api/jobs - List jobs with filtering, search, pagination
router.get('/', (req, res) => {
  try {
    const db = getDb();
    const {
      page = 1,
      limit = 20,
      search = '',
      source = '',
      location = '',
      remote,
      job_type = '',
      company = '',
      sort = 'scraped_at',
      order = 'DESC',
    } = req.query;

    const offset = (parseInt(page) - 1) * parseInt(limit);
    const conditions = ['is_active = 1'];
    const params = [];

    if (search) {
      conditions.push('(title LIKE ? OR company LIKE ? OR description LIKE ?)');
      const searchPattern = `%${search}%`;
      params.push(searchPattern, searchPattern, searchPattern);
    }

    if (source) {
      conditions.push('ats_source = ?');
      params.push(source);
    }

    if (location) {
      conditions.push('location LIKE ?');
      params.push(`%${location}%`);
    }

    if (remote === 'true' || remote === '1') {
      conditions.push('remote = 1');
    }

    if (job_type) {
      conditions.push('job_type = ?');
      params.push(job_type);
    }

    if (company) {
      conditions.push('company LIKE ?');
      params.push(`%${company}%`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const allowedSorts = ['scraped_at', 'posted_at', 'title', 'company', 'location'];
    const sortCol = allowedSorts.includes(sort) ? sort : 'scraped_at';
    const sortOrder = order.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    // Get total count
    const countQuery = `SELECT COUNT(*) as total FROM jobs ${whereClause}`;
    const { total } = db.prepare(countQuery).get(...params);

    // Get paginated jobs
    const query = `
      SELECT j.*,
        (SELECT a.status FROM applications a WHERE a.job_id = j.id ORDER BY a.created_at DESC LIMIT 1) as application_status
      FROM jobs j
      ${whereClause}
      ORDER BY ${sortCol} ${sortOrder}
      LIMIT ? OFFSET ?
    `;
    const jobs = db.prepare(query).all(...params, parseInt(limit), offset);

    res.json({
      jobs,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/jobs/sources/list - Get all ATS sources (must be before /:id)
router.get('/sources/list', (req, res) => {
  try {
    const db = getDb();
    const sources = db.prepare(`
      SELECT ats_source, COUNT(*) as count
      FROM jobs WHERE is_active = 1
      GROUP BY ats_source ORDER BY count DESC
    `).all();
    res.json(sources);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/jobs/companies/list - Get all companies (must be before /:id)
router.get('/companies/list', (req, res) => {
  try {
    const db = getDb();
    const companies = db.prepare(`
      SELECT company, COUNT(*) as count
      FROM jobs WHERE is_active = 1
      GROUP BY company ORDER BY count DESC
    `).all();
    res.json(companies);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/jobs/:id - Get single job
router.get('/:id', (req, res) => {
  try {
    const db = getDb();
    const job = db.prepare(`
      SELECT j.*,
        (SELECT json_group_array(json_object(
          'id', a.id, 'status', a.status, 'applied_at', a.applied_at,
          'method', a.method, 'notes', a.notes, 'recruiter_email', a.recruiter_email,
          'email_sent', a.email_sent, 'created_at', a.created_at
        )) FROM applications a WHERE a.job_id = j.id) as applications
      FROM jobs j WHERE j.id = ?
    `).get(req.params.id);

    if (!job) return res.status(404).json({ error: 'Job not found' });

    // Parse applications JSON
    if (job.applications) {
      try {
        job.applications = JSON.parse(job.applications).filter(a => a.id !== null);
      } catch {
        job.applications = [];
      }
    }

    res.json(job);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/jobs/:id - Soft-delete a job
router.delete('/:id', (req, res) => {
  try {
    const db = getDb();
    db.prepare('UPDATE jobs SET is_active = 0 WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
