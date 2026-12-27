/* Curnow's and Voyageur's pages: the aid stations, the map, and the elevation
 * chart. The route and its elevation come from one GPX file.
 */
(function () {
  var FEET = 3.28084;
  var MILE = 1609.344;
  var rows = Array.from(document.querySelectorAll('.stations .race'));
  var mapBox = document.getElementById('race-map');
  var chart = document.getElementById('race-elevation');
  var ridge = document.querySelector('.ridge');
  var LINE = mapBox ? mapBox.dataset.color : '';  // The race's own color
  var map = null;
  var pins = [];       // One for each place, with every row that's there
  var names = null;
  var line = null;
  var here = null;     // Follows the pointer on the elevation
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
    // In the middle of what the title and the elevation leave open
    var hero = mapBox.parentNode, frame = mapBox.getBoundingClientRect();
    var words = hero.querySelector('.words').getBoundingClientRect();
    var floor = hero.querySelector('.floor');
    var left = words.top < frame.bottom - 20 ? words.right - frame.left : 0;
    var bottom = floor ? Math.min(floor.getBoundingClientRect().top - frame.top, frame.height) : frame.height;
    var top = document.querySelector('.top').offsetHeight + 20;
    var off = L.point(frame.width - (left + frame.width) / 2, frame.height - (top + bottom) / 2)
      .subtract([frame.width / 2, frame.height / 2]);
    map.setView(map.unproject(map.project(pin.at, 14).add(off), 14), 14, {animate: false});
  }

  function showAll() {
    if (!map) return;
    map.showLines(line || pins.map(function (pin) { return [pin.at]; }));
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
        at: pin.at, name: name, color: LINE,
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

  /* The point on the route that's nearest to some miles. */
  function pointAt(miles) {
    return profile.reduce(function (best, next) {
      return Math.abs(next[0] - miles) < Math.abs(best[0] - miles) ? next : best;
    });
  }

  /* Marks a point of the route on the map. */
  function showHere(point) {
    if (!map) return;
    if (!point) {
      if (here) here.remove();
      return;
    }
    if (!here) {
      here = L.circleMarker([point[2], point[3]], {
        radius: 8, color: '#fff', weight: 3, fillColor: LINE,
        fillOpacity: 1, interactive: false
      });
    }
    here.setLatLng([point[2], point[3]]).addTo(map);
  }

  /* ── The elevation along the bottom of the map ── */

  var REACH = 14;       // From an aid station's dot, in pixels
  var TAP_REACH = 22;
  var tip = null, spots = [], lineAt = null, shown = null, over = null;

  function drawHill() {
    if (!map || !ridge || profile.length < 2) return;
    var length = profile[profile.length - 1][0];
    var feet = profile.map(function (point) { return point[1]; });
    var low = Math.min.apply(null, feet), high = Math.max.apply(null, feet);
    // An average for each few pixels, so that the line isn't jagged
    var count = Math.min(300, Math.round(ridge.parentNode.clientWidth / 4));
    var sums = [];
    profile.forEach(function (point) {
      var i = Math.round(point[0] / length * count);
      sums[i] = sums[i] || [0, 0];
      sums[i][0] += point[1];
      sums[i][1] += 1;
    });
    var climb = [];
    for (var i = 0; i <= count; i++) {
      if (!sums[i]) continue;
      climb.push([i / count,
        0.08 + 0.82 * (sums[i][0] / sums[i][1] - low) / ((high - low) || 1)]);
    }
    tell(null);
    lineAt = drawRidge(mapBox, ridge, climb, ridge.parentNode.clientWidth > 860 ? 40 : 20);
    // Wider than the line, so that it's easy to point at
    draw(ridge, 'polyline', {
      'class': 'hit', points: ridge.querySelector('polyline').getAttribute('points')
    });
    spots = stations.map(function (station) {
      var spot = spotOf(station);
      if (!spot) return null;
      var at = lineAt(spot[0] / length);
      draw(ridge, 'circle', {'class': 'hit', cx: at.x, cy: at.y, r: REACH});
      return {
        x: at.x, y: at.y, station: station,
        dot: draw(ridge, 'circle', {cx: at.x, cy: at.y, r: 5})
      };
    }).filter(Boolean);
    over = draw(ridge, 'circle', {'class': 'here', r: 5, visibility: 'hidden'});
  }

  /* Says what's at a spot on the line, or, with nothing, hides what it said. */
  function tell(spot) {
    if (shown && shown.dot) shown.dot.classList.remove('on');
    shown = spot;
    if (tip) tip.hidden = !spot;
    if (over) over.setAttribute('visibility', spot && !spot.dot ? 'visible' : 'hidden');
    if (!spot) return showHere(null);
    if (!tip) {
      tip = document.createElement('div');
      tip.className = 'races-tip';
      mapBox.parentNode.append(tip);
    }
    var name = document.createElement('b');
    if (spot.dot) {
      spot.dot.classList.add('on');
      name.textContent = spot.station.name;
      tip.replaceChildren(name, spot.station.miles + ' mi');
    } else {
      over.setAttribute('cx', spot.x);
      over.setAttribute('cy', spot.y);
      tip.textContent = Math.round(spot.point[1]).toLocaleString('en-US') + ' ft';
    }
    var drawing = ridge.getBoundingClientRect();
    var frame = mapBox.parentNode.getBoundingClientRect();
    var left = drawing.left - frame.left + spot.x - tip.offsetWidth / 2;
    tip.style.left = Math.max(8, Math.min(left, frame.width - tip.offsetWidth - 8)) + 'px';
    tip.style.top = drawing.top - frame.top + spot.y - tip.offsetHeight - 13 + 'px';
    showHere(spot.point || spotOf(spot.station));
  }

  function spotNear(event, reach) {
    var drawing = ridge.getBoundingClientRect();
    var x = event.clientX - drawing.left, y = event.clientY - drawing.top;
    function away(spot) { return Math.hypot(spot.x - x, spot.y - y); }
    var near = spots.slice().sort(function (a, b) { return away(a) - away(b); })[0];
    return near && away(near) <= reach ? near : null;
  }

  if (ridge) {
    ridge.addEventListener('pointermove', function (event) {
      if (event.pointerType === 'touch') return;
      var spot = spotNear(event, REACH);
      if (!spot) {
        var from = lineAt(0).x, to = lineAt(1).x;
        var x = event.clientX - ridge.getBoundingClientRect().left;
        var along = Math.max(0, Math.min(1, (x - from) / (to - from)));
        spot = lineAt(along);
        spot.point = pointAt(along * profile[profile.length - 1][0]);
      }
      tell(spot);
    });
    ridge.addEventListener('pointerleave', function (event) {
      if (event.pointerType !== 'touch') tell(null);
    });
    // A finger can only ask about the aid stations. Choosing one goes there
    ridge.addEventListener('pointerup', function (event) {
      var touch = event.pointerType === 'touch';
      var spot = spotNear(event, touch ? TAP_REACH : REACH);
      if (touch) tell(spot);
      if (spot && !event.button) showOnMap(spot.station.row);
    });
    document.addEventListener('pointerdown', function (event) {
      if (event.pointerType === 'touch' && !ridge.contains(event.target)) tell(null);
    });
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
      var point = pointAt(at);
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
      showHere(point);
    }
    function leave() {
      cross.setAttribute('visibility', 'hidden');
      tip.hidden = true;
      showHere(null);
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
    drawHill();
    if (map) map.on('resize', drawHill);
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
