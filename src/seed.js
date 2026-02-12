import dotenv from 'dotenv';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import Field from './models/Field.js';
import User from './models/User.js';
import Reservation from './models/Reservation.js';

dotenv.config();

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/gestion-terrain';

const terrains = [
  { name: 'Terrain A - 5', type: '5', pricePerHour: 25000, description: 'Terrain synthétique à 5', amenities: ['Vestiaires', 'Éclairage'] },
  { name: 'Terrain B - 5', type: '5', pricePerHour: 25000, description: 'Terrain synthétique à 5', amenities: ['Vestiaires', 'Parking'] },
  { name: 'Terrain C - 7', type: '7', pricePerHour: 35000, description: 'Terrain synthétique à 7', amenities: ['Vestiaires', 'Éclairage', 'Parking'] },
  { name: 'Terrain D - 11', type: '11', pricePerHour: 50000, description: 'Grand terrain à 11', amenities: ['Vestiaires', 'Éclairage', 'Parking', 'Tribunes'] },
];

async function seed() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('Connexion MongoDB OK');

    // Terrains : supprimer les anciens et insérer les seed
    await Field.deleteMany({});
    const insertedFields = await Field.insertMany(terrains);
    console.log(`${insertedFields.length} terrains créés.`);

    // Compte admin par défaut (si aucun admin n'existe)
    const existingAdmin = await User.findOne({ role: 'admin' });
    if (!existingAdmin) {
      const passwordHash = await bcrypt.hash('admin123', 10);
      await User.create({
        name: 'Administrateur',
        email: 'admin@samaterrain.sn',
        phone: '+221 78 350 50 50',
        passwordHash,
        role: 'admin',
      });
      console.log('Compte admin créé : admin@samaterrain.sn / admin123');
    } else {
      console.log('Un compte admin existe déjà.');
    }

    // Compte gestionnaire de test (si aucun n'existe)
    const existingManager = await User.findOne({ role: 'gestionnaire' });
    if (!existingManager) {
      const managerHash = await bcrypt.hash('gestionnaire123', 10);
      await User.create({
        name: 'Gestionnaire Test',
        email: 'gestionnaire@samaterrain.sn',
        phone: '+221 78 350 50 51',
        passwordHash: managerHash,
        role: 'gestionnaire',
      });
      console.log('Compte gestionnaire créé : gestionnaire@samaterrain.sn / gestionnaire123');
    } else {
      console.log('Un compte gestionnaire existe déjà.');
    }

    // Optionnel : 1 ou 2 réservations de démo pour voir des créneaux occupés
    const field5 = insertedFields.find((f) => f.type === '5');
    if (field5) {
      const tomorrow = new Date();
      tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
      tomorrow.setUTCHours(0, 0, 0, 0);
      await Reservation.deleteMany({});
      await Reservation.create({
        field: field5._id,
        date: tomorrow,
        startTime: '18:00',
        endTime: '19:00',
        totalPrice: field5.pricePerHour,
        customerName: 'Client démo',
        customerPhone: '+221 77 123 45 67',
        status: 'confirmed',
        paymentStatus: 'paid',
      });
      console.log('1 réservation de démo créée (créneau 18h-19h demain sur un terrain à 5).');
    }

    console.log('Seed terminé.');
  } catch (err) {
    console.error('Erreur seed:', err);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
}

seed();
