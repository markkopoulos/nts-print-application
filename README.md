# NtsPrints — Custom Apparel Brand Showcase, 3D Mockup Studio & Quote System

Κομψή, επαγγελματική web εφαρμογή / ιστοσελίδα για custom apparel brand (ρούχα με δικό σας λογότυπο, μεταξοτυπία & κέντημα), εμπνευσμένη από το design system & τη stepped φόρμα προσφορών του impressink.gr, με υποστήριξη 3D διαδραστικού ρούχου και Admin Panel.


📘 **Τεκμηρίωση:** [Πώς λειτουργεί (διαγράμματα)](docs/ARCHITECTURE.md) · [Εγκατάσταση, βάση δεδομένων & λειτουργία](docs/OPERATIONS.md)

---

## 🌐 Γλώσσες (EL / EN)

- Η σελίδα είναι δίγλωσση με διακόπτη **EL | EN** στην κεφαλίδα· η επιλογή αποθηκεύεται στον browser (`localStorage`, κλειδί `nts-lang`).
- Τα ελληνικά κείμενα βρίσκονται απευθείας στο `public/index.html` (προεπιλογή και καλύτερο για SEO)· τα αγγλικά στο λεξικό `EN` του `public/js/i18n.js`. Κάθε στοιχείο έχει `data-i18n="κλειδί"` (ή `data-i18n-html` / `data-i18n-attr`).
- Ονόματα ρούχων, χρωμάτων, θέσεων και μεθόδων είναι δίγλωσσα στο `public/js/catalog.js`. Τα αιτήματα αποθηκεύονται **πάντα στα ελληνικά**, ώστε το Admin Panel να είναι ενιαίο.
- Τα κείμενα βασίζονται στο https://www.nts-prints.gr/ (επικοινωνία: info.ntsprints@gmail.com · Instagram @ntsp.rintsofficial).

---

## 🎨 Σχεδιασμός & Τεχνολογίες

- **Design System & Παλέτα**: Βαθύ indigo (`#2c3192`, `#1f2372`), απαλό background (`#f6f7fc`, `#ffffff`), warm yellow accent (`#f4cf1d`), και καθαρή typography.
- **Γραμματοσειρά**: **Geologica** (Google Font) με fallback σε **CF Asty Pro** / sans-serif.
- **3D Interactive Engine (Three.js)**: Procedural 3D ρούχα για όλη τη γκάμα (μπλούζες, πόλο, φούτερ, ζακέτες, softshell, γιλέκα εργασίας, ανακλαστικά) φτιαγμένα από κομμάτια: κορμός, μανίκια με ριπ μανσέτες, κουκούλα, γιακάς πόλο, φερμουάρ, τσέπες, ανακλαστικές ταινίες. Studio φωτισμός, σωστά χρώματα, το logo «κάθεται» πάνω στην καμπύλη του υφάσματος.
- **Animations (anime.js v4)**: Είσοδος hero (λέξη-λέξη τίτλος, μετρητές), scroll reveals, micro-interactions (αλλαγή ρούχου/χρώματος, φόρμα προσφοράς, FAQ). Απενεργοποιούνται αυτόματα για χρήστες με «μειωμένη κίνηση».
- **Dark mode**: Ακολουθεί το σύστημα του επισκέπτη, με κουμπί εναλλαγής (☾/☀) στην κεφαλίδα· η επιλογή αποθηκεύεται. Ισχύει και για το Admin Panel.
- **2D/3D Mockup Studio**:
  - Live εναλλαγή μεταξύ 2D artwork και 3D διαδραστικού μοντέλου.
  - 12 ρούχα σε 3 ομάδες (Μπλούζες · Φούτερ & ζακέτες · Ρούχα εργασίας) με πραγματικές φωτογραφίες προϊόντος (μπροστά & πίσω).
  - Κάθε ρούχο δείχνει τα δικά του βασικά χρώματα (π.χ. Μαύρο, Άσπρο, Μπλε Navy, Χακί, Μπλε Royal, Γκρι · ανακλαστικά Κίτρινο/Πορτοκαλί) + «Δικό σας» χρώμα με color picker.
  - Drag & Drop ανεβάσματος λογοτύπου (PNG, JPG, SVG, WebP) με **αυτόματη αφαίρεση λευκού φόντου** (background knockout).
  - Ελεύθερη μετακίνηση (drag) του logo πάνω στην περιοχή τυπώματος, slider μεγέθους, presets (Κέντρο, Στήθος, Μεγάλο τύπωμα).
  - Άμεση λήψη του mockup σε PNG υψηλής ανάλυσης.
- **Stepped Φόρμα Προσφοράς (Quote Modal)**:
  - Εμπνευσμένη από το impressink.gr:
    1. Επιλογή Ρούχου & Χρώματος με live preview του mockup.
    2. Επιλογή Θέσεων Τυπώματος (Μπροστά, Πίσω, Στήθος, Μανίκι, Άλλο σημείο) με δυνατότητα ανεβάσματος διαφορετικού αρχείου για κάθε θέση.
    3. Αναλυτική κατανομή μεγεθών & ποσοτήτων (XS, S, M, L, XL, XXL, 3XL) με αυτόματο υπολογισμό συνόλου.
    4. Επιλογή τεχνικής (Μεταξοτυπία, Κέντημα, DTF, Συμβουλή).
    5. Στοιχεία επικοινωνίας & σημειώσεις παραγγελίας.
- **Admin Panel (`/admin/panel`)** — not linked anywhere on the site; open it by URL:
  - Ασφαλής σύνδεση με session cookie (HttpOnly, SameSite=Strict, 12 ώρες), όριο 10 αποτυχημένων προσπαθειών / 15 λεπτά.
  - Τα αρχεία πελατών (`/uploads`) είναι ορατά μόνο σε συνδεδεμένο διαχειριστή.
  - Πίνακας στατιστικών: Συνολικά αιτήματα, Προσφορές, Νέα σε εκκρεμότητα, Συνολικά τεμάχια προς παραγωγή.
  - Γράφημα υποβολών φορμών ανά ημέρα (τελευταίες 30 ημέρες, προσφορές vs μηνύματα) + προβολή ως πίνακας.
  - Φίλτρα: Όλα, Προσφορές, Επικοινωνία, Νέα.
  - Επιθεώρηση του mockup σε πλήρη ανάλυση + λήψη PNG + απευθείας download των συνημμένων αρχείων του πελάτη (vector/PDF/PNG).
  - Ενημέρωση κατάστασης (Νέο, Σε εξέλιξη, Ολοκληρώθηκε).
  - Εξαγωγή σε αρχείο CSV με ελληνική κωδικοποίηση (UTF-8 BOM για άνοιγμα σε Excel/Numbers).
- **Θέσεις τυπώματος στο Mockup Studio**: Μπροστά, Στήθος, Πίσω, Μανίκι — κάθε θέση με δικό της logo, μέγεθος και σημείο. Εναλλαγή Μπροστά/Πίσω (2D) και αυτόματη περιστροφή στο 3D. Το mockup της προσφοράς δείχνει μπροστά και πίσω, και η φόρμα προσφοράς συμπληρώνεται αυτόματα με τις θέσεις και τα αρχεία τους.
- **Εμφάνιση κεντήματος**: Διακόπτης «Τύπωμα / Κέντημα». Το logo μετατρέπεται σε κέντημα (έως 8 χρώματα κλωστής, satin περίγραμμα, tatami γέμισμα, ανάγλυφο). Στο 3D το κέντημα έχει πραγματικό ανάγλυφο (bump map). Συγχρονίζεται με την επιλογή τεχνικής στη φόρμα προσφοράς.
- **Στατιστικά επισκεψιμότητας (χωρίς cookies)**: Δικό μας, ιδιωτικό analytics — καμία τρίτη υπηρεσία. Ο επισκέπτης αναγνωρίζεται μόνο με ένα hash που αλλάζει κάθε μέρα (δεν αποθηκεύεται IP). Στο Admin: επισκέπτες, ποσοστό προσφορών, funnel (σελίδα → Studio → logo → φόρμα → αποστολή) και πηγές επισκεψιμότητας. Bots και οι δικές σας επισκέψεις ως διαχειριστής δεν μετράνε.
- **Μόνιμη αποθήκευση (SQLite)**:
  - Βάση δεδομένων SQLite (ενσωματωμένη στο Node.js — δεν χρειάζεται MySQL ή εγκατάσταση).
  - Τα δεδομένα ζουν **εκτός** του φακέλου της εφαρμογής, ώστε ένα νέο deploy να μην τα σβήνει: `~/ntsprints-data/ntsprints.db` και `~/ntsprints-data/uploads/` (αλλάζει με `DATA_DIR`).
  - Στην πρώτη εκκίνηση εισάγονται αυτόματα (μία φορά) τυχόν παλιά δεδομένα από `data/leads.json` και `data/uploads/` (τα δείγματα του αρχικού template δεν εισάγονται).
  - Το Admin Panel δείχνει στο κάτω μέρος πού ακριβώς αποθηκεύονται τα δεδομένα.

---

## 💻 Εκτέλεση Τοπικά

```bash
# 1. Εγκατάσταση εξαρτήσεων
npm install

# 2. Εκκίνηση
npm start
```

Ανοίξτε στον browser:
- Κεντρική Σελίδα & Mockup Studio: `http://localhost:3000`
- Admin Panel: `http://localhost:3000/admin/panel`

### 🔐 Στοιχεία σύνδεσης διαχειριστή (environment variables)

| Μεταβλητή | Περιγραφή | Προεπιλογή |
|---|---|---|
| `ADMIN_USER` | Όνομα χρήστη | `admin` |
| `ADMIN_PASSWORD` | Κωδικός | τιμή του `ADMIN_PIN`, αλλιώς `1234` |
| `DATA_DIR` | Φάκελος βάσης & αρχείων (εκτός app) | `~/ntsprints-data` |

Απαιτείται **Node.js 22.13 ή νεότερο** (ενσωματωμένο SQLite) — στο Hostinger επιλέξτε 22.x ή 24.x.

Στο Hostinger: **Websites → (site) → Environment Variables → Add**, μετά **Redeploy**. Ορίστε οπωσδήποτε δικό σας `ADMIN_PASSWORD`· αν λείπει, ο server γράφει προειδοποίηση στα logs.

---

## 🌐 Ανέβασμα στο Hostinger (Deployment)

1. **Hostinger hPanel**:
   - Μεταβείτε στα **Websites** -> επιλέξτε το domain.
   - Στην αναζήτηση επιλέξτε **Node.js**.
2. **Δημιουργία Node.js App**:
   - Έκδοση Node.js: **18.x, 20.x, ή 22.x**
   - Application root: `public_html` (ή ο φάκελος επιλογής σας).
   - Startup file: `server.js`
3. **Ανέβασμα Αρχείου**:
   - Ανεβάστε το αρχείο `custom-brand-mockup-app.zip` στον File Manager και πατήστε **Extract**.
4. **Εγκατάσταση & Εκκίνηση**:
   - Πατήστε **Run NPM Install** (χρειάζεται μόνο το Express).
   - Πατήστε **Start / Restart**.

---

## 📁 Δομή Αρχείων

```
clothes/
├── package.json          # Express dependency & npm scripts
├── server.js             # Express API Server, auth, analytics endpoints
├── db.js                 # SQLite (leads + analytics) & uploads στον DATA_DIR
├── data/                 # Παλιά αποθήκευση — εισάγεται αυτόματα μία φορά
~/ntsprints-data/         # (εκτός app) ntsprints.db + uploads/
├── public/
│   ├── index.html        # Κεντρική σελίδα, Hero 3D, Mockup Studio, Quote Modal
│   ├── admin.html        # Admin Dashboard
│   ├── css/
│   │   ├── styles.css    # Κεντρικό styling (Geologica font & impressink palette)
│   │   └── admin.css     # Styling πίνακα διαχείρισης
│   ├── js/
│   │   ├── catalog.js    # Ρούχα (ομάδες, βασικά χρώματα ανά ρούχο), θέσεις, μεγέθη & τεχνικές
│   │   ├── garment3d.js  # Three.js 3D renderer & decals
│   │   ├── studio.js     # 2D & 3D Mockup Studio controller
│   │   ├── quote.js      # Stepped φόρμα προσφορών & επαφής
│   │   ├── main.js       # Κύρια αρχικοποίηση
│   │   ├── motion.js     # Κινήσεις: WAAPI + anime.js springs, bottom sheets, loading states
│   │   ├── i18n.js       # Ελληνικά / Αγγλικά
│   │   ├── theme.js      # Light / dark mode
│   │   ├── embroidery.js # Μετατροπή logo σε κέντημα (canvas)
│   │   ├── analytics.js  # Ανώνυμα events χωρίς cookies
│   │   └── admin.js      # Admin panel: σύνδεση, γράφημα, funnel, leads, CSV export
│   ├── vendor/
│   │   ├── three.module.min.js # Three.js r169 (χωρίς εξωτερικά CDN)
│   │   └── anime.esm.min.js    # anime.js v4.5.0 (MIT)
│   └── assets/
│       ├── apparel/      # Garment SVGs (12 garments, front + back) — built by tools/apparel/build.mjs
│       └── samples/      # Δείγματα logos & emblem
└── README.md
```
