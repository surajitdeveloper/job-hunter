import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../db/database.js';

const router = Router();

// GET /api/settings - Get all settings
router.get('/', (req, res) => {
  try {
    const db = getDb();
    const rows = db.prepare('SELECT key, value FROM settings').all();
    const settings = {};
    rows.forEach(r => { settings[r.key] = r.value; });
    res.json(settings);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PUT /api/settings - Update settings
router.put('/', (req, res) => {
  try {
    const db = getDb();
    const stmt = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
    const transaction = db.transaction((entries) => {
      for (const [key, value] of entries) {
        stmt.run(key, String(value));
      }
    });

    transaction(Object.entries(req.body));
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// --- Search Profiles ---

// GET /api/settings/profiles - Get search profiles
router.get('/profiles', (req, res) => {
  try {
    const db = getDb();
    const profiles = db.prepare('SELECT * FROM search_profiles ORDER BY created_at DESC').all();
    res.json(profiles);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/settings/profiles - Create search profile
router.post('/profiles', (req, res) => {
  try {
    const db = getDb();
    const {
      name,
      roles,
      locations,
      keywords,
      exclude_keywords,
      remote_only = true,
      ats_sources,
    } = req.body;

    const id = uuidv4();
    db.prepare(`
      INSERT INTO search_profiles (id, name, roles, locations, keywords, exclude_keywords, remote_only, ats_sources)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, name,
      Array.isArray(roles) ? roles.join(',') : roles || '',
      Array.isArray(locations) ? locations.join(',') : locations || '',
      Array.isArray(keywords) ? keywords.join(',') : keywords || '',
      Array.isArray(exclude_keywords) ? exclude_keywords.join(',') : exclude_keywords || '',
      remote_only ? 1 : 0,
      Array.isArray(ats_sources) ? ats_sources.join(',') : ats_sources || ''
    );

    const profile = db.prepare('SELECT * FROM search_profiles WHERE id = ?').get(id);
    res.status(201).json(profile);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/settings/profiles/:id - Delete search profile
router.delete('/profiles/:id', (req, res) => {
  try {
    const db = getDb();
    db.prepare('DELETE FROM search_profiles WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
