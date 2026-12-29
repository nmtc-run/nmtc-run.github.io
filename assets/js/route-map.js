/* Every map: the topo, satellite, and street views, and how routes and their
 * names are drawn on them.
 */

/* ── Reading a route ── */

/* A route's lines and named places, from its GPX file. */
function readRoute(text) {
  var gpx = new DOMParser().parseFromString(text, 'application/xml');
  function at(point) {
    var place = [Number(point.getAttribute('lat')),
                 Number(point.getAttribute('lon'))];
    var height = point.getElementsByTagName('ele')[0];
    if (height) place.push(Number(height.textContent));  // In meters
    return place;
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

/* A route's lines from _data/shapes, such as "46.7,-92.1 46.8,-92.1 / ...". */
function routeLines(text) {
  return (text || '').split(' / ').map(function (line) {
    return line.split(' ').filter(Boolean).map(function (pair) {
      return pair.split(',').map(Number);
    });
  }).filter(function (line) { return line.length; });
}

/* ── The topo view ── */

/* It's drawn here, from the files in /assets/topo: hills every 20 meters, or
   every 5 or 10 in the closer look at a course. */
var TopoLayer = L.GridLayer.extend({
  initialize: function (options) {
    L.GridLayer.prototype.initialize.call(this, options);
    this.sheets = [];
    var style = getComputedStyle(document.documentElement);
    this.colors = {};
    ['land', 'line', 'lake'].forEach(function (name) {
      this.colors[name] = style.getPropertyValue('--' + name).trim();
    }, this);
    this.load('region', 0);
  },

  /* from is the zoom at which a sheet starts to show. */
  load: function (name, from) {
    if (this.sheets[name]) return;
    this.sheets[name] = true;
    var layer = this;
    fetch('/assets/topo/' + name + '.json').then(function (reply) {
      if (!reply.ok) throw new Error(reply.status);
      return reply.json();
    }).then(function (sheet) {
      sheet.from = from;
      sheet.water = sheet.water.map(unpack);
      sheet.lines = sheet.lines.map(unpack);
      layer.sheets.push(sheet);
      layer.sheets.sort(function (a, b) { return a.from - b.from; });
      if (layer._map) layer.redraw();
    }).catch(function (error) {  // The routes still show
      console.error('No topo map for ' + name, error);
    });

    function unpack(steps) {
      var x = 0, y = 0, line = {points: [], box: [1e9, 1e9, -1e9, -1e9]};
      for (var i = 0; i < steps.length; i += 2) {
        x += steps[i];
        y += steps[i + 1];
        line.points.push(x, y);
        line.box = [Math.min(line.box[0], x), Math.min(line.box[1], y),
                    Math.max(line.box[2], x), Math.max(line.box[3], y)];
      }
      return line;
    }
  },

  createTile: function (at) {
    var tile = document.createElement('canvas');
    var size = this.getTileSize().x;
    var sharp = Math.min(window.devicePixelRatio || 1, 2);
    tile.width = tile.height = size * sharp;
    var draw = tile.getContext('2d');
    draw.scale(sharp, sharp);
    draw.fillStyle = this.colors.land;
    draw.fillRect(0, 0, size, size);
    this.sheets.forEach(function (sheet) {
      if (at.z < sheet.from) return;
      var world = size * Math.pow(2, at.z);
      var k = sheet.s * world;
      var left = sheet.x * world - at.x * size;
      var top = sheet.y * world - at.y * size;
      // What this tile covers, in the sheet's own steps
      var x0 = -left / k, y0 = -top / k, x1 = x0 + size / k, y1 = y0 + size / k;
      if (x1 < 0 || y1 < 0 || x0 > sheet.w || y0 > sheet.h) return;

      function trace(lines, close) {
        draw.beginPath();
        lines.forEach(function (line) {
          var box = line.box;
          if (box[2] < x0 || box[3] < y0 || box[0] > x1 || box[1] > y1) return;
          for (var i = 0; i < line.points.length; i += 2) {
            var x = left + line.points[i] * k, y = top + line.points[i + 1] * k;
            if (i) draw.lineTo(x, y); else draw.moveTo(x, y);
          }
          if (close) draw.closePath();
        });
      }

      draw.save();
      draw.beginPath();
      draw.rect(left, top, sheet.w * k, sheet.h * k);
      draw.clip();
      draw.fillStyle = this.colors.land;
      draw.fillRect(0, 0, size, size);
      trace(sheet.water, true);
      draw.fillStyle = this.colors.lake;
      draw.fill('evenodd');
      trace(sheet.lines);
      draw.strokeStyle = this.colors.line;
      draw.lineWidth = 1.2;
      draw.lineJoin = 'round';
      draw.stroke();
      draw.restore();
    }, this);
    return tile;
  }
});

/* The streets and photos name their own towns. */
var TOWNS = [
  ['Duluth', 46.7752, -92.1466], ['Superior', 46.7051, -92.105],
  ['Carlton', 46.6612, -92.4313], ['Cloquet', 46.7216, -92.4594],
  ['Lake Superior', 46.7714, -91.953, 'lake']
];

/* ── The map ── */

/* A map without a route on it yet. The page's title may lie on top of it. */
function routeMap(box) {
  var phone = window.matchMedia('(pointer: coarse)').matches;
  var hero = box.closest('.hero');
  var corner = 'bottomright';
  var map = L.map(box, {
    // One finger, or the wheel, scrolls the page past the map
    dragging: !phone, scrollWheelZoom: false, zoomSnap: 0.25, zoomDelta: 1,
    minZoom: 9, zoomControl: false, fadeAnimation: false
  });
  map.createPane('names').style.zIndex = 620;  // Above the routes and dots
  var topo = map.topo = new TopoLayer({maxZoom: 19});
  var satellite = L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/'
    + 'services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19, maxNativeZoom: 16,  // Closer in, it enlarges the photos
    attribution: 'Photos: <a href="https://www.usgs.gov/programs/'
      + 'national-geospatial-program/national-map" target="_blank"'
      + ' rel="noopener">USGS, USDA</a>'
  });
  // The streets are gray, so that the routes' colors stand out
  var streets = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, className: 'gray-map',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright"'
      + ' target="_blank" rel="noopener">OpenStreetMap</a> contributors'
  });
  map.towns = L.layerGroup(TOWNS.map(function (town) {
    return L.marker([town[1], town[2]], {
      interactive: false, keyboard: false, pane: 'names',
      icon: L.divIcon({
        className: 'town ' + (town[3] || ''), iconSize: null,
        html: '<span>' + town[0] + '</span>'
      })
    });
  }));
  var views = [
    {layer: topo, name: 'Topo view'},
    {layer: satellite, name: 'Satellite view'},
    {layer: streets, name: 'Street view'}
  ];
  // Each square overlaps the next by a pixel, so no lines show between them
  views.forEach(function (view) {
    view.layer.on('tileloadstart', function (event) {
      var size = view.layer.getTileSize().x + 1 + 'px';
      event.tile.style.width = event.tile.style.height = size;
    });
  });
  function show(chosen) {
    views.forEach(function (view) {
      var on = view === chosen;
      if (on) map.addLayer(view.layer); else map.removeLayer(view.layer);
      if (view.button) view.button.setAttribute('aria-pressed', on);
    });
    map[chosen.layer === topo ? 'addLayer' : 'removeLayer'](map.towns);
    box.classList.toggle('photos', chosen.layer === satellite);
    // The title is easy to read on the topo view, but needs a card on others
    if (hero) hero.classList.toggle('busy', chosen.layer !== topo);
    map.fire('credit');  // It can come or go, and the elevation makes room for it
  }
  /* The Layers button, which opens a list of the views beside it. */
  var layers = L.control({position: corner});
  layers.onAdd = function () {
    var group = L.DomUtil.create('div', 'layers');
    var button = L.DomUtil.create('button', 'layers-open', group);
    button.type = 'button';
    button.title = 'Layers';
    button.setAttribute('aria-label', 'Layers');
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">'
      + '<path d="M12 3l9 5-9 5-9-5zM3 12.5l9 5 9-5M3 17l9 5 9-5"/></svg>';
    var list = L.DomUtil.create('div', 'layers-list', group);
    list.setAttribute('role', 'group');
    list.setAttribute('aria-label', 'Map view');
    function open(on) {
      list.hidden = !on;
      button.setAttribute('aria-expanded', on);
    }
    open(false);
    button.addEventListener('click', function () { open(list.hidden); });
    views.forEach(function (view) {
      view.button = L.DomUtil.create('button', '', list);
      view.button.type = 'button';
      view.button.textContent = view.name;
      view.button.addEventListener('click', function () {
        show(view);
        button.focus();
        open(false);
      });
    });
    group.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape' || list.hidden) return;
      button.focus();
      open(false);
    });
    group.addEventListener('focusout', function (event) {
      if (event.relatedTarget && !group.contains(event.relatedTarget)) open(false);
    });
    document.addEventListener('pointerdown', function (event) {
      if (!group.contains(event.target)) open(false);
    });
    L.DomEvent.disableClickPropagation(group);
    return group;
  };
  if (!('topoOnly' in box.dataset)) layers.addTo(map);
  L.control.zoom({position: corner}).addTo(map);

  /* The button that shows the whole course again. It's there once the map has
     been zoomed. From the first zoom on, the title's card is solid white, since a route
     can run under it. It stays that way, so that it doesn't come and go. */
  var fitted = null, fitting = false;  // What showLines() last showed
  var whole = L.DomUtil.create('button', 'map-all');
  whole.type = 'button';
  whole.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 19a2 2 0 1 0 4 0'
    + 'a2 2 0 0 0-4 0M17 5a2 2 0 1 0 4 0a2 2 0 0 0-4 0M11 19h5.5a3.5 3.5 0 0 0 0-7h-8'
    + 'a3.5 3.5 0 0 1 0-7H13"/></svg>';
  whole.addEventListener('click', function () {
    map.showLines(fitted.lines, fitted.options);
  });
  L.DomEvent.disableClickPropagation(whole);
  whole.hidden = true;
  var wholeControl = L.control({position: corner});
  wholeControl.onAdd = function () { return whole; };
  wholeControl.addTo(map);
  map.on('zoomend', function () {
    if (!fitted || fitting) return;
    whole.hidden = false;
    if (hero) hero.classList.add('zoomed');
  });

  show(views[0]);
  map.attributionControl.setPrefix(false);

  /* What lies on top of the map, in the map's own pixels. */
  map.covered = function () {
    var frame = box.getBoundingClientRect();
    return Array.from(document.querySelectorAll('.top, [data-covers-map], [data-under-bar]'))
      .concat(Array.from(box.querySelectorAll('.leaflet-control')))
      .map(function (item) {
        var r = item.getBoundingClientRect();
        return [r.left - frame.left, r.top - frame.top,
                r.right - frame.left, r.bottom - frame.top];
      }).filter(function (r) {
        return r[2] > 0 && r[3] > 0 && r[0] < frame.width && r[1] < frame.height
          && r[2] > r[0];
      });
  };

  /* Fits the map to some lines, clear of the title. If they'd run under it,
     they go beside it instead. The options are maxZoom, and many, for more
     than one course. */
  map.showLines = function (lines, options) {
    options = options || {};
    var frame = box.getBoundingClientRect();
    var points = [].concat.apply([], lines);
    if (!points.length) return;
    fitted = {lines: lines, options: options};
    fitting = true;
    whole.hidden = true;
    whole.title = options.many ? 'Show all the courses' : 'Show the whole course';
    whole.setAttribute('aria-label', whole.title);
    function edge(selector, side) {
      var item = document.querySelector(selector);
      return item ? item.getBoundingClientRect()[side] : null;
    }
    // On a phone, the home page's buttons float under the bar
    var bar = window.matchMedia('(max-width: 860px)').matches && edge('[data-under-bar]', 'bottom')
      || edge('.top', 'bottom');
    var low = edge('[data-map-floor]', 'top');
    var pad = Math.min(56, frame.width / 9);
    var top = Math.max(bar === null ? 0 : bar - frame.top, 0) + pad * 0.7;
    var bottom = Math.max(low === null ? 0 : frame.bottom - low, 0) + pad * 0.7;
    var title = document.querySelector('.hero [data-covers-map]');
    var words = title && title.getBoundingClientRect();
    var beside = words && words.width && words.top < frame.bottom - 20
      ? words.right - frame.left + 28 : 0;
    var bounds = L.latLngBounds(points);
    var right = pad * 1.6;
    function fit(left) {
      map.fitBounds(bounds, {
        paddingTopLeft: [left, top], paddingBottomRight: [right, bottom],
        maxZoom: options.maxZoom || 16, animate: false
      });
    }
    function meets(r) {
      return points.some(function (point) {
        var at = map.latLngToContainerPoint(point);
        return at.x > r[0] - 14 && at.x < r[2] && at.y > r[1] - 14 && at.y < r[3];
      });
    }
    function fitAll() {
      fit(pad);
      if (beside && beside < frame.width * 0.7
          && meets([0, 0, beside, words.bottom - frame.top + 10])) fit(beside);
    }
    fitAll();

    // Clear of the buttons in the corner, too, by whichever way keeps the
    // course bigger: moving it left, or moving it up or down
    var buttons = box.querySelector('.leaflet-right.leaflet-bottom');
    var spot = buttons && buttons.getBoundingClientRect();
    if (spot && spot.height && meets(
      [spot.left - frame.left, spot.top - frame.top, frame.width, frame.height])) {
      var ways = [
        [frame.right - spot.left + 18, top, bottom],
        [right, top, frame.bottom - spot.top + 14]
      ];
      var zooms = ways.map(function (way) {
        right = way[0]; top = way[1]; bottom = way[2];
        fitAll();
        return map.getZoom();
      });
      if (ways[0][0] < frame.width / 2 && zooms[0] > zooms[1]) {
        right = ways[0][0]; top = ways[0][1]; bottom = ways[0][2];
        fitAll();
      }
    }
    fitting = false;
  };
  // A scrollbar can narrow the map after it's drawn
  if (window.ResizeObserver) {
    new ResizeObserver(function () {
      map.invalidateSize({pan: false});
    }).observe(box);
  }
  return map;
}

/* ── Routes and their names ── */

/* A route in its color, with white underneath to lift it off the map. */
function drawRoute(map, lines, color, weight) {
  var width = weight || 4;
  var route = {
    under: L.polyline(lines, {
      color: '#fff', weight: width + 4, interactive: false
    }).addTo(map),
    line: L.polyline(lines, {color: color, weight: width}).addTo(map)
  };
  route.toFront = function () {
    route.under.bringToFront();
    route.line.bringToFront();
  };
  route.remove = function () {
    route.under.remove();
    route.line.remove();
  };
  return route;
}

/* Whether a finger's move is a swipe along the elevation, rather than the start
 * of scrolling the page. Once it is, it stays one until the finger lifts.
 */
function swipesOn(ridge) {
  var from = null, swiping = false;
  ridge.addEventListener('pointerdown', function (event) { from = event; swiping = false; });
  return function (event) {
    if (!from) return false;
    var x = Math.abs(event.clientX - from.clientX), y = Math.abs(event.clientY - from.clientY);
    swiping = swiping || (x > 6 && x > y);
    return swiping;
  };
}

/* The spot that's a share of the way along a route's line, from 0 to 1. */
function placeAlong(map, line, part) {
  var far = [0];
  for (var i = 1; i < line.length; i++) far.push(far[i - 1] + map.distance(line[i - 1], line[i]));
  var at = part * far[far.length - 1];
  var n = Math.max(1, far.findIndex(function (meters) { return meters >= at; }));
  var share = (at - far[n - 1]) / ((far[n] - far[n - 1]) || 1);
  return [0, 1].map(function (side) {
    return line[n - 1][side] + (line[n][side] - line[n - 1][side]) * share;
  });
}

/* A course's elevation, along the bottom of its map. Each point of climb is how
 * far along the course it is, and how high, both from 0 to 1. It returns a
 * function that says where a distance along the course is in the drawing.
 *
 * The race ends to the left of the map's buttons, so that they can stay in
 * their corner without covering any of it. From there, the line runs level to
 * the edge. If it would run through the map's credit, all of it moves up.
 * The topo view has no credit, so draw it again on the map's 'credit' event.
 * With an inset, it's level for that far at the start, too.
 */
function drawRidge(mapBox, ridge, climb, inset) {
  var width = ridge.parentNode.clientWidth;
  var phone = window.matchMedia('(max-width: 860px)').matches;
  var tall = phone ? 88 : 110, raise = 0, start = inset || 0, end = width - start;
  var frame = mapBox.getBoundingClientRect();
  var buttons = Array.from(mapBox.querySelectorAll('.leaflet-control-zoom, .layers-open, .map-all'))
    .map(function (button) { return button.getBoundingClientRect(); })
    .filter(function (box) { return box.width; });
  if (buttons.length) {
    end = Math.min.apply(null, buttons.map(function (box) { return box.left; })) - frame.left
      - (inset ? 18 : 0);  // A dot at the finish needs room
  }
  var course = climb.map(function (point) {
    return [start + point[0] * (end - start), point[1] * tall];
  });
  var line = [[-20, course[0][1]]].concat(
    course, [[width + 20, course[course.length - 1][1]]]
  );
  var credit = mapBox.querySelector('.leaflet-control-attribution').getBoundingClientRect();
  var left = credit.left - frame.left - 8;
  var lowest = line.reduce(function (low, point, i) {
    var next = line[i + 1];
    if (!next || next[0] < left) return low;
    var part = Math.max(0, (left - point[0]) / (next[0] - point[0]));
    return Math.min(low, point[1] + (next[1] - point[1]) * part, next[1]);
  }, tall);
  raise = credit.height ? Math.max(0, credit.height + 9 - lowest) : 0;  // The topo view has none
  var height = Math.ceil(tall + raise);
  var points = line.map(function (point) {
    return point[0].toFixed(1) + ',' + (height - raise - point[1]).toFixed(1);
  }).join(' ');
  ridge.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
  ridge.style.height = height + 'px';
  ridge.innerHTML = '<path d="M-20,' + (height + 1) + ' ' + points + ' ' + (width + 20) + ',' + (height + 1) + 'z"/>'
    + '<polyline class="edge" points="' + points + '"/><polyline points="' + points + '"/>';
  return function (along) {
    var x = start + along * (end - start);
    var i = course.findIndex(function (point) { return point[0] >= x; });
    if (i < 0) i = course.length - 1;
    var from = course[Math.max(i - 1, 0)], to = course[i];
    var part = to[0] > from[0] ? Math.max(0, (x - from[0]) / (to[0] - from[0])) : 0;
    return {x: x, y: height - raise - from[1] - (to[1] - from[1]) * part};
  };
}

/* The names on a map, each beside its dot, wherever it covers the least.
 * They're placed again whenever the map's zoom or size changes.
 *
 *   names.add({at, name, color, open, first}), names.lines = [...], names.place()
 *
 * On a crowded map, the names marked first always show.
 */
function mapNames(map) {
  var names = {all: [], lines: []};
  var SPOTS = [[1, 0], [-1, 0], [1, -1], [1, 1], [-1, -1], [-1, 1], [0, -1], [0, 1]];

  names.add = function (item) {
    item.dot = L.circleMarker(item.at, {
      // They match the dots on the elevation
      radius: 5, weight: 3, color: item.color, fillColor: '#fff', fillOpacity: 1,
      pane: 'markerPane', renderer: names.dots
    }).addTo(map);
    // The name, rather than the dot, is what the keyboard and mouse reach
    var label = document.createElement(item.open ? 'button' : 'span');
    if (item.open) label.type = 'button';
    label.textContent = item.name;
    item.label = label;
    item.marker = L.marker(item.at, {
      pane: 'names', interactive: false, keyboard: false,
      icon: L.divIcon({className: 'map-name', iconSize: null, html: label})
    }).addTo(map);
    if (item.open) {
      L.DomEvent.disableClickPropagation(label);
      label.addEventListener('click', item.open);
      item.dot.on('click', item.open);
    }
    names.all.push(item);
    return item;
  };
  names.dots = L.svg({pane: 'markerPane'});

  names.clear = function () {
    names.all.forEach(function (item) {
      item.dot.remove();
      item.marker.remove();
    });
    names.all = [];
    names.lines = [];
  };

  names.place = function () {
    var size = map.getSize();
    if (!size.x || !names.all.length) return;
    var covered = map.covered();
    var towns = [];
    map.towns.eachLayer(function (town) {
      var item = town.getElement();
      if (!item) return;
      var at = map.latLngToContainerPoint(town.getLatLng());
      var span = item.firstChild;
      var half = span.offsetWidth / 2;
      // Near the edge, it moves over to stay whole
      var over = Math.max(-half - 10, Math.min(half + 10,
        Math.min(0, size.x - 10 - at.x - half) + Math.max(0, 10 + half - at.x)));
      span.style.marginLeft = over + 'px';
      at.x += over;
      towns.push({item: item, box: [
        at.x - half, at.y - span.offsetHeight / 2,
        at.x + half, at.y + span.offsetHeight / 2
      ]});
    });
    // The routes, as dots every few pixels
    var trail = [];
    names.lines.forEach(function (line) {
      var last = null;
      line.forEach(function (point) {
        var at = map.latLngToContainerPoint(point);
        if (last) {
          var n = Math.min(Math.ceil(last.distanceTo(at) / 5), 80);
          for (var i = 0; i < n; i++) {
            trail.push([last.x + (at.x - last.x) * i / n,
                        last.y + (at.y - last.y) * i / n]);
          }
        }
        last = at;
      });
    });
    var items = names.all.map(function (item) {
      var at = map.latLngToContainerPoint(item.at);
      return {item: item, at: at, hidden: false, w: item.label.offsetWidth,
              h: item.label.offsetHeight, box: null};
    });

    function overlap(a, b) {
      return Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0]))
        * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
    }

    /* How far a point is from a box. */
    function away(box, at) {
      return Math.hypot(Math.max(box[0] - at.x, 0, at.x - box[2]),
                        Math.max(box[1] - at.y, 0, at.y - box[3]));
    }

    function cost(me, box) {
      var sum = 0;
      items.forEach(function (other) {
        if (other !== me && other.box) sum += overlap(box, other.box) * 6;
        var dot = [other.at.x - 8, other.at.y - 8, other.at.x + 8, other.at.y + 8];
        sum += overlap(box, dot) * (other === me ? 1 : 5);
        // A name nearer to another dot would seem to belong to it
        if (other !== me && away(box, other.at) < away(box, me.at) + 4
            && other.at.distanceTo(me.at) > 3) sum += 1500;
      });
      covered.forEach(function (r) {
        var under = overlap(box, r);
        if (under) sum += 1000 + under * 8;  // Even its edge cuts off a letter
      });
      towns.forEach(function (town) { sum += overlap(box, town.box); });
      sum += ((box[2] - box[0]) * (box[3] - box[1])
        - overlap(box, [6, 6, size.x - 6, size.y - 6])) * 40;
      trail.forEach(function (p) {
        if (p[0] > box[0] - 4 && p[0] < box[2] + 4 && p[1] > box[1] && p[1] < box[3]) sum += 45;
      });
      return sum;
    }

    for (var round = 0; round < 3; round++) {
      items.forEach(function (me) {
        var least = Infinity, chosen = null;
        [12, 24, 40].forEach(function (gap, far) {
          SPOTS.forEach(function (spot, i) {
            var cx = me.at.x + spot[0] * (gap * (spot[1] ? 0.75 : 1) + me.w / 2);
            var cy = me.at.y + spot[1] * (gap * (spot[0] ? 0.75 : 1) + me.h / 2);
            var box = [cx - me.w / 2, cy - me.h / 2, cx + me.w / 2, cy + me.h / 2];
            var sum = cost(me, box) + i * 4 + far * 60;
            if (sum < least) { least = sum; chosen = box; }
          });
        });
        me.box = chosen;
      });
    }
    // On a small, crowded map, a name with no room waits until it's zoomed in.
    // Its dot still opens it
    items.forEach(function (me) {
      var room = (me.box[2] - me.box[0]) * (me.box[3] - me.box[1]);
      var hidden = !me.item.first && items.some(function (other) {
        if (other === me || other.hidden) return false;
        return overlap(me.box, other.box) > room * 0.08
          || overlap(me.box, [other.at.x - 5, other.at.y - 5,
                              other.at.x + 5, other.at.y + 5]) > 40;
      });
      // Nor should it seem to belong to another dot
      var off = away(me.box, me.at);
      hidden = hidden || !me.item.first && items.some(function (other) {
        return other !== me && off > 10 && away(me.box, other.at) < off;
      });
      me.hidden = hidden || overlap(me.box, [0, 0, size.x, size.y]) < room * 0.98;
      me.item.label.style.visibility = me.hidden ? 'hidden' : '';
    });
    items.forEach(function (me) {
      me.item.label.style.transform = 'translate('
        + Math.round(me.box[0] - me.at.x) + 'px,'
        + Math.round(me.box[1] - me.at.y) + 'px)';
    });
    // A town's name gives way to a race's, and the lake's to a town's
    towns.forEach(function (town, i) {
      town.item.classList.toggle('under', towns.slice(0, i).some(function (other) {
        return !other.item.classList.contains('under') && overlap(other.box, town.box) > 0;
      }) || items.some(function (me) {
        return (!me.hidden && overlap(me.box, town.box) > 0) || overlap(
          [me.at.x - 9, me.at.y - 9, me.at.x + 9, me.at.y + 9], town.box
        ) > 0;
      }) || covered.some(function (r) { return overlap(r, town.box) > 0; }));
    });
  };

  map.on('zoomend resize credit layeradd', function (event) {
    if (event.type === 'layeradd' && event.layer !== map.towns) return;
    window.requestAnimationFrame(names.place);
  });
  if (document.fonts) document.fonts.ready.then(names.place);
  return names;
}
