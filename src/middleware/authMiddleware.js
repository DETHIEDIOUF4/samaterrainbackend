import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export const requireAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Token manquant' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || 'dev-secret');
    const user = await User.findById(payload.userId).select('-passwordHash');
    if (!user) {
      return res.status(401).json({ message: 'Utilisateur introuvable' });
    }
    req.user = user;
    next();
  } catch (err) {
    console.error(err);
    res.status(401).json({ message: 'Token invalide ou expiré' });
  }
};

export const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Accès administrateur requis' });
  }
  next();
};

/** Admin ou gestionnaire : créneaux + réservations (valider, marquer payé). Pas d'annulation pour gestionnaire. */
export const requireAdminOrManager = (req, res, next) => {
  if (!req.user) {
    return res.status(403).json({ message: 'Authentification requise' });
  }
  if (req.user.role !== 'admin' && req.user.role !== 'gestionnaire') {
    return res.status(403).json({ message: 'Accès réservé aux administrateurs ou gestionnaires' });
  }
  next();
};

