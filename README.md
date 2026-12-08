# Portfolio Backend — API REST NestJS

API REST versionnée (`v1`) et documentée sous Swagger pour la plateforme Portfolio Full-Stack de **Rindra Léon**.

## Architecture

Projet indépendant basé sur **NestJS 11**, **TypeScript**, **PostgreSQL** et **TypeORM** (migrations strictes, `synchronize: false`).

### Modules inclus

| Module | Rôle |
| --- | --- |
| `auth` | Authentification JWT (Access Token + Refresh Token rotatif HttpOnly), changement de mot de passe |
| `users` | Gestion des utilisateurs et RBAC (`ADMIN`, `EDITOR`, `VIEWER`) |
| `projects` | Gestion complète des projets (brouillon/publié/archivé, vedette, galerie, contexte, architecture, résultats, réordonnancement) |
| `categories` | Catégories de projets avec slug, couleur et ordre |
| `technologies` | Technologies utilisées et relations projets |
| `skills` | Compétences techniques avec niveau, catégorie et années d’expérience |
| `experiences` | Expériences professionnelles (publié/brouillon/archivé, ordre) |
| `education` | Formations et certifications avec liens de vérification |
| `profile` | Profil personnel, statistiques Hero, services, méthode, témoignages et gestion du CV PDF |
| `contact` | Formulaire public anti-spam (honeypot + rate limit), persistance PostgreSQL, notifications SMTP admin & visiteur, suivi statut & retry, réponse depuis le back-office |
| `media` | Upload sécurisé (vérification magic bytes), conversion & compression WebP via Sharp, stockage S3/MinIO ou local persistant |
| `settings` | Paramètres globaux du site et configuration SEO complète |
| `dashboard` | Statistiques agrégées en temps réel (KPIs, projets, messages, activités) |
| `activity-logs` | Journal d’audit complet de toutes les actions administratives |
| `health` | Vérification de santé (`GET /api/v1/health`) PostgreSQL, stockage et SMTP |

## Sécurité

- `helmet` activé et en-tête `X-Powered-By` désactivé.
- Validation stricte via `class-validator` (`whitelist`, `forbidNonWhitelisted`, `transform`).
- Rate limiting global et renforcé sur `/auth/*` et `/contact` (`@nestjs/throttler`).
- CORS sécurisé par liste d’origines autorisées (`CORS_ORIGINS`).
- JWT Access Token court + Refresh Token rotatif stocké hashé (`bcrypt`) en PostgreSQL et transmis en cookie `HttpOnly`.
- RBAC (`JwtAuthGuard`, `RolesGuard`).
- Identifiants SMTP et stockage strictement isolés dans les variables d’environnement backend.

## Installation & Configuration locale

```bash
cp .env.example .env
npm install
```

Démarrer PostgreSQL et MinIO avec Docker :

```bash
docker compose up -d
```

Exécuter les migrations TypeORM et le seed initial :

```bash
npm run migration:run
npm run seed
```

Démarrer le serveur en développement :

```bash
npm run start:dev
```

## Variables d’environnement

Consulter `.env.example` pour la liste complète des variables (PostgreSQL, JWT, MinIO/S3, SMTP Nodemailer, CORS, Rate Limiting, Seed admin). Ne jamais commiter `.env`.

## Commandes disponibles

| Commande | Description |
| --- | --- |
| `npm run start:dev` | Démarre l’API en mode watch |
| `npm run build` | Compile TypeScript dans `dist/` |
| `npm run start:prod` | Démarre l’API compilée |
| `npm run typecheck` | Vérifie le typage TypeScript strict |
| `npm run lint` | Exécute ESLint |
| `npm run test` | Exécute les tests unitaires Jest |
| `npm run test:e2e` | Exécute les tests E2E contre PostgreSQL |
| `npm run migration:run` | Applique les migrations TypeORM en attente |
| `npm run migration:revert` | Annule la dernière migration |
| `npm run seed` | Initialise l’admin (dev/test) et les données de démonstration (idempotent) |
| `npm run create-admin` | Crée l’administrateur de production (mot de passe saisi de façon masquée) |
| `npm run create-admin:prod` | Même chose depuis l’image buildée (`node dist/database/create-admin.js`) |

## Documentation API (Swagger)

Une fois démarré :

- API REST v1 : `http://localhost:4000/api/v1`
- Documentation Swagger : `http://localhost:4000/api/docs`
- Health check : `http://localhost:4000/api/v1/health`

## Déploiement en production

1. Définir `NODE_ENV=production`, `COOKIE_SECURE=true`, des secrets JWT aléatoires (≥ 32 caractères) et les identifiants PostgreSQL/SMTP. Pour un stockage AWS S3, configurer `STORAGE_DRIVER=s3`, `S3_BUCKET`, `AWS_REGION`, `AWS_ACCESS_KEY_ID` et `AWS_SECRET_ACCESS_KEY`. Ajouter `AWS_ENDPOINT_URL_S3` uniquement pour un fournisseur compatible S3. `S3_PUBLIC_URL` est facultatif : le laisser vide permet de servir les fichiers via l’API, sans rendre le bucket public. Pour MinIO, configurer `STORAGE_DRIVER=minio` et les variables `MINIO_*`.
2. Exécuter `npm run migration:run` avant le démarrage du conteneur.
3. Créer le premier administrateur sans passer par le seed :
   - depuis les sources : `npm run create-admin`
   - depuis l’image buildée : `npm run create-admin:prod`
   - le mot de passe est demandé de façon masquée (pas de secret dans `.env` ni dans l’historique)
   - ajouter `--reset-password` pour changer le mot de passe d’un admin existant
4. Ne pas lancer `npm run seed` en production : il crée des données de démonstration et, par défaut, n’y injecte plus d’admin.
5. Construire et lancer via `Dockerfile` (`docker build -t portfolio-backend .`).
