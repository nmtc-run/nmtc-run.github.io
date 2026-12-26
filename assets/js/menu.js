/* The menu on phones. On wider screens, the sidebar is always there. */
(function () {
  var side = document.getElementById('menu');
  var button = document.querySelector('.bar .menu');

  function show(open) {
    side.classList.toggle('open', open);
    document.body.classList.toggle('menu-open', open);
    button.setAttribute('aria-expanded', open);
  }

  button.addEventListener('click', function (e) {
    e.preventDefault();
    show(!side.classList.contains('open'));
  });
  button.addEventListener('keydown', function (e) {
    if (e.key === ' ') {  // It's a link, which only opens with Enter
      e.preventDefault();
      button.click();
    }
  });
  document.querySelector('.shade').addEventListener('click', function () {
    show(false);
  });
  side.addEventListener('click', function (e) {
    if (e.target.closest('a')) show(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || !side.classList.contains('open')) return;
    show(false);
    button.focus();
  });
  window.matchMedia('(max-width: 860px)').addEventListener(
    'change', function () { show(false); }
  );
})();
