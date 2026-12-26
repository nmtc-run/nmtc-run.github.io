/* The series pages, and the list of courses: which race is next, and the map.
 *
 * All of it is worked out in the visitor's browser, because GitHub rebuilds
 * the site only when a file changes, and "next" can't wait for that.
 */
(function () {
  var rows = Array.from(document.querySelectorAll('.schedule .race'));
  var today = new Intl.DateTimeFormat('en-CA', {
    timeZone: RACE_ZONE, year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(new Date());
  var map = null;
  var routes = {};
  var everything = null;

  /* ── The list ── */

  rows.forEach(function (row) {
    var data = row.dataset;
    var start = minutesOf(data.time);
    if (data.time && start !== null) {
      row.querySelectorAll('.race-time').forEach(function (item) {
        item.textContent = asClock(start);
      });
    }
    if (data.kind === 'race' && !data.cancelled && data.date < today) {
      row.querySelector('.race-time').hidden = true;
      row.querySelector('.past').hidden = false;
    }
  });

  function open(chosen) {
    rows.forEach(function (row) {
      row.classList.toggle('active', row === chosen);
    });
  }

  function toggle(row) {
    var opening = !row.classList.contains('active');
    open(opening ? row : null);
    if (opening) showOnMap(row.id); else showAll();
  }

  rows.forEach(function (row) {
    row.querySelector('.summary').addEventListener('click', function (e) {
      if (!e.target.closest('a')) toggle(row);
    });
  });

  /* ── The map ── */

  function addRoute(id, color, route) {
    var shown = routes[id];
    // White underneath, so that it stands out from the trails on the map
    shown.casing = L.polyline(route.lines, {
      color: '#fff', weight: 7, opacity: 0.8, interactive: false
    });
    shown.line = L.polyline(route.lines, {color: color, weight: 4});
    shown.line.bindTooltip(shown.name, {sticky: true});
    shown.line.on('click', function () { choose(id); });
    shown.places = L.layerGroup(route.places.map(function (place, i) {
      return L.circleMarker(place.at, {
        radius: 5, color: color, weight: 3, fillColor: '#fff', fillOpacity: 1
      }).bindTooltip(place.name, {
        // Each to a different side, since they're often close together
        permanent: true, direction: ['right', 'left', 'bottom', 'top'][i % 4]
      });
    }));
    everything.extend(shown.line.getBounds());
    shown.casing.addTo(map);
    shown.line.addTo(map);
  }

  function showOnMap(id) {
    if (!map) return;
    Object.keys(routes).forEach(function (other) {
      var places = routes[other].places;
      if (places) places[other === id ? 'addTo' : 'removeFrom'](map);
    });
    var shown = routes[id];
    if (!shown) return showAll();
    if (shown.line) {
      shown.casing.bringToFront();
      shown.line.bringToFront();
      map.fitBounds(
        shown.line.getBounds().extend(shown.pin.getLatLng()),
        {padding: [36, 36], maxZoom: 16}
      );
    } else {
      map.setView(shown.pin.getLatLng(), 14);
    }
  }

  function showAll() {
    if (!map) return;
    Object.keys(routes).forEach(function (id) {
      if (routes[id].places) routes[id].places.removeFrom(map);
    });
    map.fitBounds(everything, {padding: [36, 36]});
  }

  /* A pin or route clicked on the map opens its race in the list. */
  function choose(id) {
    open(document.getElementById(id));
    showOnMap(id);
  }

  function addAllButton() {
    var control = L.control({position: 'topright'});
    control.onAdd = function () {
      var button = L.DomUtil.create('button', 'map-all');
      button.type = 'button';
      button.textContent = rows[0].dataset.date ? 'Show all races' : 'Show all courses';
      L.DomEvent.disableClickPropagation(button);
      button.addEventListener('click', showAll);
      return button;
    };
    control.addTo(map);
  }

  function drawMap() {
    var box = document.getElementById('series-map');
    var placed = rows.filter(function (row) { return row.dataset.gps; });
    if (!box || !window.L || !placed.length) return;
    map = routeMap(box);
    everything = L.latLngBounds([]);
    placed.forEach(function (row) {
      var at = row.dataset.gps.split(',').map(Number);
      var name = row.querySelector('.open').textContent.trim();
      var pin = L.marker(at, {
        icon: pinIcon(row.dataset.color), alt: name, title: name
      });
      pin.on('click', function () { choose(row.id); });
      pin.addTo(map);
      everything.extend(at);
      routes[row.id] = {name: name, pin: pin};
    });
    map.fitBounds(everything, {padding: [36, 36]});
    addAllButton();
    return Promise.all(placed.map(function (row) {
      if (!row.dataset.route) return null;
      return fetch(row.dataset.route).then(function (reply) {
        if (!reply.ok) throw new Error(reply.status);
        return reply.text();
      }).then(function (text) {
        addRoute(row.id, row.dataset.color, readRoute(text));
      }).catch(function (error) {  // Its pin still shows
        console.error('No route for ' + row.id, error);
      });
    })).then(function () {
      // With the routes to see, too
      if (!document.querySelector('.race.active')) showAll();
    });
  }

  /* ── Opening the page ── */

  /* An address such as /fall-series#hartley opens that race. */
  function openLinked() {
    var linked = rows.find(function (row) {
      return row.id === decodeURIComponent(window.location.hash.slice(1));
    });
    if (!linked) return;
    open(linked);
    linked.scrollIntoView();
    if (drawn) drawn.then(function () { showOnMap(linked.id); });
  }

  // calendar.js knows the next race of all, which may not be in this series
  var next = window.NEXT_RACE;
  rows.forEach(function (row) {
    row.classList.toggle('is-next', Boolean(next) && next.date === row.dataset.date);
  });
  var drawn = drawMap();
  openLinked();
  window.addEventListener('hashchange', openLinked);
})();
