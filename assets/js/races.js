/* Our Races: the elevation along the top of each race's box, and the tables of
 * race results and the schedule.
 */
(function () {
  var SVG = 'http://www.w3.org/2000/svg';

  /* ── The elevations ── */

  var HEIGHT = 92, STEP = 2;  // In pixels
  var boxes = Array.from(document.querySelectorAll('.races a'));

  /* A course's elevation in feet, evenly spaced from start to finish. */
  function feet(course) {
    if (!course || !course.line || !course.low) return null;
    var tops = course.line.split(' ').slice(1, -1).map(function (point) {
      return Number(point.split(',')[1]);
    });
    var high = Math.min.apply(null, tops), low = Math.max.apply(null, tops);
    return tops.map(function (top) {
      return course.low + (low - top) / ((low - high) || 1) * (course.high - course.low);
    });
  }

  function add(parent, name, set) {
    var item = document.createElementNS(SVG, name);
    Object.keys(set).forEach(function (key) { item.setAttribute(key, set[key]); });
    return parent.appendChild(item);
  }

  var plans = boxes.map(function (box) {
    var courses = box.dataset.courses.split(' ').map(function (race) {
      var course = COURSES[race.split('|')[0]];
      return {day: race.split('|')[1], name: course && course.name, km: course && course.km || 1, feet: feet(course)};
    }).filter(function (course) { return course.feet; });
    var stops = (box.dataset.stops || '').split(';').filter(Boolean).map(function (stop) {
      return {miles: Number(stop.split('|')[0]), name: stop.split('|')[1]};
    });
    return {box: box, courses: courses, stops: stops};
  }).filter(function (plan) { return plan.courses.length; });

  // All four boxes have the same scale, so that they can be compared
  var every = [].concat.apply([], plans.map(function (plan) {
    return [].concat.apply([], plan.courses.map(function (one) { return one.feet; }));
  }));
  var low = Math.min.apply(null, every), high = Math.max.apply(null, every);

  function draw(plan) {
    var width = plan.box.clientWidth;
    if (!width || width === plan.width) return;
    plan.width = width;
    var end = 16, gap = Math.max(10, width / 55);  // Level ground, and between races
    var room = width - 2 * end - gap * (plan.courses.length - 1);
    var km = plan.courses.reduce(function (sum, one) { return sum + one.km; }, 0);
    var at = end, dots = [];
    var parts = plan.courses.map(function (one) {
      var part = {from: at, to: at + room * one.km / km, feet: one.feet};
      if (!plan.stops.length) {
        dots.push({x: part.from, name: one.name,
                   at: dayOf(one.day, {month: 'short', day: 'numeric'})});
      }
      at = part.to + gap;
      return part;
    });
    if (plan.stops.length) {
      var last = plan.stops[plan.stops.length - 1].miles;
      dots = plan.stops.map(function (stop) {
        return {x: end + room * stop.miles / last, name: stop.name, at: stop.miles + ' mi'};
      });
    }

    function heightAt(x) {
      var i = parts.findIndex(function (part) { return x <= part.to; });
      if (i < 0) return parts[parts.length - 1].feet.slice(-1)[0];
      var part = parts[i];
      if (x >= part.from) {
        var place = (x - part.from) / (part.to - part.from) * (part.feet.length - 1);
        var n = Math.min(Math.floor(place), part.feet.length - 2);
        return part.feet[n] + (part.feet[n + 1] - part.feet[n]) * (place - n);
      }
      if (!i) return part.feet[0];
      // An easy slope from one race's finish to the next one's start
      var before = parts[i - 1], ease = (x - before.to) / (part.from - before.to);
      ease = (1 - Math.cos(Math.PI * ease)) / 2;
      var from = before.feet[before.feet.length - 1];
      return from + (part.feet[0] - from) * ease;
    }

    var tops = [];
    for (var x = 0; x <= width + STEP; x += STEP) {
      tops.push(HEIGHT - 12 - (heightAt(x) - low) / (high - low) * (HEIGHT - 24));
    }
    for (var round = 0; round < 3; round++) {  // Rounds off the corners
      tops = tops.map(function (top, i) {
        return ((tops[i - 1] || top) + top * 2 + (tops[i + 1] || top)) / 4;
      });
    }
    var line = tops.map(function (top, i) { return i * STEP + ',' + top.toFixed(1); }).join(' ');

    if (plan.drawing) plan.drawing.remove();
    var drawing = document.createElementNS(SVG, 'svg');
    drawing.setAttribute('viewBox', '0 0 ' + width + ' ' + HEIGHT);
    drawing.setAttribute('aria-hidden', 'true');
    add(drawing, 'path', {class: 'ground', d: 'M0,' + (HEIGHT + 1) + ' ' + line + ' ' + width + ',' + (HEIGHT + 1) + 'z'});
    add(drawing, 'polyline', {points: line});
    dots.forEach(function (dot) {
      dot.y = tops[Math.round(dot.x / STEP)];
      dot.circle = add(drawing, 'circle', {
        cx: dot.x.toFixed(1), cy: dot.y.toFixed(1), r: width < 500 ? 4 : 5
      });
    });
    plan.drawing = drawing;
    plan.dots = dots;
    plan.box.prepend(drawing);
    plan.box.classList.add('drawn');
  }

  /* What a dot is, while the mouse is near it or after a tap on it. */
  var REACH = 20;
  var tip = document.createElement('div'), shown = null;
  tip.className = 'races-tip';
  tip.hidden = true;
  if (plans.length) plans[0].box.parentNode.append(tip);

  function dotAt(plan, event) {
    var frame = plan.box.getBoundingClientRect();
    function away(dot) {
      return Math.hypot(frame.left + dot.x - event.clientX, frame.top + dot.y - event.clientY);
    }
    var near = plan.dots.slice().sort(function (a, b) { return away(a) - away(b); })[0];
    return near && away(near) <= REACH ? near : null;
  }

  function tell(plan, dot) {
    if (dot === shown) return;
    if (shown) shown.circle.classList.remove('on');
    shown = dot;
    tip.hidden = !dot;
    if (!dot) return;
    dot.circle.classList.add('on');
    var name = document.createElement('b');
    name.textContent = dot.name;
    tip.replaceChildren(name, dot.at);
    var left = dot.x - tip.offsetWidth / 2;
    left = Math.max(0, Math.min(left, plan.box.clientWidth - tip.offsetWidth));
    tip.style.left = plan.box.offsetLeft + left + 'px';
    tip.style.top = plan.box.offsetTop + dot.y - tip.offsetHeight - 13 + 'px';
  }

  plans.forEach(function (plan) {
    var touched = false;
    plan.box.addEventListener('pointerdown', function (event) {
      touched = event.pointerType === 'touch';
    });
    plan.box.addEventListener('pointermove', function (event) {
      if (event.pointerType !== 'touch') tell(plan, dotAt(plan, event));
    });
    plan.box.addEventListener('pointerleave', function (event) {
      if (event.pointerType !== 'touch') tell(plan, null);
    });
    plan.box.addEventListener('click', function (event) {
      if (!touched) return;
      var dot = dotAt(plan, event);
      if (dot) event.preventDefault();  // A tap on a dot says what it is
      tell(plan, dot);
    });
  });
  document.addEventListener('pointerdown', function (event) {
    if (!event.target.closest('.races a')) tell(null, null);
  });

  function drawAll() {
    tell(null, null);
    plans.forEach(draw);
  }
  drawAll();
  window.addEventListener('resize', drawAll);

  /* ── Race results and the schedule ── */

  function read(path) {
    return fetch(path + '?v=' + BUILT).then(function (reply) {
      if (!reply.ok) throw new Error(path + ': ' + reply.status);
      return reply.json();
    });
  }

  /* Whether a day on the schedule has a race: a rain date does only once
     another race in its series has been cancelled. */
  function isOn(day) {
    return !day.cancelled && (!day.rain || CALENDAR.some(function (other) {
      return other.race === day.race && other.cancelled;
    }));
  }

  function fill(id, races) {
    if (!races.length) return;
    var box = document.getElementById(id);
    var years = races.map(function (race) { return race.date.slice(0, 4); });
    years = years.filter(function (year, i) { return years.indexOf(year) === i; }).sort();
    box.querySelector('h2').textContent += ', ' + years.join(' and ');
    var body = box.querySelector('tbody');
    races.forEach(function (race) {
      var row = body.insertRow();
      row.className = 'summary';
      var name = document.createElement('th');
      name.scope = 'row';
      var color = document.createElement('i');
      color.style.background = COLORS[race.race];
      var link = document.createElement('a');
      link.className = 'open';
      link.href = race.page;
      link.textContent = race.name;
      name.append(color, link);
      row.append(name);
      row.insertCell().textContent = race.date.length < 8 ? 'July' : dayOf(race.date);
      row.insertCell().textContent = race.distance;
    });
    box.hidden = false;
  }

  /* A year's races that have results, the latest first. */
  function raced(year) {
    return Promise.all(['spring', 'curnow', 'voyageur', 'fall'].map(function (id) {
      if (JULY[id]) {
        if (JULY[id].years.indexOf(Number(year)) < 0) return [];
        var day = CALENDAR.find(function (one) {
          return one.race === id && one.date.slice(0, 4) === year;
        });
        return [{race: id, name: COURSES[id].name, distance: COURSES[id].distance,
                 page: '/results/' + id + '?year=' + year,
                 date: day ? day.date : (JULY[id].dates || {})[year] || year + '-07'}];
      }
      var folder = '/results/' + id + '-series';
      return read(folder + '/years.json').then(function (years) {
        if (years.indexOf(Number(year)) < 0) return [];
        return read(folder + '/' + year + '.json').then(function (file) {
          return file.schedule.filter(function (day) {
            return day.published && !day.cancelled;
          }).map(function (day) {
            var course = Object.values(COURSES).find(function (one) {
              return one.name === day.course;
            }) || {};
            return {race: id, name: day.course, date: day.date.slice(0, 10),
                    page: folder + '?year=' + year + '&course=' + encodeURIComponent(day.course),
                    distance: course.distance || ''};
          });
        });
      });
    })).then(function (all) {
      return [].concat.apply([], all).sort(function (a, b) {
        return a.date < b.date ? 1 : -1;
      });
    });
  }

  fill('schedule', CALENDAR.filter(function (day) {
    return day.date >= TODAY && isOn(day);
  }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }));
  var year = Number(TODAY.slice(0, 4));
  raced(String(year)).then(function (races) {
    // Until a new year's first results, last year's show
    return races.length ? races : raced(String(year - 1));
  }).then(function (races) { fill('results', races); }).catch(function (error) {
    console.error('No race results', error);
  });
})();
