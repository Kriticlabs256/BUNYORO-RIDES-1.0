# BUNYORO RIDES — Backend

Node.js + Express + TypeScript + PostgreSQL

## Prerequisites

- Node.js 18+
- PostgreSQL

## Setup

1. Clone the repo and install dependencies:
```bash
cd backend
npm install
```

2. Copy `.env.example` to `.env` and update:
```bash
cp .env.example .env
```

3. Create PostgreSQL database:
```bash
createdb bunyoro
```

## Run

**Development:**
```bash
npm run dev
```

**Tests:**
```bash
npm test
npm run test:watch
```

**Build & start:**
```bash
npm run build
npm start
```

## API Endpoints

### Authentication
- `POST /auth/request-otp` — Request OTP for phone number
- `POST /auth/verify-otp` — Verify OTP and get tokens
- `POST /auth/refresh-token` — Refresh access token
- `POST /auth/logout` — Logout user

### Protected
- `GET /api/profile` — Get current user profile (requires auth)

## Next

- Implement trip/ride management endpoints
- Add real-time WebSocket support
- Integrate payment gateways (Stripe, Paystack, MTN, Airtel)

