# DS Research Project System — Ubuntu 22.04.5 LTS install guide

**Courses:** DSC6002 (MSDS), DSC6022 (MSAIFS)  
**Audience:** department operations (production host)  
**OS:** Ubuntu 22.04.5 LTS (same as Capstone)  
**App layout:** Next.js on `127.0.0.1:3020`, Express API on `127.0.0.1:3021`, Apache or nginx on 80/443, MySQL 8 on localhost. Public pages live under **`/research`** so Capstone (`/capstone`) and other sites can keep their paths on the same hostname.

Replace every `REPLACE_*` value for the production host. Do not commit `.env` files. Do not run `backend/scripts/seed-demo.ts` on this host.

---

## What we still need from operations

You can install Node, MySQL, and the app **before** a public URL exists. Test on the server with `curl http://127.0.0.1:3020/research`. Fill in the hostname only when staff will open the site in a browser (cookies and email links need `https://…`).

| Item | When it is needed |
|---|---|
| Public HTTPS hostname | Before go-live (nginx `server_name`, `FRONTEND_ORIGIN`, `SYSTEM_URL`). Not required to start the install |
| TLS certificate | Same moment as the public URL. Until then, do not point users at HTTP |
| May this host send SMTP to `144.214.39.179:25`? | Needed for mail. The website works without it |
| Linux account that will own `/opt/ds-research` | During install (sudo for apt, nginx, systemd) |
| How the zip / git copy of the project will arrive | During install |

If this machine already runs the Capstone system, **skip sections 0–1** (Node, MySQL server, nginx/Apache). Create only the `research` database in section 2, then continue from section 3. Add a `/research` proxy beside the existing `/capstone` proxy — do **not** replace `ProxyPass /capstone`.

---

## 0. Check the OS

```bash
lsb_release -a
# Distributor ID: Ubuntu
# Description:    Ubuntu 22.04.5 LTS
```

Use a sudo-capable account for the rest.

---

## 1. Packages

Ubuntu 22.04’s default Node is too old. Install **Node.js 20 LTS**, MySQL 8, nginx, git, and build tools.

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl gnupg git build-essential nginx mysql-server

curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

node -v    # v20.x
npm -v
mysql --version
nginx -v
```

Enable MySQL and nginx:

```bash
sudo systemctl enable --now mysql
sudo systemctl enable --now nginx
```

If Apache already serves the public hostname, skip nginx and use section 8.2.

---

## 2. MySQL database

```bash
sudo mysql
```

In the MySQL prompt (choose a strong password and keep it):

```sql
CREATE DATABASE research CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'research'@'localhost' IDENTIFIED BY 'REPLACE_DB_PASSWORD';
GRANT ALL ON research.* TO 'research'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

Check:

```bash
mysql -u research -p -e "SHOW DATABASES;"
```

Do **not** reuse the Capstone `capstone` database.

---

## 3. Application files

Pick one.

**Zip:**

```bash
sudo mkdir -p /opt/ds-research
sudo chown "$USER":"$USER" /opt/ds-research
unzip -d /opt/ds-research REPLACE_PATH_TO_ZIP
# If the zip contains a single top folder, move its contents up so that
# /opt/ds-research/backend and /opt/ds-research/frontend both exist.
```

**Git (if you have access):**

```bash
sudo mkdir -p /opt/ds-research
sudo chown "$USER":"$USER" /opt/ds-research
git clone REPLACE_GIT_URL /opt/ds-research
```

Confirm:

```bash
ls /opt/ds-research/backend /opt/ds-research/frontend
```

On the live department host the app may later live at **`/var/www/html/webapp/research`**. Use that path in later updates (section 12) if that is where the zip is unpacked.

---

## 4. Backend environment

```bash
cd /opt/ds-research/backend
cp .env.example .env
nano .env
```

Set **exactly** (no trailing slash on the public URL):

```
NODE_ENV=production
PORT=3021
LISTEN_HOST=127.0.0.1
DATABASE_URL="mysql://research:REPLACE_DB_PASSWORD@127.0.0.1:3306/research"
SESSION_SECRET="REPLACE_WITH_A_LONG_RANDOM_STRING"
FRONTEND_ORIGIN="https://REPLACE_PUBLIC_HOSTNAME"
SYSTEM_URL="https://REPLACE_PUBLIC_HOSTNAME/research"
TRUST_PROXY=1
MAIL_FROM="ds.go@cityu.edu.hk"
SMTP_HOST="144.214.39.179"
SMTP_PORT=25
SMTP_SECURE="false"
SMTP_USER=""
SMTP_PASS=""
```

Create a session secret:

```bash
openssl rand -hex 32
```

Paste that into `SESSION_SECRET`. If `SESSION_SECRET` is empty or still `dev-only-change-me`, the API will refuse to start.

`SYSTEM_URL` replaces `{system_link}` in every email template when a message is sent. It must include **`/research`** (the login page). `FRONTEND_ORIGIN` is the origin only — scheme + host, **no** `/research` and no trailing slash. Restart the API after you change either value. Do not type the hostname into each template — keep `{system_link}` in the body.

Leave `frontend/.env.local` **unset**. The browser must call same-origin `/research/api` (proxy → Next → `127.0.0.1:3021`).

---

## 5. Install, migrate, build

Install **including** development packages (`prisma`, `typescript`, `tsx` are needed to migrate, build, and create the first staff user).

If the host has about 4 GB of RAM and `next build` is killed, add 2 GB of swap first:

```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
```

This app uses **Prisma 6** (`prisma` and `@prisma/client` are `6.19.3` in `backend/package.json`). Always run **`npm ci` first** so the CLI comes from `node_modules`. Do not `npx prisma` (that can pull Prisma 7). Do not `npm i -g prisma`.

```bash
cd /opt/ds-research/backend
npm ci
npm run db:generate
npm run db:deploy
npm run build
npm test

cd /opt/ds-research/frontend
npm ci
npm run build
```

`migrate deploy` is for an **empty** database. Do not run `prisma db push` on production. Do not run `npm run db:seed` on production.

---

## 6. First staff account

Production MySQL starts empty. Create the first staff user (CHUNG Ken — same EID and email as Capstone):

```bash
cd /opt/ds-research/backend
npx tsx scripts/bootstrap-staff.ts \
  --eid=chuchung \
  --firstName=Ken \
  --lastName=CHUNG \
  --email=chuchung@cityu.edu.hk
```

Sign in with EID **chuchung**. The default password is that EID (the command does not print it). Then use User Management for everyone else. Do **not** run `scripts/seed-demo.ts`.

---

## 7. systemd services (survive reboot)

Unit files are also in [`deploy/`](../deploy/) with `REPLACE_LINUX_USER` placeholders.

API:

```bash
sudo tee /etc/systemd/system/ds-research-api.service >/dev/null <<'EOF'
[Unit]
Description=DS Research Project API
After=network.target mysql.service
Requires=mysql.service

[Service]
Type=simple
WorkingDirectory=/opt/ds-research/backend
Environment=NODE_ENV=production
EnvironmentFile=/opt/ds-research/backend/.env
ExecStart=/usr/bin/node dist/index.js
Restart=on-failure
RestartSec=5
User=REPLACE_LINUX_USER
Group=REPLACE_LINUX_USER

[Install]
WantedBy=multi-user.target
EOF
```

Frontend (Next must start **after** the API so `/api` rewrites work):

```bash
sudo tee /etc/systemd/system/ds-research-web.service >/dev/null <<'EOF'
[Unit]
Description=DS Research Project frontend
After=network.target ds-research-api.service
Requires=ds-research-api.service

[Service]
Type=simple
WorkingDirectory=/opt/ds-research/frontend
Environment=NODE_ENV=production
ExecStart=/usr/bin/npx next start -H 127.0.0.1 -p 3020
Restart=on-failure
RestartSec=5
User=REPLACE_LINUX_USER
Group=REPLACE_LINUX_USER

[Install]
WantedBy=multi-user.target
EOF
```

Replace `REPLACE_LINUX_USER` with the account that owns `/opt/ds-research` (the same `$USER` you used above). Then:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now ds-research-api
sudo systemctl enable --now ds-research-web
sudo systemctl status ds-research-api ds-research-web --no-pager
```

Quick local check (on the server):

```bash
curl -sS http://127.0.0.1:3021/api/health
curl -sS -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3020/research
```

---

## 8. Reverse proxy (nginx or Apache) + TLS

The API (`127.0.0.1:3021`) and Next.js (`127.0.0.1:3020`) bind to localhost on purpose. Staff open **`/research`** on **80/443**. A reverse proxy must forward `/research` to `http://127.0.0.1:3020/research` and must **not** take over `/` (leave `/` for any other site on this hostname, including Capstone at `/capstone`). Do **not** publish ports 3020 or 3021.

If the host **already uses Apache** for `galaxy.ds.cityu.edu.hk` (or another name), **do not install nginx**. Add a `/research` proxy (section 8.2) beside the existing DocumentRoot and beside `/capstone` if Capstone is already there.

Users must hit **HTTPS** for production login. With `NODE_ENV=production` the login cookie is `Secure`; HTTP login will not stick.

### 8.1 nginx

Put the CityU certificate at (example paths — change if your certs live elsewhere):

- `/etc/ssl/certs/ds-research.crt`
- `/etc/ssl/private/ds-research.key`

If this host already has a TLS vhost for Capstone, reuse that certificate and add a `location /research` block to the existing site instead of a new `server` block.

Site config (new vhost only when this hostname is dedicated):

```bash
sudo tee /etc/nginx/sites-available/ds-research >/dev/null <<'EOF'
server {
    listen 80;
    listen [::]:80;
    server_name REPLACE_PUBLIC_HOSTNAME;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
   server_name REPLACE_PUBLIC_HOSTNAME;

    ssl_certificate     /etc/ssl/certs/ds-research.crt;
    ssl_certificate_key /etc/ssl/private/ds-research.key;

    location /research {
        proxy_pass http://127.0.0.1:3020;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
EOF

sudo ln -sf /etc/nginx/sites-available/ds-research /etc/nginx/sites-enabled/ds-research
sudo nginx -t
sudo systemctl reload nginx
```

### 8.2 Apache (if this host already serves the public name)

Skip nginx. Enable the proxy modules. **Do not** `ProxyPass /` — that would hide the other site at the DocumentRoot. Only proxy **`/research`**. Keep existing `ProxyPass /capstone` lines if Capstone is already deployed.

```bash
sudo a2enmod proxy proxy_http proxy_wstunnel headers
```

Add these lines to the existing vhost (Alicia’s site stays at `/`; Capstone stays at `/capstone`):

```apache
    ProxyPreserveHost On
    RequestHeader set X-Forwarded-Proto "http"
    ProxyPass /research http://127.0.0.1:3020/research
    ProxyPassReverse /research http://127.0.0.1:3020/research
```

```bash
sudo apache2ctl configtest
sudo systemctl reload apache2
```

For HTTPS, use the same `ProxyPass /research` in the SSL vhost and set `X-Forwarded-Proto` to `https`. Keep the CityU certificate on the Apache vhost as you already do for other sites on this host.

Then set in `backend/.env` (no trailing slash):

```
FRONTEND_ORIGIN="http://galaxy.ds.cityu.edu.hk"
SYSTEM_URL="http://galaxy.ds.cityu.edu.hk/research"
```

Use `https://galaxy.ds.cityu.edu.hk` and `https://galaxy.ds.cityu.edu.hk/research` once TLS is on this vhost. Restart `ds-research-api` after editing `.env`. Rebuild the frontend (`cd frontend && npm ci && npm run build`) so Next.js is built with the `/research` prefix, then restart `ds-research-web`.

Firewall: allow 80 and 443 only. Do **not** publish 3020, 3021, or 3306.

```bash
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
sudo ufw status
```

If TLS is not ready yet, you can test on the server with `curl http://127.0.0.1:3020/research` but do not point staff at plain HTTP. Production login cookies are `Secure`, so they only stick over HTTPS.

---

## 9. Confirm

From a browser (or from another machine):

1. `https://REPLACE_PUBLIC_HOSTNAME/research` — login page  
2. `https://REPLACE_PUBLIC_HOSTNAME/research/api/health` — API is up  
3. Sign in with the staff EID from step 6  
4. Send a test email: **Email Log** should show the public URL including `/research`, not `{system_link}` and not localhost (`SYSTEM_URL` must be that `https://…/research` address)

If login immediately sends you back to the login page, `FRONTEND_ORIGIN` does not match the HTTPS origin (no `/research` on that variable), or TLS is missing.

---

## 10. Mail

The API checks SMTP when it starts (`journalctl -u ds-research-api -n 50`). If the relay refuses this host, the website still works; mail will not go out until `144.214.39.179:25` is allowed from this host.

Every stock template includes `{system_link}`. On the production host that placeholder is replaced with `SYSTEM_URL` (the public HTTPS login URL). After the hostname is known:

1. Set `FRONTEND_ORIGIN` to `https://REPLACE_PUBLIC_HOSTNAME` and `SYSTEM_URL` to `https://REPLACE_PUBLIC_HOSTNAME/research` (no trailing slash) in `/opt/ds-research/backend/.env`
2. `sudo systemctl restart ds-research-api`
3. Send a test email and confirm **Email Log** shows that URL, not `{system_link}` and not localhost

Do not run SMTP tests against the live relay unless asked.

---

## 11. After it is up (staff in the UI)

1. Programme Management — add **MSDS** with **DSC6002** and **MSAIFS** with **DSC6022** if they are missing (migrate does not seed them; do not run `seed-demo.ts`)  
2. Stage Management — set the academic year, Enable / Start round 1  
3. User Management (professors, students, other staff)  
4. Supervision Quota — every **Active** professor needs allocated seats > 0 before round 1 can start  
5. Topics  
6. **User Manual Management** — replace only if you have newer booklets  
7. Send a test email and open **Email Log**

---

## 12. Later updates

On the live host the app may be **`/var/www/html/webapp/research`** (not `/opt/ds-research`). Unpack the zip so that folder still contains `backend/` and `frontend/`. **Keep** the live `backend/.env` and `backend/uploads/manuals/`. Do **not** recreate MySQL. Do **not** run `bootstrap-staff.ts` or `seed-demo.ts`. Do **not** change Apache unless `/research` has broken.

Use **`npm run db:generate`** and **`npm run db:deploy`** after `npm ci`. Do not `npx prisma` (that can pull Prisma 7). `migrate deploy` does not wipe student data. Already-applied migrations are skipped.

The session cookie is `ds_research.sid` with **`Path=/`**. Do not set the cookie path to `/research` — Express only sees `/api`, so login would fail. While the public URL is still **HTTP**, the cookie uses `secure: "auto"` so a login on HTTP can stick; do not force `Secure`-only cookies until HTTPS is in front. Apache must `ProxyPass /research` only (not `/`). `SYSTEM_URL` should end with `/research`. `FRONTEND_ORIGIN` is the origin with **no** path.

Login is **EID exact case**.

```bash
cd /var/www/html/webapp/research
# unpack zip over this folder; keep backend/.env and backend/uploads/manuals
cd backend
npm ci
npm run db:generate
npm run db:deploy
npm run build
cd ../frontend
npm ci
npm run build
sudo systemctl restart ds-research-api
sudo systemctl restart ds-research-web
```

If this host shares the hostname with Capstone, confirm Apache still has `ProxyPass /capstone` and `ProxyPass /research` as separate lines (not `ProxyPass /`).

---

## 13. Backup

The app does not back itself up. Dump MySQL on a schedule, for example:

```bash
mysqldump -u research -p research > /var/backups/research-$(date +%F).sql
```
