# NtsPrints — Setup, database & operations guide

How to run, deploy, back up and look after the app. For how the pieces fit together, see [ARCHITECTURE.md](ARCHITECTURE.md).

---

## 1. Requirements

| | |
|---|---|
| Node.js | **22.13 or newer**. Hostinger uses 24.x. The database is Node's built-in SQLite (`node:sqlite`), so there is nothing else to install. |
| npm packages | only `express` |
| Build step | none: the files in `public/` are served as they are |

---

## 2. Run it on your computer

```bash
npm install
```

```bash
ADMIN_USER=admin ADMIN_PASSWORD='choose-a-password' npm start
```

- Site: http://localhost:3000
- Admin panel: http://localhost:3000/admin/panel

`npm run dev` restarts the server automatically whenever a file changes.

Node prints `ExperimentalWarning: SQLite is an experimental feature`. That is normal for the built-in SQLite and harmless.

---

## 3. Environment variables

| Variable | Default | What it does |
|---|---|---|
| `ADMIN_USER` | `admin` | admin username |
| `ADMIN_PASSWORD` | falls back to `ADMIN_PIN`, then `1234` | admin password. **Always set it in production.** The server logs a warning while it uses the default. |
| `DATA_DIR` | `~/ntsprints-data` | folder for the database and uploads. Keep it **outside** the app folder. |
| `PORT` | `3000` | Hostinger sets this automatically |
| `WEB3FORMS_KEY` | the shop's key (in `server.js`) | Web3Forms access key: the shop gets an email for every new request. Set it to override the key, or set it empty to turn the emails off. See "Email alerts" below. |
| `SITE_URL` | `https://nts-prints.gr` | address used for the admin link inside those emails |

### Email alerts (Web3Forms)

- **What it does:** every new quote or contact request also sends an email to the shop. The email has the request number, the customer's details, the order and the message, plus a link to the admin panel. Replying to it goes straight to the customer (`replyto`).
- **What it doesn't do:** the customer gets no email, only the on-screen confirmation. Logos and mockups are not attached; they stay in the admin panel.
- **How it works:**
  - Web3Forms' free plan (250 emails a month) only accepts browser-side submissions.
  - So the server saves the request first, then returns the email fields (`notify`) in the `/api/leads` response.
  - The visitor's browser then posts those fields to `api.web3forms.com`, fire-and-forget (`notifyShop()` in `public/js/quote.js`).
  - If that call fails (an ad blocker, for example), the request is still saved. It just won't produce an email.
- **Set up:** done. The Web3Forms form "NtsPrints Website" (account `info.ntsprints@gmail.com`, domain `nts-prints.gr`) has its key as the default in `server.js`.
  - To change the key without a code change, set `WEB3FORMS_KEY` in Hostinger and restart the app.
  - Submissions from other domains (localhost, the old preview URL) may be rejected by Web3Forms.
- **The key is public by design:** Web3Forms only ever emails the account owner, so having it in the public repo is fine.

If `DATA_DIR` can't be written to, the app falls back to `./data` inside the app folder and logs a warning. The admin panel footer then shows a red warning, because a redeploy can delete that folder. Set `DATA_DIR` to a writable folder outside the app.

---

## 4. Deployment (Hostinger)

- **How it deploys:** Hostinger's Node.js app is connected to the GitHub repo `markkopoulos/nts-print-application` and **redeploys automatically on every push or merge to `main`**.
- **Settings:** framework Express, entry file `server.js`, package manager npm, Node 24.x.
- **Environment variables:** set `ADMIN_USER`, `ADMIN_PASSWORD`, `WEB3FORMS_KEY` (email alerts) and, optionally, `DATA_DIR` in Hostinger's panel (Node.js app → Environment variables), then restart the app.
- **Domain:** `https://nts-prints.gr`, connected to the app in hPanel (Websites → Manage → Connect domain). Hostinger provides the SSL certificate. If the domain ever changes, update the address in `public/index.html` (canonical, `og:url`, `og:image`), `public/privacy-policy.html`, `public/terms.html`, `public/robots.txt` and `public/sitemap.xml`.
- **After a deploy:** open the site and `/admin/panel`, and check the admin footer. It shows where the data is stored, how many requests exist and the Node version.

---

## 5. The database

### Where it is

```
DATA_DIR/                      (default: ~/ntsprints-data)
├── ntsprints.db               SQLite database
├── ntsprints.db-wal / -shm    SQLite working files (normal, keep them with the .db)
└── uploads/                   customer logos, mockups, attachments (random file names)
```

The admin panel footer shows the exact path.

### Tables

| Table | Holds | Columns |
|---|---|---|
| `leads` | every quote request and contact message | `id`, `created_at`, `type` (`quote` / `contact`), `status` (`new` / `contacted` / `completed`), `data` (the whole request as JSON) |
| `events` | anonymous analytics (page views, studio use, form opens and sends) | `day`, `ts`, `name`, `visitor` (daily hash), `ref`, `path` |
| `meta` | small internal flags | the daily analytics salt, one-time migration markers |

[ARCHITECTURE.md](ARCHITECTURE.md#4-data-model) lists every field inside `leads.data`.

### Looking at the data

The easiest way is the admin panel: open a request, change its status, export a CSV.

For direct access, open a terminal on the server. Hostinger's SSH works, if your plan has it.

```bash
node -e "
const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync(process.env.HOME + '/ntsprints-data/ntsprints.db', { readOnly: true });
console.table(db.prepare('SELECT id, created_at, type, status FROM leads ORDER BY created_at DESC LIMIT 20').all());
"
```

If the `sqlite3` command-line tool is installed:

```bash
sqlite3 ~/ntsprints-data/ntsprints.db "SELECT id, created_at, status, json_extract(data, '$.name') AS name FROM leads ORDER BY created_at DESC;"
```

### Backups

Everything lives in one folder, so a backup is a copy of it. The safest way is with the app stopped, or using SQLite's own backup so the copy is consistent while the app runs:

```bash
node -e "
const { DatabaseSync, backup } = require('node:sqlite');
const db = new DatabaseSync(process.env.HOME + '/ntsprints-data/ntsprints.db');
backup(db, process.env.HOME + '/ntsprints-backup-' + new Date().toISOString().slice(0,10) + '.db').then(() => console.log('done'));
"
```

```bash
tar czf ~/ntsprints-uploads-$(date +%F).tgz -C ~/ntsprints-data uploads
```

Keep backups somewhere other than the server too, for example download them now and then.

### Restore

1. Stop the app in Hostinger.
2. Put the backup `.db` file back as `DATA_DIR/ntsprints.db`, and remove the old `ntsprints.db-wal` and `ntsprints.db-shm` if present.
3. Extract the uploads archive into `DATA_DIR/uploads/`.
4. Start the app.

### Moving to another server

Copy the whole `DATA_DIR` folder, set `DATA_DIR` on the new server if the path differs, and start the app.

### Automatic housekeeping

- **Analytics salt:** the salt used to make the anonymous visitor hash is replaced every day, so visitors can't be followed across days.
- **Analytics retention:** analytics older than **400 days** are deleted automatically.
- **Deleted requests:** deleting a request in the admin panel also deletes its uploaded files.
- **One-time steps on start-up:**
  - The server imports any old file-based data (`data/leads.json`, `data/uploads/`) once.
  - It removes the three demo requests that came with the original template (`Q-094474`, `LEAD-1001`, `LEAD-1002`, matched by id **and** email).

### Changing the data model

Requests are stored as JSON, so **adding a field needs no database migration**:
1. Send the new field from `public/js/quote.js`.
2. Accept and clean it in `POST /api/leads` in `server.js`.
3. Show it in `public/js/admin.js`.

Only add real columns if you need to sort or filter on them in SQL. Do that with `ALTER TABLE` in `db.js`, guarded by a `meta` flag like `legacy_import_v1`.

---

## 6. Admin panel

- **Address:** `https://<your-domain>/admin/panel`. It isn't linked anywhere on the site, and `/admin` shows the normal home page.
- **Sign-in:** with `ADMIN_USER` / `ADMIN_PASSWORD`. The session lasts 12 hours, and a server restart or redeploy signs you out.
- **Too many attempts:** after 10 wrong passwords from the same connection, sign-in is blocked for 15 minutes.
- **Features:**
  - KPIs and a 30-day chart.
  - Traffic funnel (visitors → studio → logo upload → quote opened → quote sent) and top referrers.
  - Requests list: search, filters, status, delete, request details with the mockup and downloadable files, and CSV export (opens in Excel with Greek characters intact).

To change the admin address, edit `ADMIN_PATH` in `server.js`.

---

## 7. Content you'll want to change

| What | Where |
|---|---|
| Greek texts | `public/index.html`, Greek is the default and used for SEO |
| English texts | `EN` dictionary in `public/js/i18n.js`. Texts only used in JavaScript have both languages in `EL` / `EN` there. |
| Garments, colours, print positions, sizes, techniques | `public/js/catalog.js`. Each garment lists its own `colors` and `placements`. |
| Reviews | `#reviews` section in `public/index.html`. The short ones also scroll in the bar under the hero. |
| Portfolio photos & videos | `public/assets/work/` (made with `tools/work/build.py`), plus the cards in `index.html` — see below |
| Logo / favicon | `public/assets/logo-mark*.webp`, `favicon-64.png`, `apple-touch-icon.png` |

### Portfolio ("Τα έργα μας")

1. Put the original photos/videos (JPG, HEIC, MOV straight from the phone) in a folder, add each one to `PHOTOS` or `VIDEOS` in `tools/work/build.py` with a short slug, and run:

```bash
python3 tools/work/build.py <folder> public/assets/work
```

   It crops to 3:4, makes the 900/1600 WebP sizes (and an MP4 + poster for videos) and strips the phone's metadata, including GPS location.
2. Copy an existing `<article class="work …">` card in `index.html` for each new slug (photo cards use `<img>`, video cards use `<video data-src>` and `data-video`), set `data-cat` (`business`, `embroidery`, `sports`, `print`, space-separated) and the Greek title/description, and add the English text to the `EN` dict in `public/js/i18n.js` under the same `work.pNt` / `work.pNd` keys.
3. The first 9 cards show before "Δείτε όλα τα έργα"; cards after that get the `is-extra` class. Tall cards (`work--tall`) take two rows; keep the grid free of gaps by checking it at desktop width after changes.

### Garment photos (Mockup Studio)

The studio previews use cut-out product photos (1200 × 1300 WebP) in `public/assets/photos/`. They are produced from mockup sheets by `tools/photos/`:

```bash
pip install numpy scipy pillow opencv-python-headless
```

```bash
npm i --no-save --legacy-peer-deps @tensorflow/tfjs@4.22.0 @tensorflow/tfjs-backend-wasm@4.22.0 @upscalerjs/esrgan-thick
```

```bash
python3 tools/photos/build.py crop    <sheets-dir> <work-dir>
```

```bash
node    tools/photos/upscale.js       <work-dir> 4
```

```bash
python3 tools/photos/build.py compose <sheets-dir> <work-dir> public/assets/photos
```

```bash
python3 tools/photos/build.py derive  public/assets/photos
```

- `tools/photos/boxes.json` says where each garment's front and back views sit on each sheet.
- `crop` cuts each view out of the sheets.
- `upscale` enlarges it 4× (ESRGAN; about 15 minutes for all garments).
- `compose` cuts out the garment and saves it at 1200 × 1300.
- `derive` builds white, the colours with no photo, and the shading maps for "your own colour".
- `trim_shadow.py` then removes the floor shadow that `compose` keeps under the long-sleeve and sweatshirt hems (grey and khaki photos), and rebuilds their white and shading maps. Run it last: `python3 tools/photos/trim_shadow.py public/assets/photos`.

---

## 8. API reference

| Method & path | Who | Purpose |
|---|---|---|
| `POST /api/leads` | public | new quote (`type: "quote"`) or contact message (`type: "contact"`). Files are sent as base64 data URLs: PNG, JPG, WebP, SVG, PDF, AI, EPS, max 10 MB each, max ~58 MB per request. |
| `POST /api/e` | public | analytics beacon `{ n: eventName, p: path, r: referrer }` |
| `POST /api/admin/login` | public | `{ username, password }` → session cookie |
| `POST /api/admin/logout` | admin | ends the session |
| `GET /api/admin/session` | public | `{ authenticated }` |
| `GET /api/leads` | admin | all requests, newest first |
| `PATCH /api/leads/:id` | admin | `{ status }` and/or `{ note }` |
| `DELETE /api/leads/:id` | admin | deletes the request and its files |
| `GET /api/stats` | admin | totals + submissions per day (last 30 days) |
| `GET /api/analytics?days=30` | admin | funnel counts, daily visitors, referrers |
| `GET /api/admin/system` | admin | data folder, database path, request count, Node version |
| `GET /uploads/<file>` | admin | uploaded files |

Errors come back as `{ success: false, error: "…" }` with a fitting status: 400 invalid, 401 not signed in, 404 not found, 413 too large, 429 too many requests.

---

## 9. Troubleshooting

| Symptom | Likely cause / fix |
|---|---|
| Red warning in the admin footer about the data folder | `DATA_DIR` isn't writable. Set it to a writable folder outside the app and restart. |
| Signed out of the admin panel unexpectedly | the server restarted or redeployed (sessions are in memory). Sign in again. |
| "Πολλά αιτήματα" (too many requests) on the forms | more than 12 submissions from one connection in 10 minutes (spam protection). Wait a few minutes. |
| "Τα αρχεία είναι πολύ μεγάλα" (files too large) | the files in one request add up to more than ~58 MB. Send fewer or smaller files. |
| Server won't start: `node:sqlite` missing | Node is older than 22.13. Switch Hostinger to Node 24.x. |
| A change doesn't appear on a phone | the browser cache. Open the site in a private tab, or wait a few minutes after the deploy. |
