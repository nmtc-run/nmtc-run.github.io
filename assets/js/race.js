/* Curnow's and Voyageur's pages: the aid stations, the map, and the elevation
 * chart. The route and its elevation come from one GPX file.
 */
(function () {
  var FEET = 3.28084;
  var MILE = 1609.344;
  var rows = Array.from(document.querySelectorAll('.stations .race'));
  var mapBox = document.getElementById('race-map');
  var chart = document.getElementById('race-elevation');
  var LINE = mapBox ? mapBox.dataset.color : '';  // The race's own color
  var map = null;
  var pins = [];       // One for each place, with every row that's there
  var names = null;
  var line = null;
  var here = null;     // Follows the pointer on the chart
  var profile = [];    // [miles, feet, latitude, longitude], along the route
  var stations = rows.map(function (row) {
    return {
      row: row, name: row.querySelector('.as-name').textContent.trim(),
      miles: Number(row.dataset.miles),
      at: row.dataset.gps ? row.dataset.gps.split(',').map(Number) : null
    };
  });

  /* ── The list ── */

  function open(chosen) {
    rows.forEach(function (row) {
      row.classList.toggle('active', row === chosen);
      row.querySelector('.open').setAttribute(
        'aria-expanded', row === chosen
      );
    });
    drawChart();
  }

  function toggle(row) {
    open(row.classList.contains('active') ? null : row);
  }

  rows.forEach(function (row) {
    row.querySelector('.summary').addEventListener('click', function () {
      toggle(row);
    });
    var show = row.querySelector('.show-on-map');
    if (show) {
      show.addEventListener('click', function () {
        showOnMap(row);
        mapBox.scrollIntoView();
      });
    }
  });

  /* ── The map ── */

  function showOnMap(row) {
    var pin = pins.find(function (p) { return p.rows.includes(row); });
    if (!map || !pin) return;
    map.setView(pin.at, 14);
    all.hidden = false;
  }

  function showAll() {
    if (!map) return;
    map.showLines(line || pins.map(function (pin) { return [pin.at]; }));
    all.hidden = true;
    names.place();
  }

  /* An out-and-back race passes some places twice. Choosing the pin again
     opens the next time it does. */
  function choose(pin) {
    var opened = pin.rows.findIndex(function (row) {
      return row.classList.contains('active');
    });
    var row = pin.rows[(opened + 1) % pin.rows.length];
    open(row);
    showOnMap(row);
  }

  function addPins() {
    stations.forEach(function (station) {
      if (!station.at) return;
      var name = mapName(station.name);
      var same = pins.find(function (pin) {
        return map.distance(pin.at, station.at) < 100;
      });
      if (same) {
        same.rows.push(station.row);
        same.miles.push(station.miles);
        if (!same.names.includes(name)) same.names.push(name);
        return;
      }
      pins.push({at: station.at, rows: [station.row], names: [name],
                 miles: [station.miles]});
    });
    var room = map.getSize().x > 700;
    pins.forEach(function (pin) {
      var name = pin.names.join(' and ').replace(
        'Start and Finish', room ? 'Start and finish' : 'Start'
      );
      if (room && !/^(Start|Finish)/.test(name)) {
        name += pin.miles.length > 1 ? ', miles ' + pin.miles.join(' and ')
          : ', mile ' + pin.miles[0];
      }
      names.add({
        at: pin.at, name: name, color: '#23292a', hollow: true,
        open: function () { choose(pin); }
      });
    });
  }

  /* "Start", "Zoo (turnaround)", or "Becks Road", on the map */
  function mapName(name) {
    return name.replace(/\s*\(.*\)/, '').replace(/^(Start|Finish):.*/, '$1');
  }

  function addRoute(route) {
    drawRoute(map, route.lines, LINE, 4.5);
    line = names.lines = route.lines;
  }

  var all = null;
  function addAllButton() {
    var control = L.control({position: 'bottomright'});
    control.onAdd = function () {
      all = L.DomUtil.create('button', 'map-all');
      all.type = 'button';
      all.hidden = true;
      all.textContent = 'Show the whole course';
      L.DomEvent.disableClickPropagation(all);
      all.addEventListener('click', showAll);
      return all;
    };
    control.addTo(map);
  }

  /* ── The elevation chart ── */

  function metersBetween(a, b) {
    var radians = Math.PI / 180;
    var x = (b[1] - a[1]) * radians * Math.cos((a[0] + b[0]) / 2 * radians);
    var y = (b[0] - a[0]) * radians;
    return Math.sqrt(x * x + y * y) * 6371000;
  }

  function measure(route) {
    var meters = 0, last = null;
    route.lines.forEach(function (points) {
      points.forEach(function (point) {
        if (last) meters += metersBetween(last, point);
        last = point;
        if (point.length > 2) {
          profile.push([meters / MILE, point[2] * FEET, point[0], point[1]]);
        }
      });
    });
    // A GPX file never measures quite the official distance, so stretch it to
    // end where the list does. A list without its finish would be far off
    var finish = Math.max.apply(null, stations.map(function (station) {
      return station.miles;
    }));
    var stretch = finish / (meters / MILE);
    if (stretch > 0.95 && stretch < 1.05) {
      profile.forEach(function (point) { point[0] *= stretch; });
    }
  }

  /* Where the route passes a station: the nearest point to it, not far from
     the miles it's listed at. */
  function spotOf(station) {
    var best = null, least = Infinity;
    profile.forEach(function (point) {
      var off = Math.abs(point[0] - station.miles);
      if (off > 2) return;
      var away = station.at
        ? metersBetween(station.at, [point[2], point[3]]) : off;
      if (away < least) { least = away; best = point; }
    });
    return best;
  }

  function shortName(name) {
    return name.replace(/\s*\(.*\)/, '')
      .replace(/^(Start|Finish|Turnaround):.*/, '$1');
  }

  function draw(parent, tag, details, text) {
    var item = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.keys(details).forEach(function (name) {
      item.setAttribute(name, details[name]);
    });
    if (text) item.textContent = text;
    parent.appendChild(item);
    return item;
  }

  function drawChart() {
    if (!chart || profile.length < 2) return;
    chart.textContent = '';
    var width = chart.clientWidth, height = 280;
    var left = 48, right = 44, top = 84, bottom = 40;
    var length = profile[profile.length - 1][0];
    var feet = profile.map(function (point) { return point[1]; });
    var low = Math.floor(Math.min.apply(null, feet) / 200) * 200;
    var high = Math.ceil(Math.max.apply(null, feet) / 200) * 200;
    if (high === low) high += 200;
    function x(miles) {
      return left + miles / length * (width - left - right);
    }
    function y(value) {
      return height - bottom
        - (value - low) / (high - low) * (height - top - bottom);
    }
    var svg = draw(chart, 'svg', {
      width: width, height: height, viewBox: '0 0 ' + width + ' ' + height
    });

    for (var level = low; level <= high; level += 200) {
      draw(svg, 'line', {
        x1: left, x2: width - right, y1: y(level), y2: y(level),
        'class': 'grid'
      });
      draw(svg, 'text', {
        x: left - 8, y: y(level) + 4, 'text-anchor': 'end'
      }, level.toLocaleString('en-US'));
    }
    var step = [1, 2, 5, 10, 20].find(function (miles) {
      return miles / length * (width - left - right) >= 44;
    }) || 50;
    for (var mile = 0; mile <= length; mile += step) {
      draw(svg, 'text', {
        x: x(mile), y: height - bottom + 18, 'text-anchor': 'middle'
      }, String(mile));
    }
    draw(svg, 'text', {
      x: left + (width - left - right) / 2, y: height - 4,
      'text-anchor': 'middle'
    }, 'Miles');
    draw(svg, 'text', {x: 0, y: top - 14}, 'Feet');

    var path = profile.map(function (point, i) {
      return (i ? 'L' : 'M') + x(point[0]).toFixed(1) + ' '
        + y(point[1]).toFixed(1);
    }).join('');
    draw(svg, 'path', {
      d: path + 'L' + x(length) + ' ' + y(low) + 'L' + left + ' ' + y(low)
        + 'Z', fill: LINE
    });
    draw(svg, 'path', {
      d: path, fill: 'none', stroke: LINE, 'stroke-width': 2,
      'stroke-linejoin': 'round'
    });

    var cross = draw(svg, 'line', {
      y1: top, y2: height - bottom, 'class': 'cross', visibility: 'hidden'
    });
    // Names need some room between them. The start, the finish, the turnaround,
    // and the open one come first, and each dot still opens its station
    var named = [];
    function first(station) {
      return station.row.classList.contains('active') ? 0
        : /^(Start|Finish|Turnaround)/.test(station.name) ? 1 : 2;
    }
    stations.slice().sort(function (a, b) {
      return first(a) - first(b);
    }).forEach(function (station) {
      var spot = spotOf(station);
      if (!spot) return;
      var clear = named.every(function (at) {
        return Math.abs(at - x(spot[0])) >= 19;
      });
      if (clear) named.push(x(spot[0]));
      var active = station.row.classList.contains('active');
      var group = draw(svg, 'g', {
        'class': 'stop' + (active ? ' active' : '')
      });
      var sx = x(spot[0]), sy = y(spot[1]);
      draw(group, 'line', {x1: sx, x2: sx, y1: top - 4, y2: sy});
      draw(group, 'circle', {
        cx: sx, cy: sy, r: active ? 7 : 5
      });
      if (clear) draw(group, 'text', {
        x: 0, y: 0,
        transform: 'translate(' + (sx + 4) + ' ' + (top - 8) + ') rotate(-45)'
      }, shortName(station.name));
      // Easier to hit than the dot
      draw(group, 'rect', {
        x: sx - 8, y: top - 8, width: 16, height: height - bottom - top + 8,
        fill: 'transparent'
      });
      group.addEventListener('click', function () { toggle(station.row); });
    });

    var tip = document.createElement('div');
    tip.className = 'elevation-tip';
    tip.hidden = true;
    chart.appendChild(tip);

    function follow(e) {
      var at = (e.clientX - svg.getBoundingClientRect().left - left)
        / (width - left - right) * length;
      if (at < 0 || at > length) return leave();
      var point = profile.reduce(function (best, next) {
        return Math.abs(next[0] - at) < Math.abs(best[0] - at) ? next : best;
      });
      var px = x(point[0]);
      cross.setAttribute('x1', px);
      cross.setAttribute('x2', px);
      cross.setAttribute('visibility', 'visible');
      tip.textContent = Math.round(point[1]).toLocaleString('en-US')
        + ' ft at ' + point[0].toFixed(1) + ' mi';
      tip.hidden = false;
      tip.style.left = Math.min(
        Math.max(px - tip.offsetWidth / 2, 0), width - tip.offsetWidth
      ) + 'px';
      if (map) {
        if (!here) {
          here = L.circleMarker([point[2], point[3]], {
            radius: 8, color: '#fff', weight: 3, fillColor: LINE,
            fillOpacity: 1, interactive: false
          });
        }
        here.setLatLng([point[2], point[3]]).addTo(map);
      }
    }
    function leave() {
      cross.setAttribute('visibility', 'hidden');
      tip.hidden = true;
      if (here) here.remove();
    }
    svg.addEventListener('pointermove', follow);
    svg.addEventListener('pointerleave', leave);
  }

  /* ── Opening the page ── */

  if (!mapBox) return;
  if (window.L) {
    map = routeMap(mapBox);
    map.setView([46.72, -92.3], 11);
    names = mapNames(map);
    addAllButton();
    addPins();
    showAll();
  }
  fetch(mapBox.dataset.route).then(function (reply) {
    if (!reply.ok) throw new Error(reply.status);
    return reply.text();
  }).then(function (text) {
    var route = readRoute(text);
    measure(route);
    drawChart();
    if (map) {
      addRoute(route);
      showAll();
    }
  }).catch(function (error) {  // The pins still show
    console.error('No route for this race', error);
  });
  var drawn = chart.clientWidth;
  window.addEventListener('resize', function () {
    // A phone's address bar changes the height alone
    if (chart.clientWidth !== drawn) {
      drawn = chart.clientWidth;
      drawChart();
    }
  });
})();
