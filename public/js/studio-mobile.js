/**
 * Mockup Studio on phones — works like an app instead of a long scroll:
 *   · the preview stays pinned at the top (CSS: sticky) while one panel at a time shows below it
 *   · a fixed dock at the bottom: garment summary + quote button + tab bar (Ρούχο, Χρώμα, …)
 *   · garment picker becomes a swipe row with group chips (Μπλούζες / Φούτερ / Εργασίας)
 *   · full-screen preview and a download button on the preview itself
 * On tablets and desktop nothing changes: every step stays visible (all of this is CSS-gated).
 */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function initStudioMobile(studio) {
  const section = $('#studio');
  const dock = $('#studioDock');
  if (!section || !dock || !studio) return;
  const { t, pick } = window.I18N;
  const C = window.CATALOG;
  const mq = window.matchMedia('(max-width: 760px)');
  const editor = $('.studio', section);
  const stage = $('#studioStage');
  const steps = $$('.studio-panel .step[data-tab]', section);
  const tabs = $$('.dock-tab', dock);

  /* ---------- tabs: one panel at a time ---------- */
  function show(key, { scroll = false } = {}) {
    steps.forEach(s => s.classList.toggle('is-tab', s.dataset.tab === key));
    tabs.forEach(b => {
      const on = b.dataset.tab === key;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on);
      b.tabIndex = on ? 0 : -1;
    });
    // bring the whole editor into view (preview on top, panel below)
    if (scroll && mq.matches) {
      // scrolling down hides the header, so the preview can sit at the very top; scrolling up brings the header back
      const top = editor.getBoundingClientRect().top + window.scrollY - 6;
      if (Math.abs(window.scrollY - top) > 30) window.scrollTo({ top, behavior: 'smooth' });
    }
  }
  tabs.forEach((b, i) => {
    b.addEventListener('click', () => show(b.dataset.tab, { scroll: true }));
    b.addEventListener('keydown', e => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      const n = tabs[(i + d + tabs.length) % tabs.length];
      n.focus();
      show(n.dataset.tab);
    });
  });
  show('garment');

  /* ---------- dock only while the editor is on screen ---------- */
  let inView = false;
  const syncDock = () => {
    const on = inView && mq.matches;
    dock.classList.toggle('is-on', on);
    dock.inert = !on;
    document.documentElement.classList.toggle('dock-on', on);
    // while editing, the site header stays tucked away: nothing above the preview moves
    document.documentElement.classList.toggle('studio-on', on);
    fit();
  };

  /* panel height = what is really left between the pinned preview and the dock (iOS toolbars included) */
  const panel = $('.studio-panel', section);
  function fit() {
    if (!mq.matches) { panel.style.maxHeight = ''; return; }
    const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    const free = vh - 6 - stage.offsetHeight - 12 - dock.offsetHeight - 16;
    panel.style.maxHeight = Math.max(150, Math.round(free)) + 'px';
  }
  let fitRaf = 0;
  const refit = () => { cancelAnimationFrame(fitRaf); fitRaf = requestAnimationFrame(fit); };
  window.addEventListener('resize', refit);
  window.visualViewport?.addEventListener('resize', refit);
  window.addEventListener('orientationchange', refit);
  new IntersectionObserver(([e]) => { inView = e.isIntersecting; syncDock(); }, { rootMargin: '0px 0px -30% 0px' }).observe(editor);
  mq.addEventListener('change', () => { syncDock(); if (!mq.matches) setFull(false); });

  /* ---------- summary in the dock: "Hoodie · Μαύρο · 2 θέσεις" ---------- */
  const sum = $('#dockSum');
  const summary = () => {
    const st = studio.getState();
    const n = studio.getPrints().length;
    sum.textContent = `${pick(C.garments[st.garment].label)} · ${pick(st.color.name)}${n > 1 ? ` · ${n} ${t('dock.pos')}` : ''}`;
  };
  studio.onChange(summary);
  window.I18N.onChange(summary);
  summary();

  /* ---------- garment picker: group chips that jump along the swipe row ---------- */
  const picker = $('#garmentPicker');
  if (picker && C.groups) {
    const chips = document.createElement('div');
    chips.className = 'gp-chips';
    chips.setAttribute('role', 'group');
    chips.innerHTML = C.groups.map((g, i) =>
      `<button type="button" class="chip-btn${i ? '' : ' is-active'}" data-group="${g.key}" data-i18n-cat="groups.${i}.label">${pick(g.label)}</button>`).join('');
    picker.before(chips);
    const firstOf = key => $(`.gp[data-garment="${Object.keys(C.garments).find(k => C.garments[k].group === key)}"]`, picker);
    const mark = key => $$('[data-group]', chips).forEach(b => b.classList.toggle('is-active', b.dataset.group === key));
    chips.addEventListener('click', e => {
      const b = e.target.closest('[data-group]');
      const card = b && firstOf(b.dataset.group);
      if (!card) return;
      mark(b.dataset.group);
      picker.scrollTo({ left: card.offsetLeft - picker.offsetLeft - 16, behavior: 'smooth' });
    });
    let raf = 0;
    picker.addEventListener('scroll', () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const x = picker.scrollLeft + 40;
        const card = $$('.gp', picker).find(c => c.offsetLeft - picker.offsetLeft + c.offsetWidth > x);
        if (card) mark(C.garments[card.dataset.garment].group);
      });
    }, { passive: true });
  }

  /* ---------- tools on the preview ---------- */
  $('#stageDl')?.addEventListener('click', () => $('#downloadBtn').click());
  const fullBtn = $('#stageFull');
  function setFull(on) {
    stage.classList.toggle('is-full', on);
    document.documentElement.classList.toggle('no-scroll', on);
    fullBtn.setAttribute('aria-pressed', on);
    const label = t(on ? 'studio.exitFull' : 'studio.full');
    fullBtn.setAttribute('aria-label', label);
    fullBtn.title = label;
  }
  fullBtn?.addEventListener('click', () => setFull(!stage.classList.contains('is-full')));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && stage.classList.contains('is-full')) setFull(false); });
}
