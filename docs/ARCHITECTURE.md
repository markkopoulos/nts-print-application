# NtsPrints — How the application works

A single Node.js (Express) server serves the public website, the Mockup Studio, the quote and contact forms, and a hidden admin panel. There is no build step: the browser loads plain HTML, CSS and JavaScript modules straight from `public/`. Data lives in a SQLite database and an uploads folder outside the app folder, so a redeploy never wipes it.

## 1. Big picture

```mermaid
flowchart LR
  subgraph Browser["Visitor's browser"]
    Site["Public site<br/>index.html + js/main.js"]
    Studio["Mockup Studio<br/>studio.js · garment3d.js (three.js)<br/>embroidery.js · studio-mobile.js"]
    Forms["Quote & contact forms<br/>quote.js"]
    Beacon["Analytics beacon<br/>analytics.js"]
  end

  subgraph AdminB["Owner's browser"]
    Admin["Admin panel<br/>/admin/panel → admin.html + admin.js"]
  end

  subgraph Server["Node.js server (server.js)"]
    Static["Static files<br/>public/"]
    LeadsAPI["POST /api/leads"]
    EventAPI["POST /api/e"]
    AuthAPI["/api/admin/login · logout · session"]
    AdminAPI["/api/leads · /api/stats<br/>/api/analytics · /api/admin/system"]
    Uploads["/uploads (admin only)"]
    Store["db.js"]
  end

  subgraph Data["DATA_DIR (default ~/ntsprints-data)"]
    DB[("ntsprints.db<br/>SQLite: leads · events · meta")]
    Files[["uploads/<br/>logos · mockups · attachments"]]
  end

  Site --> Static
  Studio --> Static
  Forms -- "JSON + files as base64" --> LeadsAPI
  Beacon -- "tiny text event" --> EventAPI
  Admin -- "username + password" --> AuthAPI
  Admin -- "session cookie" --> AdminAPI
  Admin -- "session cookie" --> Uploads

  LeadsAPI --> Store
  EventAPI --> Store
  AdminAPI --> Store
  LeadsAPI -- "saves files" --> Files
  Uploads --> Files
  Store --> DB
```

## 2. What happens when a customer asks for a quote

```mermaid
sequenceDiagram
  autonumber
  actor C as Customer
  participant S as Mockup Studio (studio.js)
  participant Q as Quote form (quote.js)
  participant API as POST /api/leads
  participant FS as uploads/
  participant DB as SQLite (leads)
  actor O as Owner (admin panel)

  C->>S: picks garment, colour, print positions, uploads a logo
  S->>S: removes white background, builds the embroidery look, renders 2D/3D
  C->>Q: "Ζητήστε προσφορά"
  Q->>S: getState() + getPrints() + snapshot()
  S-->>Q: garment, colour, positions + logos, mockup PNG
  C->>Q: sizes & quantities, technique, name, email, consent
  Q->>API: JSON (logos, mockup, attachments as base64 data URLs)
  API->>API: honeypot, rate limit (12 per 10 min per IP), validation
  API->>FS: each file saved once with a random name (allow-listed types, max 10 MB each)
  API->>DB: INSERT lead (Greek labels, status "new")
  API-->>Q: 201 { leadId: "Q-123456" }
  Q-->>C: thank-you screen with the request number
  O->>DB: opens /admin/panel → GET /api/leads
  O->>FS: views the mockup and downloads the logos
  O->>DB: PATCH status (new → contacted → completed) or DELETE
```

The contact form follows the same path with `type: "contact"`, an optional attachment, and no mockup.

## 3. Admin sign-in

```mermaid
sequenceDiagram
  actor O as Owner
  participant P as /admin/panel
  participant A as /api/admin/*
  O->>P: opens the URL (not linked anywhere on the site)
  P->>A: GET /api/admin/session
  A-->>P: authenticated: false → login card
  O->>A: POST /api/admin/login { username, password }
  A->>A: constant-time compare with ADMIN_USER / ADMIN_PASSWORD<br/>(10 failed tries per IP → locked for 15 min)
  A-->>P: Set-Cookie nts_admin (HttpOnly, SameSite=Strict, 12 h)
  P->>A: API calls send the cookie automatically
  Note over A: Sessions are kept in memory, so a server restart signs everyone out.
```

## 4. Data model

The `leads.data` column holds the whole request as JSON, so new fields need no schema change. `id`, `created_at`, `type` and `status` are copied into columns for sorting and filtering.

```mermaid
erDiagram
  LEADS {
    TEXT id PK "Q-123456 (quote) or C-123456 (contact)"
    TEXT created_at "ISO date"
    TEXT type "quote | contact"
    TEXT status "new | contacted | completed"
    TEXT data "full request as JSON (see below)"
  }
  EVENTS {
    INTEGER id PK
    TEXT day "YYYY-MM-DD"
    INTEGER ts "milliseconds"
    TEXT name "pageview, studio_view, logo_upload, quote_open, quote_submit, ..."
    TEXT visitor "daily-rotating anonymous hash (no IP stored)"
    TEXT ref "referring site, e.g. instagram.com"
    TEXT path
  }
  META {
    TEXT key PK "salt:YYYY-MM-DD, legacy_import_v1, demo_cleanup_v1"
    TEXT value
  }
```

The JSON stored in `leads.data` looks like this:

| Field | Quote | Contact | Notes |
|---|---|---|---|
| `name`, `email`, `phone`, `company`, `message` | ✓ | ✓ | trimmed and length-limited |
| `garment`, `garmentLabel` | ✓ | | key + Greek name, e.g. `hoodie` / `Φούτερ με κουκούλα (Hoodie)` |
| `colorName`, `colorHex` | ✓ | | Greek name; a custom colour is `Δικό σας χρώμα #C2185B` |
| `technique` | ✓ | | e.g. `Κέντημα` |
| `positions[]` | ✓ | | `{ name, file? }`, e.g. `{ "name": "Πίσω", "file": "/uploads/…png" }` |
| `positionOther` | ✓ | | the customer's description of "Άλλο σημείο" |
| `sizes`, `totalQty` | ✓ | | `{ "M": 12, "L": 8 }`, 20 |
| `mockup` | ✓ | | `/uploads/…png`, the studio picture (front + back) |
| `interest`, `quantityText` | | ✓ | free text from the contact form |
| `files[]` | ✓ | ✓ | `{ label, url, mime, size }` for every stored upload |
| `adminNote` | ✓ | ✓ | optional, set through `PATCH /api/leads/:id` |

## 5. Front-end modules

```mermaid
flowchart TB
  catalog["catalog.js<br/>garments · colours · positions · sizes · techniques"]
  i18n["i18n.js<br/>EL / EN texts"]
  theme["theme.js<br/>light / dark"]
  main["main.js (entry)"]
  studio["studio.js<br/>2D preview, logos, drag, export"]
  g3d["garment3d.js<br/>three.js garments"]
  emb["embroidery.js<br/>logo → stitched look"]
  mob["studio-mobile.js<br/>phone tabs + dock"]
  quote["quote.js<br/>quote + contact forms"]
  motion["motion.js<br/>animations, bottom sheets"]
  ana["analytics.js"]
  rev["reviews.js"]
  gal["gallery.js"]

  main --> studio & mob & quote & ana & rev & gal & motion & g3d
  studio --> g3d & emb & ana & motion
  quote --> studio & ana & motion
  catalog -.->|window.CATALOG| studio & quote & main
  i18n -.->|window.I18N| studio & quote & mob
```

- `catalog.js` is the single place to add or change garments, colours, print positions and sizes. Each garment has its own base colours and print areas (`placements`, in % of the 600 × 650 artwork frame).
- Product photos live in `public/assets/photos/<garment>-<colour>-<front|back>.webp`. The `<garment>-shade-<side>.webp` files are shading maps, used to tint the garment live when a customer picks "Δικό σας" (their own colour). They are built by `tools/photos` (see OPERATIONS.md).
- The drawn garment artwork in `public/assets/apparel/*.svg` is the fallback for any garment without photos. It is built by `tools/apparel/build.mjs`. The 3D garments are generated in code by `garment3d.js`, with no 3D model files.

## 6. Security in short

- **Admin panel:** served only at `/admin/panel`. `/admin` and `/admin.html` show the normal site. Pages are marked `noindex`.
- **Sign-in:** password checked in constant time, login attempts limited, HttpOnly + SameSite=Strict cookie, `Secure` on HTTPS.
- **Uploads:**
  - Only image, PDF, SVG, AI and EPS files, up to 10 MB each.
  - Saved under random names and visible only to a signed-in admin.
  - Served with a sandboxing Content-Security-Policy, so an uploaded SVG or PDF can't run scripts.
- **Forms:** a honeypot field and a rate limit block spam. All customer text is HTML-escaped in the admin panel, and the CSV export neutralises spreadsheet formulas.
- **Headers:** every response sends `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN` and `Referrer-Policy`. API errors are short JSON messages, never stack traces.
- **Analytics:** no cookies, no stored IP addresses. The visitor hash changes every day. Data older than 400 days is deleted automatically.
