import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../db/database.js';

const router = Router();

// GET /api/applications - List all applications
router.get('/', (req, res) => {
  try {
    const db = getDb();
    const { status, page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let whereClause = '';
    const params = [];
    if (status) {
      whereClause = 'WHERE a.status = ?';
      params.push(status);
    }

    const total = db.prepare(`SELECT COUNT(*) as count FROM applications a ${whereClause}`).get(...params).count;

    const applications = db.prepare(`
      SELECT a.*, j.title, j.company, j.location, j.url, j.ats_source, j.remote, j.salary
      FROM applications a
      JOIN jobs j ON a.job_id = j.id
      ${whereClause}
      ORDER BY a.updated_at DESC
      LIMIT ? OFFSET ?
    `).all(...params, parseInt(limit), offset);

    res.json({
      applications,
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

// POST /api/applications - Create application (save/apply to a job)
router.post('/', (req, res) => {
  try {
    const db = getDb();
    const {
      job_id,
      status = 'saved',
      method,
      notes,
      recruiter_email,
      recruiter_name,
    } = req.body;

    if (!job_id) return res.status(400).json({ error: 'job_id is required' });

    // Check if job exists
    const job = db.prepare('SELECT id FROM jobs WHERE id = ?').get(job_id);
    if (!job) return res.status(404).json({ error: 'Job not found' });

    // Check for existing application
    const existing = db.prepare('SELECT id FROM applications WHERE job_id = ?').get(job_id);
    if (existing) return res.status(409).json({ error: 'Application already exists for this job', applicationId: existing.id });

    const id = uuidv4();
    db.prepare(`
      INSERT INTO applications (id, job_id, status, method, notes, recruiter_email, recruiter_name, applied_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      job_id,
      status,
      method || null,
      notes || null,
      recruiter_email || null,
      recruiter_name || null,
      status === 'applied' ? new Date().toISOString() : null
    );

    const application = db.prepare(`
      SELECT a.*, j.title, j.company, j.location, j.url, j.ats_source
      FROM applications a JOIN jobs j ON a.job_id = j.id
      WHERE a.id = ?
    `).get(id);

    res.status(201).json(application);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PATCH /api/applications/:id - Update application status
router.patch('/:id', (req, res) => {
  try {
    const db = getDb();
    const { status, notes, recruiter_email, recruiter_name } = req.body;
    const updates = [];
    const params = [];

    if (status) {
      updates.push('status = ?');
      params.push(status);
      if (status === 'applied') {
        updates.push('applied_at = ?');
        params.push(new Date().toISOString());
      }
    }
    if (notes !== undefined) { updates.push('notes = ?'); params.push(notes); }
    if (recruiter_email !== undefined) { updates.push('recruiter_email = ?'); params.push(recruiter_email); }
    if (recruiter_name !== undefined) { updates.push('recruiter_name = ?'); params.push(recruiter_name); }

    updates.push('updated_at = ?');
    params.push(new Date().toISOString());
    params.push(req.params.id);

    db.prepare(`UPDATE applications SET ${updates.join(', ')} WHERE id = ?`).run(...params);

    const application = db.prepare(`
      SELECT a.*, j.title, j.company, j.location, j.url, j.ats_source
      FROM applications a JOIN jobs j ON a.job_id = j.id
      WHERE a.id = ?
    `).get(req.params.id);

    if (!application) return res.status(404).json({ error: 'Application not found' });

    res.json(application);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/applications/:id - Delete application
router.delete('/:id', (req, res) => {
  try {
    const db = getDb();
    db.prepare('DELETE FROM applications WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
