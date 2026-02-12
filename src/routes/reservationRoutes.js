import express from 'express';
import Reservation from '../models/Reservation.js';
import Field from '../models/Field.js';
import { requireAuth, requireAdmin, requireAdminOrManager } from '../middleware/authMiddleware.js';

const router = express.Router();

// Créneaux horaires de base :
// - terrain à 5 : créneaux de 1h de 09h à 23h
// - terrain à 11 : créneaux de 2h de 09h à 23h (09–11, 11–13, ..., 21–23)
const SLOTS_5 = [
  ['09:00', '10:00'],
  ['10:00', '11:00'],
  ['11:00', '12:00'],
  ['12:00', '13:00'],
  ['13:00', '14:00'],
  ['14:00', '15:00'],
  ['15:00', '16:00'],
  ['16:00', '17:00'],
  ['17:00', '18:00'],
  ['18:00', '19:00'],
  ['19:00', '20:00'],
  ['20:00', '21:00'],
  ['21:00', '22:00'],
  ['22:00', '23:00'],
];

const SLOTS_11 = [
  ['09:00', '11:00'],
  ['11:00', '13:00'],
  ['13:00', '15:00'],
  ['15:00', '17:00'],
  ['17:00', '19:00'],
  ['19:00', '21:00'],
  ['21:00', '23:00'],
];

const isPastDate = (dateStr) => {
  if (!dateStr) return false;
  const today = new Date();
  const todayUTC = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  const target = new Date(`${dateStr}T00:00:00.000Z`);
  return target < todayUTC;
};

// IMPORTANT : route publique en premier pour ne pas être captée par GET /
router.get('/availability', async (req, res) => {
  try {
    const { date, type } = req.query;

    if (!date || !type) {
      return res
        .status(400)
        .json({ message: 'La date et le format de terrain sont requis.' });
    }

     // Pas de créneaux pour les dates déjà passées
    if (isPastDate(date)) {
      return res.json([]);
    }

    if (!['5', '11'].includes(type)) {
      // Pour l’instant on ne gère que 5 et 11 dans la disponibilité
      return res.json([]);
    }

    const fields = await Field.find({ type, isActive: true }).sort({ createdAt: 1 });
    if (!fields.length) {
      return res.json([]);
    }

    const dayStart = new Date(date + 'T00:00:00.000Z');
    const dayEnd = new Date(dayStart);
    dayEnd.setUTCDate(dayEnd.getUTCDate() + 1);

    const reservations = await Reservation.find({
      field: { $in: fields.map((f) => f._id) },
      date: { $gte: dayStart, $lt: dayEnd },
      // Seules les réservations non annulées bloquent un créneau
      status: { $ne: 'cancelled' },
    });

    const bookedByField = new Map();
    for (const r of reservations) {
      const key = String(r.field);
      if (!bookedByField.has(key)) {
        bookedByField.set(key, new Set());
      }
      bookedByField.get(key).add(`${r.startTime}-${r.endTime}`);
    }

    const result = [];
    const baseSlots = type === '11' ? SLOTS_11 : SLOTS_5;
    for (const field of fields) {
      const booked = bookedByField.get(String(field._id)) || new Set();
      for (const [startTime, endTime] of baseSlots) {
        const slotKey = `${startTime}-${endTime}`;
        if (booked.has(slotKey)) continue;
        result.push({
          fieldId: field._id,
          fieldName: field.name,
          type: field.type,
          startTime,
          endTime,
          pricePerHour: field.pricePerHour,
        });
      }
    }
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Erreur lors du calcul des créneaux disponibles' });
  }
});

// Créer une réservation (authentifiée, utilisée côté admin)
router.post('/', requireAuth, async (req, res) => {
  try {
    const { fieldId, date, startTime, endTime } = req.body;

    if (!fieldId || !date || !startTime || !endTime) {
      return res.status(400).json({ message: 'Informations de réservation incomplètes' });
    }

    const field = await Field.findById(fieldId);
    if (!field || !field.isActive) {
      return res.status(404).json({ message: 'Terrain introuvable' });
    }

    // Tarif simple: prix/heure * 1 (pour commencer)
    const totalPrice = field.pricePerHour;

    const reservation = await Reservation.create({
      field: field._id,
      user: req.user._id,
      date,
      startTime,
      endTime,
      totalPrice,
    });

    res.status(201).json(reservation);
  } catch (err) {
    console.error(err);
    if (err.code === 11000) {
      return res.status(409).json({ message: 'Ce créneau est déjà réservé pour ce terrain' });
    }
    res.status(500).json({ message: 'Erreur lors de la création de la réservation' });
  }
});

// Réservations de l'utilisateur connecté
router.get('/me', requireAuth, async (req, res) => {
  try {
    const reservations = await Reservation.find({ user: req.user._id })
      .populate('field')
      .sort({ date: 1, startTime: 1 });
    res.json(reservations);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Erreur lors de la récupération des réservations' });
  }
});

// Vue admin/gestionnaire : toutes les réservations
router.get('/', requireAuth, requireAdminOrManager, async (req, res) => {
  try {
    const reservations = await Reservation.find()
      .populate('field')
      .populate('user', 'name email phone')
      .sort({ date: 1, startTime: 1 });
    res.json(reservations);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Erreur lors de la récupération des réservations' });
  }
});

// Mise à jour d'une réservation (statut, paiement, moyen de paiement)
router.patch('/:id', requireAuth, requireAdminOrManager, async (req, res) => {
  try {
    const { status, paymentStatus, paymentMethod, paidAmount } = req.body;
    const reservation = await Reservation.findById(req.params.id);

    if (!reservation) {
      return res.status(404).json({ message: 'Réservation introuvable' });
    }

    // Seul l'admin peut annuler une réservation
    if (status === 'cancelled' && req.user.role === 'gestionnaire') {
      return res.status(403).json({
        message: "Seul l'administrateur peut annuler une réservation.",
      });
    }

    // Une réservation déjà annulée ne doit plus être modifiable
    if (reservation.status === 'cancelled') {
      return res
        .status(400)
        .json({ message: 'Cette réservation est annulée et ne peut plus être modifiée.' });
    }

    // Interdire l'annulation si un paiement (partiel ou total) a déjà été enregistré
    if (
      status === 'cancelled' &&
      (reservation.paymentStatus === 'partial' || reservation.paymentStatus === 'paid')
    ) {
      return res.status(400).json({
        message: 'Impossible d’annuler une réservation déjà payée (même partiellement).',
      });
    }

    const update = {};
    if (status) update.status = status;
    if (paymentStatus) update.paymentStatus = paymentStatus;
    if (paymentMethod) update.paymentMethod = paymentMethod;
    if (typeof paidAmount === 'number') update.paidAmount = paidAmount;

    if (!Object.keys(update).length) {
      return res.status(400).json({ message: 'Aucune mise à jour fournie.' });
    }

    const updated = await Reservation.findByIdAndUpdate(req.params.id, update, {
      returnDocument: 'after',
    })
      .populate('field')
      .populate('user', 'name email phone');

    res.json(updated);
  } catch (err) {
    console.error(err);
    res
      .status(500)
      .json({ message: "Erreur lors de la mise à jour de la réservation" });
  }
});

// Créer une réservation publique (sans compte, avec coordonnées + choix de paiement)
router.post('/public', async (req, res) => {
  try {
    const { fieldId, date, startTime, endTime, name, email, phone, address, paymentMethod } =
      req.body;

    if (!fieldId || !date || !startTime || !endTime || !name || !phone) {
      return res.status(400).json({
        message: 'Les informations de réservation sont incomplètes (créneau ou coordonnées).',
      });
    }

    if (isPastDate(date)) {
      return res.status(400).json({
        message: 'Impossible de réserver sur une date déjà passée.',
      });
    }

    if (!paymentMethod || !['wave', 'orange_money'].includes(paymentMethod)) {
      return res.status(400).json({
        message: 'Veuillez choisir un moyen de paiement (Wave ou Orange Money).',
      });
    }

    const field = await Field.findById(fieldId);
    if (!field || !field.isActive) {
      return res.status(404).json({ message: 'Terrain introuvable' });
    }

    const totalPrice = field.pricePerHour;

    const reservation = await Reservation.create({
      field: field._id,
      date,
      startTime,
      endTime,
      totalPrice,
      customerName: name,
      customerEmail: email,
      customerPhone: phone,
      customerAddress: address,
      status: 'pending',
      paymentStatus: 'pending',
      paymentMethod,
    });

    const reservationId = reservation._id.toString();
    const baseUrlWave =
      process.env.WAVE_PAYMENT_URL || `https://wave.com/sn/pay?ref=reservation-${reservationId}`;
    const baseUrlOrange =
      process.env.ORANGE_MONEY_PAYMENT_URL ||
      `https://orangemoney.sn/payer?ref=reservation-${reservationId}`;
    const paymentLink =
      paymentMethod === 'wave'
        ? (baseUrlWave.includes('?') ? baseUrlWave : `${baseUrlWave}?id=${reservationId}`)
        : (baseUrlOrange.includes('?') ? baseUrlOrange : `${baseUrlOrange}?id=${reservationId}`);

    res.status(201).json({ reservation, paymentLink });
  } catch (err) {
    console.error(err);
    if (err.code === 11000) {
      return res.status(409).json({ message: 'Ce créneau est déjà réservé pour ce terrain' });
    }
    res.status(500).json({ message: 'Erreur lors de la création de la réservation' });
  }
});

// Création de réservation par admin ou gestionnaire (client au téléphone)
router.post('/admin-create', requireAuth, requireAdminOrManager, async (req, res) => {
  try {
    const { fieldId, date, startTime, endTime, name, email, phone, address } = req.body;

    if (!fieldId || !date || !startTime || !endTime || !name || !phone) {
      return res
        .status(400)
        .json({ message: 'Informations de réservation incomplètes pour le client.' });
    }

    if (isPastDate(date)) {
      return res
        .status(400)
        .json({ message: 'Impossible de créer une réservation sur une date déjà passée.' });
    }

    const field = await Field.findById(fieldId);
    if (!field || !field.isActive) {
      return res.status(404).json({ message: 'Terrain introuvable' });
    }

    const totalPrice = field.pricePerHour;

    const reservation = await Reservation.create({
      field: field._id,
      date,
      startTime,
      endTime,
      totalPrice,
      customerName: name,
      customerEmail: email,
      customerPhone: phone,
      customerAddress: address,
      status: 'confirmed',
      paymentStatus: 'pending',
      paymentMethod: 'admin',
    });

    res.status(201).json(reservation);
  } catch (err) {
    console.error(err);
    if (err.code === 11000) {
      return res.status(409).json({ message: 'Ce créneau est déjà réservé pour ce terrain' });
    }
    res.status(500).json({ message: 'Erreur lors de la création de la réservation par l’admin' });
  }
});

export default router;

