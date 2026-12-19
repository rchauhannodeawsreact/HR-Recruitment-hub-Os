# RecruitHub – HR Recruitment Web App

Full-stack HR recruitment app built with **React + Node/Express + JSON file database**.

Designed to be hosted **for free on Wasmer Edge**.

## Features

- Public job board (list + detail)
- Candidate applications (name, email, phone, resume URL, cover letter)
- Admin login (demo: `admin` / `admin123`)
- Admin dashboard: manage jobs & applications, change status pipeline
- Installable Progressive Web App (PWA) with precached assets and offline shell fallback
- Persistent JSON database (via Wasmer Volume on Edge)

## Project structure

```
hr-recruit/
├── client/          # React + Vite frontend
├── server/          # Express API + serves built frontend
├── data/            # JSON DB (local) / mounted volume on Wasmer
├── app.yaml         # Wasmer Edge app config
├── wasmer.toml      # Wasmer package manifest
└── package.json
```

## Local development

### Prerequisites

- Node.js 20 or later and npm
- Docker Engine or Docker Desktop for container deployment

```bash
# Install everything
npm run install:all

# Terminal 1 – API (port 3000)
cd server && npm run dev

# Terminal 2 – React (port 5173, proxies /api → 3000)
cd client && npm run dev
```

Open http://localhost:5173

The local JSON database is created at `data/db.json` on the first server start.

### Production-like local run

```bash
npm run build:pwa      # builds React + PWA precache manifest into client/dist
npm start              # serves API + static PWA frontend on :3000
```

Or build and start in one step:

```bash
npm run start:pwa
```

Open `http://localhost:3000` (if port `3000` is already in use, run `PORT=3001 npm start` and open `http://localhost:3001`).

## Run with Docker

The [Dockerfile](./Dockerfile) builds the React frontend and packages it with
the Express server in a production image. The database is stored in `/data`,
so mount a named volume to preserve jobs and applications when the container is
replaced.

### Build the image

Run this command from the repository root:

```bash
docker build -t hr-recruit .
```

### Start the container

```bash
docker run --name hr-recruit \
  --publish 3000:3000 \
  --volume hr-recruit-data:/data \
  hr-recruit
```

Open http://localhost:3000. Stop the container with `docker stop hr-recruit`
and start it again with `docker start hr-recruit`; the named volume keeps the
database contents.

To configure affiliate feeds in Docker, pass environment variables at startup:

```bash
docker run --name hr-recruit \
  --publish 3000:3000 \
  --volume hr-recruit-data:/data \
  --env AFFILIATE_FEEDS='[{"id":"partner-board","name":"Partner Board","url":"https://example.com/jobs.json","itemsPath":"jobs"}]' \
  hr-recruit
```

Change the demo admin credentials before using the application in production.
The image includes the project [LICENSE](./LICENSE), whose terms require prior
written approval for deployment or other use.

### Install as a PWA

RecruitHub is packaged as an installable Progressive Web App (`client/public/manifest.webmanifest`, `client/public/sw.js`, and SVG/PNG icons in `client/public/icons/` including `192x192`, `512x512`, `512x512` maskable, and `180x180` Apple touch icons).

During `npm run build` / `npm run build:pwa`, `client/vite.config.js` computes a content hash for the built files in `client/dist/` and injects `CACHE_VERSION` and `PRECACHE_ASSETS` into `client/dist/sw.js`.

After starting the production build over `http://localhost:3000` (or another `PORT`, or `HTTPS` in production; `localhost` is treated as a secure origin):

- Click the **Install App** button in the navbar when the browser fires `beforeinstallprompt`, or use the browser's **Install app** / **Add to Home screen** command.
- The service worker precaches the app shell, icons, and bundled JS/CSS assets for offline startup and SPA navigation fallback (`/index.html`), while `/api/*` requests continue to use the live server.
- Deploying a new build automatically generates a new `CACHE_VERSION` and removes older cached shells on service worker activation.

## Deploy to Wasmer Edge (free)

### 1. Install Wasmer CLI & login

```bash
curl https://get.wasmer.io -sSfL | sh
wasmer login
```

### 2. Build the frontend

```bash
cd hr-recruit
npm run install:all
npm run build
```

### 3. Configure your app name

Edit `app.yaml` and set your own `owner` (Wasmer username) and preferred `name`.

### 4. Deploy

```bash
wasmer deploy
```

Wasmer will:
- Package the Node app
- Create a persistent volume mounted at `/data`
- Give you a live URL: `https://<name>.wasmer.app`

### Important notes for Wasmer

- The JSON database lives at `/data/db.json` (volume).
- Apps are ephemeral; the volume keeps your jobs & applications across restarts.
- Free Hobby plan is enough for personal / demo use.
- Change the default admin password after first deploy (edit the seeded `db.json` or add a change-password endpoint).

## Default admin credentials

```
Username: admin
Password: admin123
```

**Change this before any real use.**

## API overview

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/jobs` | – | List jobs (`?status=open\|all`) |
| GET | `/api/jobs/:id` | – | Job detail |
| GET | `/api/search` | – | Aggregated search with `sort=latest`, `sinceHours`, `source`, `remote`, and `limit` filters |
| GET | `/api/freelance/search` | – | Separate freelance-project aggregator with sector and remote filters |
| POST | `/api/chat` | – | Job-only assistant that searches and explains listings |
| POST | `/api/jobs/:id/apply` | – | Submit application |
| POST | `/api/admin/login` | – | Get token |
| GET | `/api/admin/jobs` | ✓ | All jobs |
| POST | `/api/admin/jobs` | ✓ | Create job |
| PUT | `/api/admin/jobs/:id` | ✓ | Update job |
| DELETE | `/api/admin/jobs/:id` | ✓ | Delete job |
| GET | `/api/admin/applications` | ✓ | List applications |
| PATCH | `/api/admin/applications/:id` | ✓ | Update status |

### Affiliate job feeds

The aggregator pulls listings from Remotive and Arbeitnow. Additional employment or freelance affiliate JSON feeds can be added without code changes using `AFFILIATE_FEEDS`. Configured feeds are synchronized at server startup and every 24 hours, then served from the persistent database snapshot so searches do not depend on the portal being available:

```bash
AFFILIATE_FEEDS='[{"id":"partner-board","name":"Partner Board","url":"https://example.com/jobs.json","itemsPath":"jobs","color":"#8b8cff","kind":"freelance"}]'
```

Use `kind: "job"` (or omit `kind`) for employment portals and `kind: "freelance"` for project portals. The one-shot sync can also be run by an external cron service:

```bash
AFFILIATE_FEEDS='[...]' npm run sync:affiliates
```

For manual or platform-triggered refreshes, an authenticated admin can `POST /api/admin/affiliate-sync`. The latest status is available at `GET /api/admin/affiliate-sync`. Set `AFFILIATE_SYNC_INTERVAL_MS` to change the in-process schedule, or set `AFFILIATE_SYNC_ON_START=false` when an external cron is responsible for the first run.

Each feed item can provide `title`, `company`/`company_name`, `location`, `description`, `url`/`link`, `postedAt`/`published_at`, `skills`/`tags`, and `remote`. The API normalizes records, removes duplicate title/company/location entries, and exposes provider freshness under `freshness` and `providers`.

## License

Proprietary — all rights reserved. Use, copying, modification, deployment, or
distribution requires prior written approval from the project developer(s).
See [LICENSE](./LICENSE) for the full terms.
