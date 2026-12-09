/* Privacy policy / terms pages: same language + theme preference as the main site */
(function () {
  var d = document.documentElement, KEY = 'nts-lang';
  function set(lang, save) {
    d.lang = lang;
    document.title = d.dataset['title' + (lang === 'en' ? 'En' : 'El')] || document.title;
    document.querySelectorAll('[data-lang]').forEach(function (b) {
      var on = b.dataset.lang === lang;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on);
    });
    if (save) try { localStorage.setItem(KEY, lang); } catch (e) { /* storage unavailable */ }
  }
  var saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) { /* storage unavailable */ }
  set(saved === 'en' ? 'en' : 'el', false);
  document.querySelectorAll('[data-lang]').forEach(function (b) {
    b.addEventListener('click', function () { set(b.dataset.lang, true); });
  });
})();
