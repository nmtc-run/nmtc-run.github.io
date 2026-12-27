/* Races' elevations as one line with a dot for each race, or for each aid
 * station. The home page, the series pages, and Our Races draw it.
 */

/* A course's elevation in feet, evenly spaced from start to finish. */
function feetOf(course) {
  if (!course || !course.line || !course.low) return null;
  var tops = course.line.split(' ').slice(1, -1).map(function (point) {
    return Number(point.split(',')[1]);
  });
  var high = Math.min.apply(null, tops), low = Math.max.apply(null, tops);
  return tops.map(function (top) {
    return course.low + (low - top) / ((low - high) || 1) * (course.high - course.low);
  });
}

/* Joins courses, each {name, at, km, feet}, end to end. The gap between two of
 * them is a share of the whole line. It returns the feet at any spot on the
 * line, and its dots. A race's dot is at its start, and its `to` is its finish.
 * Spots go from 0, the first start, to 1, the last finish.
 */
function joinCourses(courses, stops, gap) {
  var room = 1 - gap * (courses.length - 1), from = 0;
  var km = courses.reduce(function (sum, one) { return sum + one.km; }, 0);
  var parts = courses.map(function (one) {
    var part = {from: from, to: from + room * one.km / km, feet: one.feet};
    from = part.to + gap;
    return part;
  });
  var last = parts[parts.length - 1];

  function feetAt(along) {
    var i = parts.findIndex(function (part) { return along <= part.to; });
    if (i < 0) return last.feet[last.feet.length - 1];
    var part = parts[i];
    if (along >= part.from) {
      var place = (along - part.from) / (part.to - part.from) * (part.feet.length - 1);
      var n = Math.min(Math.floor(place), part.feet.length - 2);
      return part.feet[n] + (part.feet[n + 1] - part.feet[n]) * (place - n);
    }
    if (!i) return part.feet[0];
    // An easy slope from one race's finish to the next one's start
    var before = parts[i - 1], ease = (along - before.to) / (part.from - before.to);
    ease = (1 - Math.cos(Math.PI * ease)) / 2;
    var finish = before.feet[before.feet.length - 1];
    return finish + (part.feet[0] - finish) * ease;
  }

  var finish = stops.length && stops[stops.length - 1].miles;
  return {
    feetAt: feetAt,
    dots: stops.length ? stops.map(function (stop) {
      return {along: stop.miles / finish, name: stop.name, at: stop.miles + ' mi'};
    }) : courses.map(function (one, i) {
      return {along: parts[i].from, to: parts[i].to, before: one.before, name: one.name, at: one.at,
              course: one};
    })
  };
}

/* Rounds off a line's corners. */
function smooth(heights) {
  for (var round = 0; round < 3; round++) {
    heights = heights.map(function (height, i) {
      return ((i ? heights[i - 1] : height) + height * 2
        + (i < heights.length - 1 ? heights[i + 1] : height)) / 4;
    });
  }
  return heights;
}

function addSvg(parent, name, set) {
  var item = document.createElementNS('http://www.w3.org/2000/svg', name);
  Object.keys(set).forEach(function (key) { item.setAttribute(key, set[key]); });
  return parent.appendChild(item);
}

/* Each race's part of the ground, from its dot to the next one, which gets
 * darker with its tooltip. line is the elevation's points, and the parts go
 * under the line itself, over.
 */
function drawParts(drawing, over, dots, line, bottom) {
  dots.forEach(function (dot, i) {
    var after = dots[i + 1];
    var from = i ? dot.x : line[0][0], to = after ? after.x : line[line.length - 1][0];
    var top = line.filter(function (point) { return point[0] >= from && point[0] <= to; });
    if (i) top.unshift([dot.x, dot.y]);
    if (after) top.push([after.x, after.y]);
    dot.part = addSvg(drawing, 'path', {
      'class': 'part', d: 'M' + from + ',' + bottom + ' ' + top.join(' ') + ' ' + to + ',' + bottom + 'z'
    });
    drawing.insertBefore(dot.part, over);
  });
}

/* What a dot is, while the mouse is near it or after a tap on it. frame holds
 * the tooltip. A plan is {drawing, dots, inset}, and each dot is {x, y, circle,
 * before, name, at}, where only the name is bold, and can be left out. The inset is how near the
 * tooltip can be to the drawing's sides.
 */
var DOT_REACH = 20;  // In pixels
function dotTips(frame) {
  var tip = document.createElement('div'), shown = null;
  tip.className = 'races-tip';
  tip.hidden = true;
  frame.append(tip);

  function dotAt(plan, event) {
    var box = plan.drawing.getBoundingClientRect();
    function away(dot) {
      return Math.hypot(box.left + dot.x - event.clientX, box.top + dot.y - event.clientY);
    }
    var near = plan.dots.slice().sort(function (a, b) { return away(a) - away(b); })[0];
    return near && away(near) <= DOT_REACH ? near : null;
  }

  /* The race above or below the mouse, however far. Aid stations have to be near. */
  function spotAt(plan, event) {
    if (!plan.dots.length || !plan.dots[0].course) return dotAt(plan, event);
    var x = event.clientX - plan.drawing.getBoundingClientRect().left;
    return plan.dots.filter(function (dot, i) { return !i || dot.x - 6 <= x; }).pop();
  }

  function tell(plan, dot) {
    if (dot === shown) return;
    if (shown) shown.circle.classList.remove('on');
    if (shown && shown.part) shown.part.classList.remove('on');
    shown = dot;
    tip.hidden = !dot;
    if (!dot) return;
    dot.circle.classList.add('on');
    if (dot.part) dot.part.classList.add('on');
    var name = document.createElement('b');
    name.textContent = dot.name;
    tip.replaceChildren(dot.before || '', dot.name ? name : '', dot.at);
    var box = plan.drawing.getBoundingClientRect(), around = frame.getBoundingClientRect();
    var inset = plan.inset || 0;
    var left = Math.max(inset, Math.min(dot.x - tip.offsetWidth / 2,
                                        box.width - inset - tip.offsetWidth));
    tip.style.left = box.left - around.left + left + 'px';
    tip.style.top = box.top - around.top + dot.y - tip.offsetHeight - 13 + 'px';
  }

  return {dotAt: dotAt, spotAt: spotAt, tell: tell};
}

/* The elevation along the bottom of a map, for a series, or for a race and its
 * aid stations. A season is {color, races, stops}, from season.html, and each of
 * its races needs its lines, too, for its spots on the map to show.
 */
function mapRidge(hero, map, names) {
  var mapBox = map.getContainer();
  var ridge = hero.querySelector('.ridge');
  var plan = {drawing: ridge, dots: [], inset: 8};
  var tips = dotTips(hero);
  var season = null, here = null;

  /* Until something's pointed at, a series shows the next race, or its first. */
  function rest() {
    choose(plan.first);
    showHere(null);
  }

  /* Says what a dot is, or a spot between two aid stations. */
  function choose(dot) {
    if (plan.between) {
      plan.between.setAttribute('visibility', dot && dot.circle === plan.between ? 'visible' : 'hidden');
    }
    tips.tell(plan, dot);
  }

  /* What's at a spot on the elevation, or above or below it: the race, or the
     aid station that's near, or else the height and the mile, and how far along
     its route the spot is. A finger that's swiping has to be right at an aid
     station, so that the ones close together don't hide what's between them. */
  var SWIPE_REACH = 4;
  function spotAt(event, swiping) {
    var x = event.clientX - ridge.getBoundingClientRect().left;
    var along = Math.max(0, Math.min(1, (x - plan.from) / (plan.to - plan.from)));
    var dot = tips.spotAt(plan, event);
    if (swiping && !plan.dots[0].course) {
      dot = plan.dots.find(function (one) { return Math.abs(one.x - x) <= SWIPE_REACH; });
    }
    if (!dot) {
      dot = plan.placeAt(along);
      plan.between.setAttribute('cx', dot.x);
      plan.between.setAttribute('cy', dot.y);
      dot.circle = plan.between;
      dot.at = Math.round(plan.feetAt(along)).toLocaleString('en-US') + ' ft at '
        + (along * plan.miles).toFixed(1) + ' mi';
    }
    if (!dot.course) return {dot: dot, race: season.races[0], part: along};
    return {dot: dot, race: dot.course.race,
            part: Math.max(0, Math.min(1, (along - dot.along) / (dot.to - dot.along)))};
  }

  /* Marks a spot on a race's route, given as a share of its length. */
  function showHere(spot) {
    if (here) here.remove();
    var line = spot && spot.race.lines && spot.race.lines[0];
    if (!line) return;
    var far = [0];
    for (var i = 1; i < line.length; i++) far.push(far[i - 1] + map.distance(line[i - 1], line[i]));
    var at = spot.part * far[far.length - 1];
    var n = Math.max(1, far.findIndex(function (meters) { return meters >= at; }));
    var part = (at - far[n - 1]) / ((far[n] - far[n - 1]) || 1);
    here = L.circleMarker([0, 1].map(function (side) {
      return line[n - 1][side] + (line[n][side] - line[n - 1][side]) * part;
    }), {radius: 8, color: '#fff', weight: 3, fillColor: season.color,
         fillOpacity: 1, interactive: false, pane: 'markerPane', renderer: names.dots}).addTo(map);
  }

  // Every race has the same scale, so that they can be compared
  var every = [].concat.apply([], Object.keys(HILLS).map(function (id) {
    return feetOf(HILLS[id]) || [];
  }));
  var low = Math.min.apply(null, every), high = Math.max.apply(null, every);

  function draw() {
    choose(null);
    showHere(null);
    plan.dots = [];
    plan.first = plan.between = null;
    ridge.replaceChildren();
    hero.style.setProperty('--color', season.color);
    var courses = season.races.map(function (race) {
      var day = dayOf(race.date, {month: 'short', day: 'numeric'}), soon = isNext(race);
      return {before: soon && race.date === TODAY ? 'Today: ' : '', name: race.name,
              at: day, km: race.km || 1, race: race, next: soon, feet: feetOf(HILLS[race.id])};
    }).filter(function (one) { return one.feet; });
    if (!courses.length) return;
    var width = ridge.parentNode.clientWidth;
    var joined = joinCourses(courses, season.stops, Math.max(10 / width, 1 / 55));
    var count = Math.round(width / 3), heights = [];
    for (var i = 0; i <= count; i++) {
      heights.push(0.08 + 0.82 * (joined.feetAt(i / count) - low) / (high - low));
    }
    var climb = smooth(heights).map(function (height, i) { return [i / count, height]; });
    var placeAt = drawRidge(mapBox, ridge, climb, width > 860 ? 40 : 20);
    plan.from = placeAt(0).x;
    plan.to = placeAt(1).x;
    plan.dots = joined.dots;
    plan.placeAt = placeAt;
    plan.feetAt = joined.feetAt;
    plan.miles = season.stops.length && season.stops[season.stops.length - 1].miles;
    plan.dots.forEach(function (dot) { Object.assign(dot, placeAt(dot.along)); });
    addParts();
    plan.dots.forEach(function (dot) {
      dot.circle = addSvg(ridge, 'circle', {cx: dot.x, cy: dot.y, r: 5});
    });
    if (plan.dots[0].course) {  // Rather than an aid station
      plan.first = plan.dots[Math.max(0, courses.findIndex(function (one) { return one.next; }))];
    }
    plan.between = addSvg(ridge, 'circle', {'class': 'here', r: 5, visibility: 'hidden'});
    rest();
  }

  function addParts() {
    if (!plan.dots[0].course) return;
    var edge = ridge.querySelector('.edge'), bottom = ridge.viewBox.baseVal.height + 1;
    var line = edge.getAttribute('points').split(' ').map(function (point) {
      return point.split(',').map(Number);
    });
    drawParts(ridge, edge, plan.dots, line, bottom);
  }

  // On a phone, the button that shows every course comes and goes, and the
  // elevation ends beside it
  var all = mapBox.querySelector('.map-all'), away = all.hidden;
  map.on('zoomend moveend', function () {
    if (!season || all.hidden === away) return;
    away = all.hidden;
    if (window.matchMedia('(max-width: 860px)').matches) draw();
  });

  map.on('credit', function () { if (season) draw(); });

  document.fonts.ready.then(function () {  // The tooltip's width can change
    if (!season) return;
    choose(null);
    rest();
  });

  /* Pointing at the elevation, or just above it, shows what's there, and the
     spot on the map. A click opens the race. A tap, or swiping along it, does
     the same as pointing. What it shows stays until something else is chosen. */
  function point(event, swiping) {
    if (!plan.dots.length) return;
    var spot = spotAt(event, swiping);
    choose(spot.dot);
    showHere(spot);
  }
  var swipes = swipesOn(ridge);
  ridge.addEventListener('pointermove', function (event) {
    if (event.pointerType !== 'touch') point(event);
    else if (swipes(event)) point(event, true);
  });
  var pressed = null;
  ridge.addEventListener('pointerdown', function (event) { pressed = event; });
  ridge.addEventListener('pointerup', function (event) {
    // Dragging the map can start or end here, and that isn't a click
    var still = pressed && Math.hypot(event.clientX - pressed.clientX, event.clientY - pressed.clientY) < 6;
    pressed = null;
    if (!still) return;
    if (event.pointerType === 'touch') point(event);
    else if (!event.button) window.location.href = spotAt(event).race.page;
  });

  return {
    draw: draw,
    show: function (chosen) {
      season = chosen;
      draw();
    }
  };
}
