const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const authMiddleware = require('../middleware/auth');

const SCHEMES_FILE = path.join(__dirname, '../data/schemes.json');

function readSchemes() {
  return JSON.parse(fs.readFileSync(SCHEMES_FILE, 'utf-8'));
}

// GET /api/schemes — list with optional filters
router.get('/', (req, res) => {
  try {
    let schemes = readSchemes();
    const { q, state, occupation, category, gender, incomeMax, sector } = req.query;

    if (q) {
      const query = q.toLowerCase();
      schemes = schemes.filter(s =>
        s.name.toLowerCase().includes(query) ||
        s.desc.toLowerCase().includes(query) ||
        s.sector.toLowerCase().includes(query) ||
        (s.tags && s.tags.some(t => t.toLowerCase().includes(query)))
      );
    }

    if (state) {
      schemes = schemes.filter(s =>
        s.eligibility.state === 'All States' || s.eligibility.state === state
      );
    }

    if (occupation) {
      schemes = schemes.filter(s =>
        s.eligibility.occupation.includes('All') || s.eligibility.occupation.includes(occupation)
      );
    }

    if (gender && gender !== 'All') {
      schemes = schemes.filter(s =>
        s.eligibility.gender === 'All' || s.eligibility.gender === gender
      );
    }

    if (sector) {
      schemes = schemes.filter(s => s.sector === sector);
    }

    if (incomeMax) {
      const maxInc = parseInt(incomeMax);
      schemes = schemes.filter(s => s.eligibility.incomeMax >= maxInc);
    }

    res.json({ count: schemes.length, schemes });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load schemes' });
  }
});

// GET /api/schemes/recommended — personalized for logged-in user
router.get('/recommended', authMiddleware, (req, res) => {
  try {
    const { age, income, occupation, state, gender, category } = req.query;
    let schemes = readSchemes();

    schemes = schemes.filter(s => {
      const e = s.eligibility;
      if (age) {
        const a = parseInt(age);
        if (a < e.ageMin || a > e.ageMax) return false;
      }
      if (income) {
        const inc = parseInt(income);
        if (inc > e.incomeMax) return false;
      }
      if (occupation && !e.occupation.includes('All') && !e.occupation.includes(occupation)) return false;
      if (state && e.state !== 'All States' && e.state !== state) return false;
      if (gender && e.gender !== 'All' && e.gender !== gender) return false;
      return true;
    });

    res.json({ count: schemes.length, schemes });
  } catch (err) {
    res.status(500).json({ error: 'Failed to get recommendations' });
  }
});

// GET /api/schemes/:id — single scheme detail
router.get('/:id', (req, res) => {
  try {
    const schemes = readSchemes();
    const scheme = schemes.find(s => s.id === parseInt(req.params.id));
    if (!scheme) return res.status(404).json({ error: 'Scheme not found' });
    res.json({ scheme });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load scheme' });
  }
});

// POST /api/schemes — admin add scheme (protected)
router.post('/', authMiddleware, (req, res) => {
  try {
    const schemes = readSchemes();
    const newScheme = {
      id: Math.max(...schemes.map(s => s.id)) + 1,
      ...req.body,
      createdAt: new Date().toISOString()
    };
    schemes.push(newScheme);
    fs.writeFileSync(SCHEMES_FILE, JSON.stringify(schemes, null, 2));
    res.status(201).json({ message: 'Scheme added', scheme: newScheme });
  } catch (err) {
    res.status(500).json({ error: 'Failed to add scheme' });
  }
});

module.exports = router;