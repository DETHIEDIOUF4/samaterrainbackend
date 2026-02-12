## Backend API - Gestion de terrain synthétique

Backend Node.js/Express/MongoDB pour **SAMA TERRAIN**, plateforme de réservation de terrains synthétiques.

### Installation

```bash
cd backend
npm install
cp .env.example .env
```

Éditez le fichier `.env` avec votre propre URL MongoDB et un `JWT_SECRET` sécurisé.

### Scripts

- `npm run dev` : démarrer l’API en mode développement (avec `nodemon`)
- `npm start` : démarrer l’API en mode production
- `npm run seed` : créer les terrains de démo + compte admin (email: **admin@samaterrain.sn**, mot de passe: **admin123**). À lancer une fois pour pouvoir se connecter à l’espace gestionnaire.

### Endpoints principaux

- `POST /api/auth/register` : inscription joueur
- `POST /api/auth/login` : connexion (joueur ou admin)
- `GET /api/auth/me` : profil utilisateur courant
- `GET /api/fields` : liste des terrains actifs
- `POST /api/fields` : créer un terrain (admin)
- `PUT /api/fields/:id` : mettre à jour un terrain (admin)
- `DELETE /api/fields/:id` : supprimer un terrain (admin)
- `POST /api/reservations` : créer une réservation (joueur connecté)
- `GET /api/reservations/me` : réservations du joueur connecté
- `GET /api/reservations` : liste de toutes les réservations (admin)

