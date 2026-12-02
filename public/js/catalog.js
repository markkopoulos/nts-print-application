/**
 * Catalog — garments & fabric colours shown in the Mockup Studio and quote form.
 * Edit this file to add/remove garments or colours (no other code changes needed).
 *
 * Every visible label is bilingual: { el: 'Ελληνικά', en: 'English' }.
 * The Greek (`el`) value is also what is saved with a quote request, so the admin
 * panel always shows consistent Greek values whatever language the customer used.
 *
 * Garment artwork lives in assets/apparel (built by tools/apparel/build.mjs, 600 x 650 viewBox).
 * colors:      keys from `colors` below — the base colours that garment comes in (first = default)
 * custom:      false = no "your own colour" option (hi-vis must stay in safety colours)
 * photo:       product photos for the 2D preview: <photo>-<colour>-<front|back>.webp per base colour plus
 *              <photo>-shade-<side>.webp (shading map, tinted live for "your own colour"). Built by tools/photos
 *              (1200 x 1300, same proportions as the drawn artwork).
 * group:       which row of the garment picker it sits in (see `groups`)
 * printBounds: printable area as % of the garment artwork
 * placements:  every print position the Mockup Studio offers for that garment (first = default).
 *   side    'front' | 'back' — which artwork it is drawn on (svg / svgBack)
 *   bounds  print area as % of that artwork; scale = default logo width inside it
 *   rotate  degrees (sleeve prints follow the sleeve in the 2D view)
 */
const SPEC = { el: 'Ενδεικτικό σχήμα · το τελικό ύφασμα επιβεβαιώνεται στην προσφορά', en: 'Illustrative shape · final fabric confirmed in your quote' };

window.CATALOG = {
  /* rows of the garment picker */
  groups: [
    { key: 'tops', label: { el: 'Μπλούζες', en: 'Tops' } },
    { key: 'fleece', label: { el: 'Φούτερ & ζακέτες', en: 'Hoodies & jackets' } },
    { key: 'work', label: { el: 'Ρούχα εργασίας', en: 'Workwear' } }
  ],

  garments: {
    tshirt: {
      label: { el: 'T-shirt', en: 'T-shirt' },
      name: { el: 'Μακό κοντομάνικο (T-shirt)', en: 'T-shirt' },
      group: 'tops',
      spec: SPEC,
      svg: 'assets/apparel/tshirt.svg',
      svgBack: 'assets/apparel/tshirt-back.svg',
      photo: 'assets/photos/tshirt',
      colors: ['black', 'white', 'navy', 'khaki', 'royal', 'grey'],
      has3d: true,
      placements: {
        front: { side: 'front', bounds: { top: 24, left: 32, width: 36, height: 42 }, scale: 0.62 },
        chest: { side: 'front', bounds: { top: 25, left: 55, width: 13, height: 12 }, scale: 0.9 },
        back: { side: 'back', bounds: { top: 20, left: 32, width: 36, height: 46 }, scale: 0.7 },
        sleeve: { side: 'front', bounds: { top: 23, left: 75, width: 9.5, height: 8 }, scale: 0.85, rotate: 14 }
      }
    },
    longsleeve: {
      label: { el: 'Μακρυμάνικο', en: 'Long sleeve' },
      name: { el: 'Μακό μακρυμάνικο', en: 'Long sleeve T-shirt' },
      group: 'tops',
      spec: SPEC,
      svg: 'assets/apparel/longsleeve.svg',
      svgBack: 'assets/apparel/longsleeve-back.svg',
      photo: 'assets/photos/longsleeve',
      colors: ['black', 'white', 'navy', 'khaki', 'royal', 'grey'],
      has3d: true,
      placements: {
        front: { side: 'front', bounds: { top: 24, left: 32, width: 36, height: 42 }, scale: 0.62 },
        chest: { side: 'front', bounds: { top: 25, left: 55, width: 13, height: 12 }, scale: 0.9 },
        back: { side: 'back', bounds: { top: 20, left: 32, width: 36, height: 46 }, scale: 0.7 },
        sleeve: { side: 'front', bounds: { top: 33, left: 75.3, width: 8, height: 12 }, scale: 0.85, rotate: -4 }
      }
    },
    polo: {
      label: { el: 'Πόλο', en: 'Polo' },
      name: { el: 'Πόλο κοντομάνικο', en: 'Polo shirt' },
      group: 'tops',
      spec: SPEC,
      svg: 'assets/apparel/polo.svg',
      svgBack: 'assets/apparel/polo-back.svg',
      photo: 'assets/photos/polo',
      colors: ['black', 'white', 'navy', 'khaki', 'royal', 'grey'],
      has3d: true,
      placements: {
        chest: { side: 'front', bounds: { top: 25, left: 56, width: 12, height: 11 }, scale: 0.9 },
        front: { side: 'front', bounds: { top: 38, left: 33, width: 34, height: 28 }, scale: 0.6 },
        back: { side: 'back', bounds: { top: 20, left: 32, width: 36, height: 46 }, scale: 0.7 },
        sleeve: { side: 'front', bounds: { top: 22.5, left: 75, width: 9.5, height: 8 }, scale: 0.85, rotate: 12 }
      }
    },
    poloLong: {
      label: { el: 'Πόλο μακρυμάνικο', en: 'Long sleeve polo' },
      name: { el: 'Πόλο μακρυμάνικο', en: 'Long sleeve polo' },
      group: 'tops',
      spec: SPEC,
      svg: 'assets/apparel/poloLong.svg',
      svgBack: 'assets/apparel/poloLong-back.svg',
      photo: 'assets/photos/poloLong',
      colors: ['black', 'white', 'navy', 'khaki', 'royal', 'grey'],
      has3d: true,
      placements: {
        chest: { side: 'front', bounds: { top: 25, left: 56, width: 12, height: 11 }, scale: 0.9 },
        front: { side: 'front', bounds: { top: 38, left: 33, width: 34, height: 30 }, scale: 0.6 },
        back: { side: 'back', bounds: { top: 20, left: 32, width: 36, height: 46 }, scale: 0.7 },
        sleeve: { side: 'front', bounds: { top: 33, left: 75.3, width: 8, height: 12 }, scale: 0.85, rotate: -4 }
      }
    },
    hoodie: {
      label: { el: 'Hoodie', en: 'Hoodie' },
      name: { el: 'Φούτερ με κουκούλα (Hoodie)', en: 'Hoodie' },
      group: 'fleece',
      spec: SPEC,
      svg: 'assets/apparel/hoodie.svg',
      svgBack: 'assets/apparel/hoodie-back.svg',
      photo: 'assets/photos/hoodie',
      colors: ['black', 'white', 'navy', 'khaki', 'royal', 'grey'],
      has3d: true,
      placements: {
        front: { side: 'front', bounds: { top: 24, left: 33, width: 34, height: 32 }, scale: 0.6 },
        chest: { side: 'front', bounds: { top: 23, left: 57, width: 11, height: 10 }, scale: 0.9 },
        back: { side: 'back', bounds: { top: 27, left: 33, width: 34, height: 36 }, scale: 0.75 },
        sleeve: { side: 'front', bounds: { top: 34, left: 75.5, width: 8.5, height: 12 }, scale: 0.85, rotate: -4 }
      }
    },
    sweatshirt: {
      label: { el: 'Φούτερ', en: 'Sweatshirt' },
      name: { el: 'Φούτερ χωρίς κουκούλα', en: 'Sweatshirt' },
      group: 'fleece',
      spec: SPEC,
      svg: 'assets/apparel/sweatshirt.svg',
      svgBack: 'assets/apparel/sweatshirt-back.svg',
      photo: 'assets/photos/sweatshirt',
      colors: ['black', 'white', 'navy', 'khaki', 'royal', 'grey'],
      has3d: true,
      placements: {
        front: { side: 'front', bounds: { top: 24, left: 32, width: 36, height: 42 }, scale: 0.62 },
        chest: { side: 'front', bounds: { top: 25, left: 56, width: 12, height: 12 }, scale: 0.9 },
        back: { side: 'back', bounds: { top: 20, left: 32, width: 36, height: 46 }, scale: 0.7 },
        sleeve: { side: 'front', bounds: { top: 34, left: 77, width: 8, height: 12 }, scale: 0.85, rotate: -4 }
      }
    },
    zipHoodie: {
      label: { el: 'Ζακέτα με κουκούλα', en: 'Zip hoodie' },
      name: { el: 'Ζακέτα με κουκούλα', en: 'Zip hoodie' },
      group: 'fleece',
      spec: SPEC,
      svg: 'assets/apparel/zipHoodie.svg',
      svgBack: 'assets/apparel/zipHoodie-back.svg',
      photo: 'assets/photos/zipHoodie',
      colors: ['black', 'white', 'navy', 'khaki', 'royal', 'grey'],
      has3d: true,
      placements: {
        chest: { side: 'front', bounds: { top: 27, left: 57, width: 12, height: 11 }, scale: 0.9 },
        back: { side: 'back', bounds: { top: 36, left: 33, width: 34, height: 34 }, scale: 0.75 },
        sleeve: { side: 'front', bounds: { top: 34, left: 77, width: 8, height: 12 }, scale: 0.85, rotate: -4 }
      }
    },
    zipJacket: {
      label: { el: 'Ζακέτα', en: 'Zip jacket' },
      name: { el: 'Ζακέτα χωρίς κουκούλα', en: 'Zip jacket' },
      group: 'fleece',
      spec: SPEC,
      svg: 'assets/apparel/zipJacket.svg',
      svgBack: 'assets/apparel/zipJacket-back.svg',
      photo: 'assets/photos/zipJacket',
      colors: ['black', 'white', 'navy', 'khaki', 'royal', 'grey'],
      has3d: true,
      placements: {
        chest: { side: 'front', bounds: { top: 25, left: 56, width: 12, height: 12 }, scale: 0.9 },
        back: { side: 'back', bounds: { top: 20, left: 32, width: 36, height: 46 }, scale: 0.7 },
        sleeve: { side: 'front', bounds: { top: 34, left: 77, width: 8, height: 12 }, scale: 0.85, rotate: -4 }
      }
    },
    hivisTee: {
      label: { el: 'Ανακλαστικό T-shirt', en: 'Hi-vis T-shirt' },
      name: { el: 'Ανακλαστικό κοντομάνικο', en: 'Hi-vis T-shirt' },
      group: 'work',
      spec: SPEC,
      svg: 'assets/apparel/hivisTee.svg',
      svgBack: 'assets/apparel/hivisTee-back.svg',
      photo: 'assets/photos/hivisTee',
      colors: ['hiYellow', 'hiOrange'],
      custom: false,
      has3d: true,
      placements: {
        front: { side: 'front', bounds: { top: 19, left: 38.7, width: 22.6, height: 42 }, scale: 0.7 },
        chest: { side: 'front', bounds: { top: 26, left: 52, width: 9, height: 10 }, scale: 0.9 },
        back: { side: 'back', bounds: { top: 15, left: 40, width: 20, height: 18 }, scale: 0.8 }
      }
    },
    hivisVest: {
      label: { el: 'Ανακλαστικό γιλέκο', en: 'Hi-vis vest' },
      name: { el: 'Ανακλαστικό γιλέκο', en: 'Hi-vis vest' },
      group: 'work',
      spec: SPEC,
      svg: 'assets/apparel/hivisVest.svg',
      svgBack: 'assets/apparel/hivisVest-back.svg',
      photo: 'assets/photos/hivisVest',
      colors: ['hiYellow', 'hiOrange'],
      custom: false,
      has3d: true,
      placements: {
        chest: { side: 'front', bounds: { top: 31, left: 53, width: 7.5, height: 9 }, scale: 0.9 },
        back: { side: 'back', bounds: { top: 14, left: 40, width: 20, height: 16 }, scale: 0.85 }
      }
    },
    workVest: {
      label: { el: 'Γιλέκο εργασίας', en: 'Work vest' },
      name: { el: 'Γιλέκο εργασίας', en: 'Work vest' },
      group: 'work',
      spec: SPEC,
      svg: 'assets/apparel/workVest.svg',
      svgBack: 'assets/apparel/workVest-back.svg',
      photo: 'assets/photos/workVest',
      colors: ['black', 'navy', 'grey'],
      has3d: true,
      placements: {
        chest: { side: 'front', bounds: { top: 31.5, left: 55, width: 13, height: 12 }, scale: 0.85 },
        back: { side: 'back', bounds: { top: 22, left: 30, width: 40, height: 44 }, scale: 0.7 }
      }
    },
    softshell: {
      label: { el: 'Softshell', en: 'Softshell' },
      name: { el: 'Softshell μπουφάν', en: 'Softshell jacket' },
      group: 'work',
      spec: SPEC,
      svg: 'assets/apparel/softshell.svg',
      svgBack: 'assets/apparel/softshell-back.svg',
      photo: 'assets/photos/softshell',
      colors: ['black', 'navy'],
      has3d: true,
      placements: {
        chest: { side: 'front', bounds: { top: 26, left: 55, width: 10, height: 11 }, scale: 0.9 },
        back: { side: 'back', bounds: { top: 22, left: 32, width: 36, height: 40 }, scale: 0.7 },
        sleeve: { side: 'front', bounds: { top: 34, left: 77, width: 8, height: 12 }, scale: 0.85, rotate: -4 }
      }
    }
  },

  /* fabric colours (each garment lists the ones it comes in) */
  colors: [
    { key: 'black', name: { el: 'Μαύρο', en: 'Black' }, hex: '#16171b' },
    { key: 'white', name: { el: 'Άσπρο', en: 'White' }, hex: '#f4f4f1', light: true },
    { key: 'navy', name: { el: 'Μπλε Navy', en: 'Navy blue' }, hex: '#1c2541' },
    { key: 'khaki', name: { el: 'Χακί', en: 'Khaki' }, hex: '#6b6e45' },
    { key: 'royal', name: { el: 'Μπλε Royal', en: 'Royal blue' }, hex: '#1f45c9' },
    { key: 'grey', name: { el: 'Γκρι', en: 'Grey' }, hex: '#8b8e93', light: true },
    { key: 'hiYellow', name: { el: 'Κίτρινο φωσφοριζέ', en: 'Hi-vis yellow' }, hex: '#e3f01f', light: true },
    { key: 'hiOrange', name: { el: 'Πορτοκαλί φωσφοριζέ', en: 'Hi-vis orange' }, hex: '#ff6b1a' },
    /* the customer's own colour: picked in the studio, hex + name filled in at runtime (keep last) */
    { key: 'custom', custom: true, picked: false, name: { el: 'Δικό σας χρώμα', en: 'Your colour' }, hex: '#7b1e33' }
  ],

  /* print positions shown in the studio; pos = index into `positions` below (quote form) */
  placementInfo: {
    front: { pos: 0, label: { el: 'Μπροστά', en: 'Front' } },
    chest: { pos: 2, label: { el: 'Στήθος', en: 'Left chest' } },
    back: { pos: 1, label: { el: 'Πίσω', en: 'Back' } },
    sleeve: { pos: 3, label: { el: 'Μανίκι', en: 'Sleeve' } }
  },

  positions: [
    { el: 'Μπροστά', en: 'Front' },
    { el: 'Πίσω', en: 'Back' },
    { el: 'Στήθος', en: 'Chest' },
    { el: 'Μανίκι', en: 'Sleeve' },
    { el: 'Άλλο σημείο', en: 'Other', other: true }
  ],
  sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'],
  techniques: [
    { el: 'Εκτύπωση DTF', en: 'DTF Printing' },
    { el: 'Κέντημα', en: 'Embroidery' },
    { el: 'Custom εκτύπωση', en: 'Custom Printing' },
    { el: 'Μεταξοτυπία', en: 'Screen Printing' },
    { el: 'Δεν είμαι σίγουρος/η', en: 'Not sure yet' }
  ]
};
