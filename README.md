# IslamQA Backend

REST API for the IslamQA platform — content management, Q&A, articles, books, and more.

**Stack:** Fastify 5 · TypeScript · Prisma · PostgreSQL · Zod · JWT RS256 · AWS S3 / Cloudflare R2

---

## Quick Start

### Prerequisites
- Node.js ≥ 22
- Docker Desktop
- OpenSSL

### 1. Install dependencies
```bash
npm install
```

### 2. Start PostgreSQL
```bash
docker-compose up -d
```

### 3. Generate JWT keys
```bash
mkdir keys
openssl genrsa -out keys/private.pem 2048
openssl rsa -in keys/private.pem -pubout -out keys/public.pem
```

### 4. Configure environment
```bash
cp .env.example .env
# Edit .env as needed — DATABASE_URL is pre-set for the Docker container
```

### 5. Run migrations and seed
```bash
npm run db:generate
npm run db:migrate
npm run db:seed
```

### 6. Start dev server
```bash
npm run dev
```

| URL | |
|---|---|
| `http://localhost:3000/api` | REST API |
| `http://localhost:3000/docs` | Swagger UI |
| `http://localhost:3000/api/health` | Health check |

### Default seeded credentials

| Email | Password | Role |
|---|---|---|
| admin@islamqa.info | admin123 | Admin |
| editor@islamqa.info | editor123 | Editor |

---

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start dev server with hot reload |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run compiled production build |
| `npm run db:generate` | Regenerate Prisma client |
| `npm run db:migrate` | Run migrations (dev) |
| `npm run db:deploy` | Run migrations (production) |
| `npm run db:studio` | Open Prisma Studio |
| `npm run db:seed` | Seed the database |
| `npm run type-check` | Type-check without emitting |

---

## API Routes

All routes are prefixed with `/api`.

| Prefix | Resource |
|---|---|
| `/auth` | Login, logout, refresh token |
| `/questions` | Q&A content |
| `/articles` | Articles |
| `/books` | Books (with PDF/cover upload) |
| `/categories` | Hierarchical categories |
| `/essential` | Essential answers |
| `/knowledge-files` | Downloadable files |
| `/faqs` | FAQs |
| `/search` | Full-text search |
| `/dashboard` | Stats and activity log |
| `/settings` | Site-wide settings |
| `/site-pages` | Static pages (About, etc.) |
| `/corrections` | User-submitted corrections |
| `/user-questions` | User-submitted questions |

---

## Environment Variables

See [.env.example](.env.example) for the full reference. Key variables:

| Variable | Description |
|---|---|
| `PORT` / `HOST` | Server bind address |
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_PRIVATE_KEY_PATH` | Path to RS256 private key |
| `JWT_PUBLIC_KEY_PATH` | Path to RS256 public key |
| `JWT_ACCESS_TOKEN_TTL` | Access token lifetime (e.g. `15m`) |
| `JWT_REFRESH_TOKEN_TTL` | Refresh token lifetime (e.g. `7d`) |
| `S3_*` | S3 / Cloudflare R2 storage config |
| `CORS_ORIGINS` | Comma-separated allowed origins |

---

## Project Structure

```
src/
├── index.ts           # App entry point
├── lib/               # Config, Prisma client, JWT, S3, slugify
├── middleware/        # Auth decorators
├── plugins/           # Fastify plugins (CORS, JWT, rate-limit, Swagger)
├── routes/            # Route handlers (one folder per resource)
├── schemas/           # Zod request/response schemas
└── services/          # Business logic

prisma/
├── schema.prisma      # Database schema
└── seed.ts            # Seed script

keys/
├── private.pem        # RS256 private key (git-ignored)
├── public.pem         # RS256 public key (git-ignored)
├── private.pem.example
└── public.pem.example
```
