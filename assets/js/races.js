/* Our Races: the elevation along the top of each race's box, and the tables of
 * race results and the schedule.
 */
(function () {
  /* ── The elevations ── */

  var HEIGHT = 92, STEP = 2, DEEP = 2000;  // In pixels
  var boxes = Array.from(document.querySelectorAll('.races a'));

  var plans = boxes.map(function (box) {
    var courses = box.dataset.courses.split(' ').map(function (race) {
      var course = COURSES[race.split('|')[0]];
      var day = race.split('|')[1];
      return {at: day && dayOf(day, {month: 'short', day: 'numeric'}),
              name: course && course.name, km: course && course.km || 1, feet: feetOf(course)};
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
    var end = 16, room = width - 2 * end;  // Level ground at each end
    var joined = joinCourses(plan.courses, plan.stops, Math.max(10, width / 55) / room);
    var tops = [];
    for (var x = 0; x <= width + STEP; x += STEP) {
      var feet = joined.feetAt(Math.max(0, (x - end) / room));
      tops.push(HEIGHT - 12 - (feet - low) / (high - low) * (HEIGHT - 24));
    }
    tops = smooth(tops);
    var line = tops.map(function (top, i) { return i * STEP + ',' + top.toFixed(1); }).join(' ');

    if (plan.drawing) plan.drawing.remove();
    var drawing = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    drawing.setAttribute('viewBox', '0 0 ' + width + ' ' + HEIGHT);
    drawing.setAttribute('aria-hidden', 'true');
    // The ground goes on behind the words. The box cuts off the rest
    addSvg(drawing, 'path', {class: 'ground', d: 'M0,' + DEEP + ' ' + line + ' ' + width + ',' + DEEP + 'z'});
    var edge = addSvg(drawing, 'polyline', {points: line});
    joined.dots.forEach(function (dot) {
      dot.x = end + dot.along * room;
      dot.y = tops[Math.round(dot.x / STEP)];
      dot.circle = addSvg(drawing, 'circle', {
        cx: dot.x.toFixed(1), cy: dot.y.toFixed(1), r: width < 500 ? 4 : 5
      });
    });
    if (joined.dots[0].course) {
      drawParts(drawing, edge, joined.dots, tops.map(function (top, i) { return [i * STEP, top]; }), DEEP);
    }
    plan.drawing = drawing;
    plan.dots = joined.dots;
    plan.box.prepend(drawing);
    plan.box.classList.add('drawn');
  }

  var tips = dotTips(document.querySelector('.races'));
  var tell = tips.tell, dotAt = tips.dotAt;

  plans.forEach(function (plan) {
    var touched = false;
    plan.box.addEventListener('pointerdown', function (event) {
      touched = event.pointerType === 'touch';
    });
    plan.box.addEventListener('pointermove', function (event) {
      if (event.pointerType !== 'touch') tell(plan, tips.spotAt(plan, event));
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

  function fill(id, races) {
    if (!races.length) return;
    var box = document.getElementById(id);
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
      if (race.cancelled) {
        var off = document.createElement('span');
        off.className = 'off';
        off.textContent = cancelledText(race.reason);
        name.append(off);
      }
      row.append(name);
      row.insertCell().textContent = race.date.length < 8 ? 'July' : dayOf(race.date);
      row.insertCell().textContent = race.distance;
    });
    box.hidden = false;
  }

  /* A year's races that have results, the earliest first. */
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
        return a.date < b.date ? -1 : 1;
      });
    });
  }

  /* The two tables read as one year's schedule: the races so far, and then the
     ones to come. A cancelled race stays in its place. Once next year's schedule
     is out, this year's results go. */
  var ahead = CALENDAR.filter(function (day) {
    return day.date >= TODAY && isOn(day);
  }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  var year = (ahead.length ? ahead[0].date : TODAY).slice(0, 4);
  raced(year).then(function (races) {
    // In a new year with nothing scheduled or run yet, last year's show
    return races.length || ahead.length ? races : raced(String(year - 1));
  }).catch(function (error) {
    console.error('No race results', error);
    return [];
  }).then(function (races) {
    var off = CALENDAR.filter(function (day) { return day.cancelled && day.date.slice(0, 4) === year; });
    function inOrder(days) {
      return days.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    }
    if (races.length && races[0].date.slice(0, 4) === year) {
      races = inOrder(races.concat(off.filter(function (day) { return day.date < TODAY; })));
    }
    document.getElementById('race-year').textContent = races.length ? races[0].date.slice(0, 4) : year;
    fill('results', races);
    ahead = inOrder(ahead.concat(off.filter(function (day) { return day.date >= TODAY; })));
    fill('schedule', ahead.filter(function (day) {
      // Results can be up the same day, and then the race is in only that table
      return day.date.slice(0, 4) === year && !races.some(function (race) {
        return race.race === day.race && race.date === day.date;
      });
    }));
  });
})();
