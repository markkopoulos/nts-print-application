/**
 * NtsPrints — Showcase, Mockup Studio & Admin
 * Node/Express server. Leads + analytics live in SQLite and uploads on disk, both in
 * DATA_DIR (outside the deployed code, so redeploys never wipe them) — see db.js.
 *
 * Environment variables (optional):
 *   PORT            – port to listen on (Hostinger sets this automatically)
 *   DATA_DIR        – where the database and uploads are kept (default: ~/ntsprints-data)
 *   ADMIN_USER      – admin username (default: admin)
 *   ADMIN_PASSWORD  – admin password (falls back to ADMIN_PIN, then to 1234 — change it!)
 *   WEB3FORMS_KEY   – Web3Forms access key that emails the shop on every new request
 *                     (default: the shop's key; set it to an empty value to turn emails off)
 *   SITE_URL        – public address used in those emails (default: https://nts-prints.gr)
 */

const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const store = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_USER = String(process.env.ADMIN_USER || 'admin');
const ADMIN_PASSWORD = String(process.env.ADMIN_PASSWORD || process.env.ADMIN_PIN || '1234');
const USING_DEFAULT_PASSWORD = !process.env.ADMIN_PASSWORD && !process.env.ADMIN_PIN;
const SESSION_COOKIE = 'nts_admin';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

const UPLOAD_DIR = store.UPLOAD_DIR;
// Public by design (Web3Forms only emails the account owner, info.ntsprints@gmail.com); env var overrides
const WEB3FORMS_KEY = String(process.env.WEB3FORMS_KEY ?? '87c4fc72-b9e3-40e8-a482-c707c745dafa').trim();
const SITE_URL = String(process.env.SITE_URL || 'https://nts-prints.gr').replace(/\/+$/, '');

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10MB per file
const ALLOWED_EXT = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'application/pdf': 'pdf',
  'application/postscript': 'eps',
  'application/eps': 'eps',
  'application/x-eps': 'eps',
  'image/eps': 'eps',
  'image/x-eps': 'eps',
  'application/illustrator': 'ai'
};

app.disable('x-powered-by');
app.set('trust proxy', 1); // Hostinger runs the app behind a proxy (needed for req.ip / req.secure)
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin'
  });
  next();
});
app.use(express.json({ limit: '60mb' }));
// the admin dashboard is only served at ADMIN_PATH (not as /admin, /admin.html or a guessable static file)
const ADMIN_PATH = '/admin/panel';
const ADMIN_PAGE = path.join(__dirname, 'public', 'admin.html');
app.use((req, res, next) => (/^\/admin(\.html)?\/?$/i.test(req.path) ? res.sendFile(path.join(__dirname, 'public', 'index.html')) : next()));
app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));
// Customer uploads (logos, mockups) are only visible to a logged-in admin. They are served inert:
// an uploaded SVG/PDF opened directly can't run scripts on this site.
app.use('/uploads', requireAdmin, express.static(UPLOAD_DIR, {
  maxAge: '1h',
  setHeaders: res => res.set('Content-Security-Policy', "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox")
}));

/* ------------------------------------------------------------------ */
/* Upload helper                                                       */
/* ------------------------------------------------------------------ */
/** Saves a base64 data URL to /data/uploads and returns its public info.
 *  `seen` (optional Map) makes the same file sent twice in one request be stored once. */
function saveDataUrl(dataUrl, label, seen) {
  if (typeof dataUrl !== 'string') return null;
  if (seen && seen.has(dataUrl)) return { ...seen.get(dataUrl), label: String(label || 'Αρχείο').slice(0, 60) };
  const m = dataUrl.match(/^data:([\w/+.-]+);base64,(.+)$/);
  if (!m) return null;
  const mime = m[1];
  const ext = ALLOWED_EXT[mime];
  if (!ext) return null;
  const buf = Buffer.from(m[2], 'base64');
  if (!buf.length || buf.length > MAX_FILE_BYTES) return null;
  const fileName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, fileName), buf);
  const info = { label: String(label || 'Αρχείο').slice(0, 60), url: `/uploads/${fileName}`, mime, size: buf.length };
  if (seen) seen.set(dataUrl, info);
  return info;
}

function clean(v, max = 500) {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

/* ------------------------------------------------------------------ */
/* Basic anti-spam: per-IP rate limit                                  */
/* ------------------------------------------------------------------ */
const hits = new Map();
// forget old entries every 10 minutes (keeps the per-IP maps small)
setInterval(() => {
  const now = Date.now();
  for (const map of [hits, loginFails, evHits]) {
    for (const [ip, arr] of map) {
      const keep = arr.filter(t => now - t < 15 * 60 * 1000);
      if (keep.length) map.set(ip, keep); else map.delete(ip);
    }
  }
}, 10 * 60 * 1000).unref();
function rateLimited(ip) {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const arr = (hits.get(ip) || []).filter(t => now - t < windowMs);
  arr.push(now);
  hits.set(ip, arr);
  return arr.length > 12;
}

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */
app.post('/api/leads', (req, res) => {
  try {
    const b = req.body || {};

    // Honeypot – bots fill hidden "website" field
    if (b.website) return res.json({ success: true, leadId: 'OK' });
    if (rateLimited(req.ip)) {
      return res.status(429).json({ success: false, error: 'Πολλά αιτήματα. Δοκιμάστε ξανά σε λίγα λεπτά.' });
    }

    const name = clean(b.name, 120);
    const email = clean(b.email, 160);
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, error: 'Συμπληρώστε ονοματεπώνυμο και έγκυρο email.' });
    }
    if (!b.consent) {
      return res.status(400).json({ success: false, error: 'Απαιτείται η αποδοχή της πολιτικής απορρήτου.' });
    }

    const type = b.type === 'contact' ? 'contact' : 'quote';
    const prefix = type === 'quote' ? 'Q' : 'C';

    const lead = {
      id: `${prefix}-${Date.now().toString().slice(-6)}`,
      type,
      createdAt: new Date().toISOString(),
      status: 'new',
      name,
      company: clean(b.company, 120),
      email,
      phone: clean(b.phone, 40),
      message: clean(b.message, 3000),
      files: []
    };

    const seen = new Map();
    if (type === 'quote') {
      const sizes = {};
      let total = 0;
      if (b.sizes && typeof b.sizes === 'object') {
        for (const [k, v] of Object.entries(b.sizes)) {
          if (!/^[A-Z0-9]{1,4}$/.test(k)) continue; // XS … 3XL
          const n = Math.max(0, Math.min(100000, parseInt(v, 10) || 0));
          if (n > 0) { sizes[k] = n; total += n; }
        }
      }
      const hex = clean(b.colorHex, 9);
      Object.assign(lead, {
        garment: clean(b.garment, 30),
        garmentLabel: clean(b.garmentLabel, 80),
        colorName: clean(b.colorName, 40),
        colorHex: /^#[0-9a-f]{3,8}$/i.test(hex) ? hex : '',
        technique: clean(b.technique, 60),
        positionOther: clean(b.positionOther, 60),
        sizes,
        totalQty: total,
        positions: [],
        mockup: ''
      });

      const mock = saveDataUrl(b.mockup, 'Mockup', seen);
      if (mock) lead.mockup = mock.url;

      const studioLogo = saveDataUrl(b.studioLogo, 'Logo (Mockup Studio)', seen);
      if (studioLogo) lead.files.push(studioLogo);

      if (Array.isArray(b.positions)) {
        b.positions.slice(0, 6).forEach(p => {
          const pos = { name: clean(p && p.name, 40) };
          if (!pos.name) return;
          const f = p.file ? saveDataUrl(p.file, `Logo – ${pos.name}`, seen) : null;
          if (f) { pos.file = f.url; lead.files.push(f); }
          lead.positions.push(pos);
        });
      }
    } else {
      lead.interest = clean(b.interest, 80);
      lead.quantityText = clean(b.quantityText, 60);
      const f = saveDataUrl(b.file, 'Συνημμένο', seen);
      if (f) lead.files.push(f);
    }

    store.insertLead(lead);
    res.status(201).json({ success: true, leadId: lead.id, notify: shopNotification(lead) });
  } catch (err) {
    console.error('POST /api/leads', err);
    res.status(500).json({ success: false, error: 'Σφάλμα διακομιστή. Δοκιμάστε ξανά.' });
  }
});

/**
 * Email to the shop for a new request, sent through Web3Forms (free plan: browser-side only,
 * so the visitor's browser posts this to api.web3forms.com after the request is saved).
 * The access key is public by design (Web3Forms only ever emails the account owner).
 */
function shopNotification(lead) {
  if (!WEB3FORMS_KEY) return null;
  const isQuote = lead.type === 'quote';
  const f = {
    access_key: WEB3FORMS_KEY,
    subject: `${isQuote ? 'Νέο αίτημα προσφοράς' : 'Νέο μήνυμα'} #${lead.id} – ${lead.name}`,
    from_name: 'NtsPrints – Ιστοσελίδα',
    replyto: lead.email,
    'Κωδικός': `#${lead.id}`,
    'Όνομα': lead.name,
    'Εταιρεία': lead.company,
    'Email': lead.email,
    'Τηλέφωνο': lead.phone
  };
  if (isQuote) {
    Object.assign(f, {
      'Ρούχο': lead.garmentLabel,
      'Χρώμα': lead.colorName,
      'Τεχνική': lead.technique,
      'Θέσεις': lead.positions.map(p => p.name).join(', ') + (lead.positionOther ? ` (${lead.positionOther})` : ''),
      'Ποσότητα': `${lead.totalQty} τεμ. (${Object.entries(lead.sizes).map(([k, v]) => `${k}: ${v}`).join(', ')})`
    });
  } else {
    Object.assign(f, { 'Ενδιαφέρον': lead.interest, 'Ποσότητα': lead.quantityText });
  }
  f['Μήνυμα'] = lead.message;
  const extras = [lead.mockup ? 'mockup' : '', lead.files.length ? `${lead.files.length} αρχείο/α` : ''].filter(Boolean);
  if (extras.length) f['Συνημμένα'] = `${extras.join(' + ')} – δείτε τα στο admin panel`;
  f['Admin panel'] = `${SITE_URL}/admin/panel`;
  for (const k of Object.keys(f)) if (f[k] === '' || f[k] == null) delete f[k];
  return f;
}

/* ------------------------------------------------------------------ */
/* Admin auth: username + password -> HttpOnly session cookie          */
/* ------------------------------------------------------------------ */
const sessions = new Map(); // token -> expiry timestamp (in memory; a restart logs everyone out)

function parseCookies(req) {
  const out = {};
  String(req.headers.cookie || '').split(';').forEach(part => {
    const i = part.indexOf('=');
    if (i <= 0) return;
    const v = part.slice(i + 1).trim();
    try { out[part.slice(0, i).trim()] = decodeURIComponent(v); } catch (e) { out[part.slice(0, i).trim()] = v; }
  });
  return out;
}

/** Constant-time comparison that also hides the length of the secret */
function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function setSessionCookie(req, res, token, maxAgeSec) {
  const secure = req.secure ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAgeSec}${secure}`);
}

function validSession(req) {
  const token = parseCookies(req)[SESSION_COOKIE];
  if (!token) return null;
  const exp = sessions.get(token);
  if (!exp || exp < Date.now()) { sessions.delete(token); return null; }
  return token;
}

function requireAdmin(req, res, next) {
  if (validSession(req)) return next();
  return res.status(401).json({ success: false, error: 'Unauthorized' });
}

// Brute-force protection: max 10 failed logins per IP per 15 minutes
const loginFails = new Map();
function loginBlocked(ip) {
  const now = Date.now();
  const arr = (loginFails.get(ip) || []).filter(t => now - t < 15 * 60 * 1000);
  loginFails.set(ip, arr);
  return arr.length >= 10;
}

app.post('/api/admin/login', (req, res) => {
  if (loginBlocked(req.ip)) {
    return res.status(429).json({ success: false, error: 'Too many attempts. Try again in 15 minutes.' });
  }
  const b = req.body || {};
  const userOk = safeEqual(clean(b.username, 100), ADMIN_USER);
  const passOk = safeEqual(typeof b.password === 'string' ? b.password.slice(0, 200) : '', ADMIN_PASSWORD);
  if (!(userOk && passOk)) {
    loginFails.get(req.ip).push(Date.now());
    return res.status(401).json({ success: false, error: 'Invalid username or password.' });
  }
  loginFails.delete(req.ip);
  // drop expired sessions now and then
  const now = Date.now();
  for (const [t, exp] of sessions) if (exp < now) sessions.delete(t);
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, now + SESSION_TTL_MS);
  setSessionCookie(req, res, token, SESSION_TTL_MS / 1000);
  res.json({ success: true, user: ADMIN_USER });
});

app.post('/api/admin/logout', (req, res) => {
  const token = validSession(req);
  if (token) sessions.delete(token);
  setSessionCookie(req, res, '', 0);
  res.json({ success: true });
});

app.get('/api/admin/session', (req, res) => {
  const ok = !!validSession(req);
  res.json({ success: true, authenticated: ok, user: ok ? ADMIN_USER : null });
});

app.get('/api/leads', requireAdmin, (req, res) => {
  const leads = store.listLeads();
  res.json({ success: true, count: leads.length, data: leads });
});

app.get('/api/stats', requireAdmin, (req, res) => {
  const leads = store.listLeads();
  const weekAgo = Date.now() - 7 * 864e5;
  res.json({
    success: true,
    data: {
      total: leads.length,
      quotes: leads.filter(l => l.type === 'quote').length,
      newLeads: leads.filter(l => l.status === 'new').length,
      contacted: leads.filter(l => l.status === 'contacted').length,
      completed: leads.filter(l => l.status === 'completed').length,
      lastWeek: leads.filter(l => new Date(l.createdAt).getTime() > weekAgo).length,
      pieces: leads.reduce((s, l) => s + (l.totalQty || 0), 0),
      // submissions per day for the last 30 days (oldest first), split by form type
      daily: (() => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const localDay = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const days = Array.from({ length: 30 }, (_, i) => {
          const d = new Date(today); d.setDate(today.getDate() - 29 + i);   // calendar days (DST-safe)
          return { date: localDay(d), quote: 0, contact: 0 };
        });
        const index = new Map(days.map((d, i) => [d.date, i]));
        leads.forEach(l => {
          const i = index.get(localDay(new Date(l.createdAt)));
          if (i !== undefined) days[i][l.type === 'contact' ? 'contact' : 'quote']++;
        });
        return days;
      })()
    }
  });
});

app.patch('/api/leads/:id', requireAdmin, (req, res) => {
  const lead = store.getLead(req.params.id);
  if (!lead) return res.status(404).json({ success: false, error: 'Not found' });
  const allowed = ['new', 'contacted', 'completed'];
  if (allowed.includes(req.body.status)) lead.status = req.body.status;
  if (typeof req.body.note === 'string') lead.adminNote = clean(req.body.note, 2000);
  store.updateLead(lead);
  res.json({ success: true, data: lead });
});

app.delete('/api/leads/:id', requireAdmin, (req, res) => {
  const lead = store.getLead(req.params.id);
  if (!lead) return res.status(404).json({ success: false, error: 'Not found' });

  // remove associated uploaded files
  const urls = [lead.mockup, ...(lead.files || []).map(f => f.url)].filter(Boolean);
  urls.forEach(u => {
    const p = path.join(UPLOAD_DIR, path.basename(u));
    fs.promises.unlink(p).catch(() => {});
  });

  store.deleteLead(req.params.id);
  res.json({ success: true });
});

/* ------------------------------------------------------------------ */
/* Analytics (cookieless) — public collector + admin summary           */
/* ------------------------------------------------------------------ */
const BOT_UA = /bot|crawl|spider|slurp|facebookexternalhit|embedly|preview|headless|lighthouse|pingdom|monitor|curl|wget|python|axios|node-fetch/i;
const evHits = new Map();
app.post('/api/e', express.text({ type: '*/*', limit: '2kb' }), (req, res) => {
  res.status(204).end(); // never make the visitor wait
  try {
    const ua = String(req.get('user-agent') || '');
    if (!ua || BOT_UA.test(ua) || validSession(req)) return; // skip bots and the shop's own admin visits
    const now = Date.now();
    const arr = (evHits.get(req.ip) || []).filter(t => now - t < 60e3);
    if (arr.length >= 60) return;
    arr.push(now);
    evHits.set(req.ip, arr);
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    let ref = '';
    if (typeof b.r === 'string' && b.r) {
      try {
        const host = new URL(b.r).hostname.replace(/^www\./, '');
        if (host && host !== String(req.hostname).replace(/^www\./, '')) ref = host.slice(0, 80);
      } catch (e) { /* ignore bad referrer */ }
    }
    store.recordEvent({ name: clean(b.n, 40), ip: req.ip, ua, ref, pagePath: clean(b.p, 120) });
  } catch (e) { /* analytics must never break the site */ }
});

app.get('/api/analytics', requireAdmin, (req, res) => {
  res.json({ success: true, data: store.analyticsSummary(parseInt(req.query.days, 10) || 30) });
});

app.get('/api/admin/system', requireAdmin, (req, res) => {
  res.json({ success: true, data: { dataDir: store.DATA_DIR, dbPath: store.DB_PATH, fallback: store.DATA_DIR_IS_FALLBACK, leads: store.countLeads(), node: process.version } });
});

/* ------------------------------------------------------------------ */
/* Pages                                                               */
/* ------------------------------------------------------------------ */
app.get([ADMIN_PATH, ADMIN_PATH + '/'], (req, res) => {
  res.set('X-Robots-Tag', 'noindex, nofollow');
  res.sendFile(ADMIN_PAGE);
});
app.all('/api/*', (req, res) => res.status(404).json({ success: false, error: 'Not found' }));
// a missing file (image, script…) is a 404, not the home page; other paths show the site
app.get('*', (req, res) => (path.extname(req.path)
  ? res.status(404).type('text').send('Not found')
  : res.sendFile(path.join(__dirname, 'public', 'index.html'))));

// errors: JSON for the API (no stack traces), plain text elsewhere
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = err.type === 'entity.too.large' ? 413 : err.type === 'entity.parse.failed' ? 400 : (err.status || 500);
  if (status >= 500) console.error(req.method, req.path, err);
  const msg = status === 413 ? 'Τα αρχεία είναι πολύ μεγάλα.' : status === 400 ? 'Μη έγκυρο αίτημα.' : 'Σφάλμα διακομιστή.';
  if (req.path.startsWith('/api/')) return res.status(status).json({ success: false, error: msg });
  res.status(status).type('text').send(msg);
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}  (admin: ${ADMIN_PATH})`);
  console.log(`Data stored in ${store.DATA_DIR}`);
  if (USING_DEFAULT_PASSWORD) {
    console.warn('WARNING: admin login is using the default password. Set ADMIN_USER and ADMIN_PASSWORD environment variables.');
  }
});
