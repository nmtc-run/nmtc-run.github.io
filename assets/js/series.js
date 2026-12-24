/* The series pages: which race is next, its daylight, and the map.
 *
 * All of it is worked out in the visitor's browser, because GitHub rebuilds
 * the site only when a file changes, and "next" can't wait for that.
 */
(function () {
  var LAST_AFTERNOON_START = 16 * 60;  // Daylight matters to evening races
  var rows = Array.from(document.querySelectorAll('.aid-station.click-map'));
  var today = new Intl.DateTimeFormat('en-CA', {
    timeZone: RACE_ZONE, year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(new Date());
  var map = null;
  var routes = {};
  var everything = null;

  function show(row, name, text) {
    var item = row.querySelector('[data-show="' + name + '"]');
    if (!item || !text) return;
    item.querySelector('span').textContent = text;
    item.hidden = false;
  }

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
      row.querySelectorAll('.results-icon, .series-time').forEach(
        function (item) { item.classList.add('display-results'); }
      );
    }
    if (data.gps && !data.cancelled && start >= LAST_AFTERNOON_START) {
      var place = data.gps.split(',').map(Number);
      var light = daylight(
        data.date, start, place[0], place[1], Number(data.km)
      );
      if (light) {
        show(row, 'sunset', light.sunset);
        show(row, 'time-to-dark', light.timeToDark);
        show(row, 'min-pace', light.minPace);
      }
    }
  });

  /* The next race. A rain date counts once a race has been cancelled. */
  function nextRow() {
    var anyCancelled = rows.some(function (r) { return r.dataset.cancelled; });
    return rows.find(function (row) {
      return row.dataset.date >= today && !row.dataset.cancelled
        && (row.dataset.kind !== 'rain-date' || anyCancelled);
    });
  }

  function open(chosen) {
    rows.forEach(function (row) {
      row.classList.toggle('active', row === chosen);
      row.querySelector('.series-arrow-name').setAttribute(
        'aria-expanded', row === chosen
      );
    });
  }

  function toggle(row) {
    var opening = !row.classList.contains('active');
    open(opening ? row : null);
    if (opening) showOnMap(row.id); else showAll();
  }

  rows.forEach(function (row) {
    row.addEventListener('click', function (e) {
      // Leave the details alone, so that their text can be selected
      if (!e.target.closest('.as-details')) toggle(row);
    });
    row.querySelector('.series-arrow-name').addEventListener(
      'keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        toggle(row);
      }
    );
  });

  /* ── The map ── */

  function pinIcon(color) {
    return L.divIcon({
      className: 'map-pin', iconSize: [24, 32], iconAnchor: [12, 32],
      tooltipAnchor: [0, -30],
      html: '<svg viewBox="0 0 384 512" aria-hidden="true"><path fill="'
        + color + '" stroke="#fff" stroke-width="24" d="M384 192c0 87.4-117 '
        + '243-168.3 307.2c-12.3 15.3-35.1 15.3-47.4 0C117 435 0 279.4 0 '
        + '192C0 86 86 0 192 0S384 86 384 192z"/>'
        + '<circle cx="192" cy="192" r="64" fill="#fff"/></svg>'
    });
  }

  /* A route's lines and named places, from its GPX file. */
  function readRoute(text) {
    var gpx = new DOMParser().parseFromString(text, 'application/xml');
    function at(point) {
      return [Number(point.getAttribute('lat')),
              Number(point.getAttribute('lon'))];
    }
    return {
      lines: Array.from(gpx.getElementsByTagName('trkseg')).map(
        function (line) {
          return Array.from(line.getElementsByTagName('trkpt')).map(at);
        }
      ),
      places: Array.from(gpx.getElementsByTagName('wpt')).map(
        function (place) {
          return {name: place.textContent.trim(), at: at(place)};
        }
      )
    };
  }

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
      button.textContent = 'Show all races';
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
    var phone = window.matchMedia('(pointer: coarse)').matches;
    map = L.map(box, {
      // One finger, or the wheel, scrolls the page past the map
      dragging: !phone, scrollWheelZoom: false, zoomSnap: 0.5
    });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright"'
        + ' target="_blank">OpenStreetMap</a> contributors'
    }).addTo(map);
    map.attributionControl.setPrefix(false);
    everything = L.latLngBounds([]);
    placed.forEach(function (row) {
      var at = row.dataset.gps.split(',').map(Number);
      var name = row.querySelector('.as-name').textContent.trim();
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
    }));
  }

  /* ── Opening the page ── */

  // An address such as /fall-series#hartley opens that race
  var linked = rows.find(function (row) {
    return row.id === decodeURIComponent(window.location.hash.slice(1));
  });
  open(linked || nextRow());
  var drawn = drawMap();
  if (linked) {
    linked.scrollIntoView();
    if (drawn) drawn.then(function () { showOnMap(linked.id); });
  }
})();
