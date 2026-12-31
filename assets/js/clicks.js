/* Tells Google Analytics when someone clicks a button we want to count, or
 * prints a page. Clicks go by where a link leads, so links typed into a page's
 * text count too.
 * Registration is counted in _layouts/event.html. google-analytics.html adds
 * this file, so it's only on the live site.
 */
(function () {
  var RACES = /^\/(curnow|voyageur|spring-series|fall-series)(?=\/|$)/;

  function leadsTo(link, site) {
    return ('.' + link.hostname).endsWith('.' + site);
  }

  function nameFor(link) {
    var here = link.hostname === location.hostname;
    if (here && link.pathname.endsWith('.gpx')) return 'gpx_download';
    if (here && link.pathname === '/volunteer' && link.matches('.button')) return 'volunteer_click';
    if (here && link.pathname.endsWith('/aid-stations')) return 'aid_stations_click';
    if (here) return '';
    if (leadsTo(link, 'plotaroute.com')) return 'plotaroute_click';
    if (leadsTo(link, 'signupgenius.com')) return 'volunteer_signup_click';
    if (leadsTo(link, 'paypal.com')) return 'donate_click';
    if (/waiver/i.test(link.textContent)) return 'waiver_download';
    return '';
  }

  function count(name, about) {
    var race = location.pathname.match(RACES);
    if (race) about.race = race[1];
    if (window.gtag) gtag('event', name, about);
  }

  document.addEventListener('click', function (event) {
    var link = event.target.closest && event.target.closest('a[href]');
    var name = link && nameFor(link);
    if (name) count(name, {link_url: link.href});
  });

  // The browser says when its print window opens, whether from our button or
  // its own menu, but not whether the page was printed. Once a visit is enough.
  window.addEventListener('beforeprint', function () {
    count('page_print', {});
  }, {once: true});
})();
