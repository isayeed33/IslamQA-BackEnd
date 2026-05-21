# IslamQA Backend — Setup Guide

## Prerequisites
- Node.js 22+
- Docker Desktop (for PostgreSQL)
- OpenSSL (for JWT RS256 keys)

## 1. Install dependencies
```bash
npm install
```

## 2. Start PostgreSQL
```bash
docker-compose up -d
```

## 3. Generate JWT keys
```bash
mkdir keys
openssl genrsa -out keys/private.pem 2048
openssl rsa -in keys/private.pem -pubout -out keys/public.pem
```

## 4. Configure environment
```bash
cp .env.example .env
# Edit .env — DATABASE_URL is already set for the Docker container
```

## 5. Run migrations + seed
```bash
npm run db:generate
npm run db:migrate
npm run db:seed
```

## 6. Start dev server
```bash
npm run dev
```

API runs at: http://localhost:3000/api  
Swagger docs: http://localhost:3000/docs

## Default credentials (seeded)
| Email | Password | Role |
|---|---|---|
| admin@islamqa.info | admin123 | Admin |
| editor@islamqa.info | editor123 | Editor |

## Connect islamqa-admin
The admin is already configured to hit `http://localhost:3000/api`.  
Remove `axios-mock-adapter` from the admin and comment out the fake-backend import:

```ts
// In src/index.tsx or main entry — remove this line:
// import "./helpers/fake-backend";
```

Then set:
```
REACT_APP_API_URL=http://localhost:3000/api
```

## Connect islamqa-clone
Add API fetch utilities to replace mock data imports.  
All endpoints return the same field names used in `/src/data/mock.ts`.
