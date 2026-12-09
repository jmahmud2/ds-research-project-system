# Environment variables

Copy `backend/.env.example` to `backend/.env`, then fill in real values. Do not commit `.env` or `.env.local`.

Next.js 15, Express 5, Prisma 6.19.3, MySQL 8.

Laptop ports are **3020** (Next.js) and **3021** (API). Public path is **`/research`**. Session cookie is `ds_research.sid`.

## Backend (`backend/.env`)

| Variable | What to obtain |
|---|---|
| `DATABASE_URL` | MySQL 8 URL: `mysql://USER:PASSWORD@HOST:3306/DATABASE`. Local database name `research`, user `research`. |
| `SESSION_SECRET` | A long random string. |
| `SMTP_HOST` | Department mail relay: `144.214.39.179`. |
| `SMTP_PORT` | `25`. |
| `SMTP_SECURE` | `false`. |
| `SMTP_USER` / `SMTP_PASS` | Leave empty. This relay does not use a username or password. |
| `MAIL_FROM` | Always `ds.go@cityu.edu.hk`. |
| `PORT` | API port. Local default `3021`. |
| `LISTEN_HOST` | Bind address. Default `0.0.0.0`. |
| `FRONTEND_ORIGIN` | Browser origin of the Next.js app (scheme + host, **no path**). Dev: `http://localhost:3020`. |
| `SYSTEM_URL` | Login page URL for mail. Production will include `/research`. |
| `NODE_ENV` | `development` on the laptop, `production` on the live host. |
| `TRUST_PROXY` | `1` when HTTPS sits in front. `0` for local HTTP. |

## Frontend (`frontend/.env.local`)

Leave this file unset on a typical laptop. The rewrite in `next.config.ts` sends `/research/api` to `127.0.0.1:3021`.

| Variable | What to obtain |
|---|---|
| `NEXT_PUBLIC_BASE_PATH` | Public URL prefix. Default `/research`. Set to an empty string only if this copy must be served at `/`. |

## Local MySQL

```sql
CREATE DATABASE research CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'research'@'localhost' IDENTIFIED BY 'REPLACE_DB_PASSWORD';
GRANT ALL ON research.* TO 'research'@'localhost';
FLUSH PRIVILEGES;
```

Then, in `backend`: `npm run db:generate`, `npm run db:deploy`, and `npm run db:seed`.
