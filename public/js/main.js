import { initStudio } from './studio.js';
import { initQuote, initContact } from './quote.js';
import { createGarment3D, webglAvailable } from './garment3d.js';
import { initMotion, flipLayout } from './motion.js';
import { initAnalytics } from './analytics.js';
import { initReviews } from './reviews.js';
import { initGallery } from './gallery.js';
import { initStudioMobile } from './studio-mobile.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const C = window.CATALOG;

/* Header: shadow on scroll + mobile menu */
const header = $('.hdr');
const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
onScroll();
window.addEventListener('scroll', onScroll, { passive: true });

const burger = $('#burger');
burger?.addEventListener('click', () => {
  const open = header.classList.toggle('menu-open');
  burger.setAttribute('aria-expanded', open);
});
$$('.nav a').forEach(a => a.addEventListener('click', () => header.classList.remove('menu-open')));

/* Studio + forms */
const studio = initStudio();
initStudioMobile(studio);
initQuote(studio);
initContact();
initAnalytics();
initReviews();
initGallery();

/* Category cards → preselect garment in studio */
$$('[data-pick]').forEach(el => el.addEventListener('click', e => {
  e.preventDefault();
  studio?.setGarment(el.dataset.pick);
  $('#studio').scrollIntoView({ behavior: 'smooth' });
}));

/* Hero 3D */
const heroEl = $('#hero3d');
if (heroEl && webglAvailable()) {
  // the real base colours from the catalog (light fabrics get the dark sample logo)
  const heroColors = ['royal', 'black', 'navy', 'khaki', 'grey', 'white']
    .map(k => C.colors.find(c => c.key === k)).filter(Boolean)
    .map(c => ({ hex: c.hex, name: c.name, light: !!c.light, logo: c.light ? 'assets/samples/logo-dark.svg' : 'assets/samples/logo-light.svg' }));
  const garments = ['hoodie', 'tshirt', 'polo', 'sweatshirt'];
  // centre print, or the chest logo for garments without one (polo)
  const heroPrint = k => { const p = C.garments[k].placements; return k === 'polo' ? p.chest : (p.front || p.chest); };
  const g3d = createGarment3D(heroEl, { garment: 'hoodie', color: heroColors[0].hex, motion: 'spin', floorRoom: 0.22 });
  g3d.setLogo(heroColors[0].logo, { bounds: heroPrint('hoodie').bounds, x: 0, y: -0.05, scale: 0.62 });

  const dots = $('#heroDots');
  heroColors.forEach((c, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sw sw--sm' + (i === 0 ? ' is-active' : '') + (c.light ? ' sw--light' : '');
    b.style.setProperty('--c', c.hex);
    b.setAttribute('aria-label', I18N.pick(c.name));
    I18N.onChange(() => b.setAttribute('aria-label', I18N.pick(c.name)));
    b.addEventListener('click', () => {
      $$('.sw', dots).forEach(d => d.classList.remove('is-active'));
      b.classList.add('is-active');
      g3d.setColor(c.hex);
      g3d.setLogo(c.logo, {});
    });
    dots.appendChild(b);
  });

  const gBtns = $('#heroGarments');
  garments.forEach((k, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'seg-btn' + (i === 0 ? ' is-active' : '');
    b.dataset.i18nCat = `garments.${k}.label`;
    b.textContent = I18N.pick(C.garments[k].label);
    b.addEventListener('click', () => {
      $$('.seg-btn', gBtns).forEach(d => d.classList.remove('is-active'));
      b.classList.add('is-active');
      g3d.setGarment(k);
      const pl = heroPrint(k);
      g3d.setLogoTransform({ bounds: pl.bounds, x: 0, y: k === 'tshirt' || k === 'sweatshirt' ? -0.15 : k === 'polo' ? 0 : -0.05, scale: k === 'polo' ? 0.9 : 0.6 });
    });
    gBtns.appendChild(b);
  });
} else if (heroEl) {
  heroEl.classList.add('no-webgl');
  heroEl.innerHTML = '<img src="assets/apparel/hoodie.svg" alt="" class="hero-fallback">';
}

/* Portfolio filter: cards glide to their new places (FLIP) */
$$('[data-filter]').forEach(btn => btn.addEventListener('click', () => {
  if (btn.classList.contains('is-active')) return;
  $$('[data-filter]').forEach(b => b.classList.toggle('is-active', b === btn));
  const f = btn.dataset.filter;
  const works = $$('.work');
  flipLayout(works, () => {
    works.forEach(w => { w.hidden = !(f === 'all' || w.dataset.cat.split(' ').includes(f)); });
    setWorksCollapsed(f === 'all' && !worksExpanded); // a category shows all of its work
  });
}));

/* Portfolio: only the first cards until "see all" */
let worksExpanded = false;
const worksGrid = $('.works--photos');
const worksMore = $('#worksMore');
function setWorksCollapsed(on) {
  worksGrid?.classList.toggle('is-collapsed', on);
  if (worksMore) worksMore.closest('.works-more').hidden = !on;
}
worksMore?.addEventListener('click', () => {
  worksExpanded = true;
  worksMore.setAttribute('aria-expanded', 'true');
  setWorksCollapsed(false);
  $('.works--photos .work.is-extra:not([hidden]) .work-open')?.focus({ preventScroll: true });
});

/* Motion system (entrances, reveals, sheets, feedback). If it fails, content stays visible. */
try { initMotion(); } catch (e) {
  console.warn('motion disabled:', e);
  document.documentElement.classList.remove('motion');
}

/* Translate anything created dynamically above */
I18N.apply();

/* Year */
$$('[data-year]').forEach(el => (el.textContent = new Date().getFullYear()));
