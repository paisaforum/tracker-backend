# Instagram Tracker - Backend API

Backend API for Instagram promotion and salary tracking system.

## Tech Stack

- Node.js + Express
- PostgreSQL
- JWT Authentication
- Telegram Bot Integration
- Apify Instagram Scraper

## Setup

1. Install dependencies:
```bash
npm install
```

2. Create `.env` file:
```bash
cp .env.example .env
# Edit .env with your actual values
```

3. Database is already set up on server

4. Start server:
```bash
npm start
```

## Deployment
```bash
cd /opt/tracker/backend
git pull origin main
npm install
pm2 restart tracker-backend
```

## API Endpoints

### Authentication
- POST `/api/auth/login` - User login
- POST `/api/auth/logout` - User logout
- POST `/api/auth/verify-2fa` - Verify 2FA code

### Promotions
- GET `/api/promotions` - Get promotions (filtered by team)
- POST `/api/promotions` - Create promotion (via Telegram webhook)
- PUT `/api/promotions/:id` - Update promotion
- DELETE `/api/promotions/:id` - Delete promotion

### Analytics
- GET `/api/analytics/dashboard` - Dashboard statistics
- GET `/api/analytics/team/:teamId` - Team-specific analytics

### Settings (Admin Only)
- GET `/api/settings` - Get all settings
- PUT `/api/settings` - Update settings

### Teams (Admin Only)
- GET `/api/teams` - Get all teams
- POST `/api/teams` - Create team
- PUT `/api/teams/:id` - Update team
- DELETE `/api/teams/:id` - Delete team

## Environment Variables

See `.env.example` for required variables.