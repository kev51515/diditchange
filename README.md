# DidItChange

Monitor any website for changes and get notified when something shifts.

## Quick Start

### 1. Prerequisites
- Node.js 18+
- PostgreSQL running locally (or use a cloud DB)

### 2. Install dependencies
```bash
cd server && npm install
cd ../client && npm install
```

### 3. Configure environment
```bash
cp server/.env.example server/.env
# Edit server/.env with your DATABASE_URL, JWT_SECRET, and SMTP settings
```

### 4. Run database migrations
```bash
cd server
npx prisma migrate dev --name init
```

### 5. Start the app

In one terminal:
```bash
cd server && npm run dev
```

In another terminal:
```bash
cd client && npm run dev
```

Open http://localhost:5173

---

## Stack
- **Frontend**: Vite + React + TypeScript + Tailwind CSS + TanStack Query
- **Backend**: Node.js + Express + TypeScript + Prisma
- **Database**: PostgreSQL
- **Scheduler**: node-cron (polls every minute for due monitors)
- **Email**: Nodemailer (configure any SMTP provider in `.env`)

## Project Structure
```
diditchange/
  client/       ← Vite React frontend
  server/       ← Express API + scheduler
  DESIGN.md     ← Full product design document
```
