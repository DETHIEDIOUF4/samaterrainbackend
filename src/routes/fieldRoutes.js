import express from 'express';
import Field from '../models/Field.js';
import { requireAuth, requireAdmin } from '../middleware/authMiddleware.js';

const router = express.Router();

// Liste publique des terrains actifs
router.get('/', async (req, res) => {
  try {
    const { type } = req.query;
    const query = { isActive: true };
    if (type) query.type = type;

    const fields = await Field.find(query).sort({ createdAt: 1 });
    res.json(fields);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Erreur lors de la récupération des terrains' });
  }
});

// CRUD admin
router.post('/', requireAuth, requireAdmin, async (req, res) => {
  try {
    const field = await Field.create(req.body);
    res.status(201).json(field);
  } catch (err) {
    console.error(err);
    res.status(400).json({ message: 'Erreur lors de la création du terrain' });
  }
});

router.put('/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const field = await Field.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
    if (!field) return res.status(404).json({ message: 'Terrain introuvable' });
    res.json(field);
  } catch (err) {
    console.error(err);
    res.status(400).json({ message: 'Erreur lors de la mise à jour du terrain' });
  }
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const field = await Field.findByIdAndDelete(req.params.id);
    if (!field) return res.status(404).json({ message: 'Terrain introuvable' });
    res.status(204).end();
  } catch (err) {
    console.error(err);
    res.status(400).json({ message: 'Erreur lors de la suppression du terrain' });
  }
});

export default router;

