/* The series pages, and the list of courses: which race is next, and the map.
 *
 * All of it is worked out in the visitor's browser, because GitHub rebuilds
 * the site only when a file changes, and "next" can't wait for that.
 */
(function () {
  var rows = Array.from(document.querySelectorAll('.schedule .race'));

  /* ── The list ── */

  rows.forEach(function (row) {
    var data = row.dataset;
    var start = minutesOf(data.time);
    if (data.time && start !== null) {
      row.querySelectorAll('.race-time').forEach(function (item) {
        item.textContent = asClock(start);
      });
    }
    if (data.kind === 'race' && !data.cancelled && data.date < TODAY) {
      row.querySelector('.race-time').hidden = true;
      row.querySelector('.past').hidden = false;
    }
    // calendar.js knows the next race of all, which may not be in this series
    var next = window.NEXT_RACE;
    row.classList.toggle('is-next', Boolean(next) && next.date === data.date);
  });

  /* An address such as /fall-series#hartley points out that race. */
  function openLinked() {
    var id = decodeURIComponent(window.location.hash.slice(1));
    rows.forEach(function (row) {
      row.classList.toggle('active', row.id === id);
      if (row.id === id) row.scrollIntoView({block: 'center'});
    });
  }

  /* ── The map ── */

  function drawMap() {
    var box = document.getElementById('series-map');
    var placed = rows.filter(function (row) { return row.dataset.gps; });
    if (!window.L || !placed.length) return;
    var map = routeMap(box);
    map.setView([46.75, -92.2], 11);
    var names = mapNames(map);
    placed.forEach(function (row) {
      var link = row.querySelector('.open');
      var at = row.dataset.gps.split(',').map(Number);
      names.lines.push([at]);
      names.add({
        at: at, name: link.textContent.trim(), color: row.dataset.color,
        first: row.classList.contains('is-next'),
        open: function () { window.location.href = link.href; }
      });
    });
    map.showLines(names.lines, {many: true});
    // The two long courses go first, so that the others lie on top of them.
    // Curnow runs along half of Voyageur, so it's a wider line underneath
    var long = {curnow: 11, voyageur: 5};
    placed.sort(function (a, b) {
      return (long[b.id] || 0) - (long[a.id] || 0);
    });
    Promise.all(placed.map(function (row) {
      var width = long[row.id] || 4;
      if (!row.dataset.route && !row.dataset.line) return null;
      // The list of courses has a simpler line for each, to be quicker
      return (row.dataset.line ? Promise.resolve(routeLines(row.dataset.line))
        : fetch(row.dataset.route).then(function (reply) {
          if (!reply.ok) throw new Error(reply.status);
          return reply.text();
        }).then(function (text) { return readRoute(text).lines; })
      ).then(function (lines) {
        var route = drawRoute(map, lines, row.dataset.color, width);
        if (row.dataset.line) route.under.bringToBack();  // Or it'd hide Curnow
        names.lines = names.lines.concat(lines);
        route.line.on('click', function () {
          window.location.href = row.querySelector('.open').href;
        });
        row.addEventListener('mouseenter', function () {
          route.toFront();
          route.line.setStyle({weight: width + 3});
        });
        row.addEventListener('mouseleave', function () {
          route.line.setStyle({weight: width});
        });
      }).catch(function (error) {  // Its dot and name still show
        console.error('No route for ' + row.id, error);
      });
    })).then(function () {
      map.showLines(names.lines, {many: true});  // With the routes to see, too
      names.place();
    });
  }

  drawMap();
  openLinked();
  window.addEventListener('hashchange', openLinked);
})();
