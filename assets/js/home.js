/* The home page: a season's races on the map, and the latest results. */
(function () {
  var hero = document.querySelector('.hero');
  var buttons = Array.from(hero.querySelectorAll('[data-season]'));
  var next = window.NEXT_RACE;
  var today = window.TODAY;
  var mapBox = document.getElementById('home-map');
  var map = null, names = null, routes = [];

  /* The buttons are as wide as the headline over them. */
  function fitButtons() {
    hero.style.removeProperty('--headline');  // It'd limit the headline, too
    var words = document.createRange();
    words.selectNodeContents(hero.querySelector('h1'));
    var edges = Array.from(words.getClientRects());
    var width = Math.max.apply(null, edges.map(function (line) { return line.right; }))
      - Math.min.apply(null, edges.map(function (line) { return line.left; }));
    hero.style.setProperty('--headline', Math.ceil(width) + 'px');
  }
  fitButtons();
  document.fonts.ready.then(fitButtons);
  window.addEventListener('resize', fitButtons);

  /* ── The season ── */

  function show(season) {
    buttons.forEach(function (button) {
      var on = button.dataset.season === season;
      button.classList.toggle('on', on);
      button.setAttribute('aria-pressed', on);
    });
    fillNext(season);
    fillList(season);
    if (map) drawSeason(season);
  }

  function make(tag, text, name) {
    var item = document.createElement(tag);
    if (text) item.textContent = text;
    if (name) item.className = name;
    return item;
  }

  /* The box under the buttons: the next race of the ones they show. */
  function fillNext(season) {
    var box = hero.querySelector('.next-race');
    var day = CALENDAR.find(function (one) {
      return one.season === season && one.date >= today && isOn(one);
    });
    var top = make('p');
    top.append(make('b', !day || day !== next ? 'Coming up'
      : day.date === today ? 'Today' : 'Next race'));
    if (!day || day.series) {
      var about = make('a', SEASONS[season].name);
      about.href = SEASONS[season].page;
      top.append(about);
    }
    box.replaceChildren(top);
    if (day) {
      var race = make('a', '', 'which');
      race.href = day.page;
      race.append(make('strong', day.name), make('span', dayOf(day.date)
        + (day.distance ? ', ' + day.distance : '')));
      box.append(race);
    } else {
      var later = make('div', '', 'which');
      later.append(make('strong', nextYear(season)), make('span', 'Schedule to come'));
      box.append(later);
    }
    box.hidden = false;
  }

  /* "Spring 2028" or "July 2028", the year after a category's last race. */
  function nextYear(season) {
    var last = CALENDAR.filter(function (one) { return one.season === season && one.date; }).pop();
    var year = last ? Number(last.date.slice(0, 4)) + 1 : today.slice(0, 4);
    return (last && last.series ? SEASONS[season].name.split(' ')[0] : 'July') + ' ' + year;
  }

  /* On a phone, the same races as a list. */
  function fillList(season) {
    hero.querySelector('.race-list').replaceChildren.apply(
      hero.querySelector('.race-list'), CALENDAR.filter(function (day) {
        return day.season === season && isOn(day);
      }).map(function (day) {
        var row = make('a', '', 'card' + (day === next ? ' next' : day.date < today ? ' past' : ''));
        row.href = day.page;
        var when = make('span', '', 'when');
        if (day === next) when.append(make('i', day.date === today ? 'Today: ' : 'Next: '));
        when.append(dayOf(day.date) + (day === next && day.clock ? ', ' + day.clock : ''));
        row.append(when, make('b', day.name), make('span', day.distance, 'dist'));
        return row;
      }));
  }

  function isNext(race, season) {
    return Boolean(next) && next.season === season && next.date === race.date;
  }

  function drawSeason(season) {
    shown = season;
    drawHills();  // First, so that the map knows how tall they are
    routes.forEach(function (route) { route.remove(); });
    names.clear();
    var color = SEASONS[season].color;
    routes = SEASONS[season].races.map(function (race) {
      var lines = routeLines(ROUTES[race.id]);
      var start = lines.length ? lines[0][0] : (race.gps || '').split(',').map(Number);
      if (start.length !== 2) return null;
      var route = drawRoute(map, lines, color, 4);
      function open() { window.location.href = race.page; }
      route.line.on('click', open);
      names.add({at: start, name: race.name, open: open, color: color,
                 first: isNext(race, season)});
      names.lines = names.lines.concat(lines.length ? lines : [[start]]);
      route.under.bringToBack();  // So that it can't hide another route
      return route;
    }).filter(Boolean);
    map.showLines(names.lines, {many: routes.length > 1});
    names.place();
  }

  /* ── The elevation, along the bottom of the map ── */

  var ridge = hero.querySelector('.ridge');
  var plan = {drawing: ridge, dots: [], inset: 8};
  var tips = dotTips(hero);
  var shown = null, here = null;

  /* With no dot chosen, a phone shows the next race's. */
  function rest() {
    choose(window.matchMedia('(max-width: 860px)').matches && plan.next || null);
    showHere(null);
  }

  /* Says what a dot is. A race's part of the elevation is darker with it. */
  function choose(dot) {
    tips.tell(plan, dot);
    plan.dots.forEach(function (one) {
      if (one.part) one.part.classList.toggle('on', one === dot);
    });
  }

  /* What's at a spot on the elevation, or above or below it: the race, or the
     aid station that's near, and how far along its route the spot is. */
  function spotAt(event) {
    var x = event.clientX - ridge.getBoundingClientRect().left;
    var along = Math.max(0, Math.min(1, (x - plan.from) / (plan.to - plan.from)));
    var races = SEASONS[shown].races;
    if (!plan.dots.length || !plan.dots[0].course) {
      return {dot: tips.dotAt(plan, event), race: races[0], part: along};
    }
    var dot = plan.dots.filter(function (one, i) { return !i || one.x - 6 <= x; }).pop();
    return {dot: dot, race: dot.course.race,
            part: Math.max(0, Math.min(1, (along - dot.along) / (dot.to - dot.along)))};
  }

  /* Marks a spot on a race's route, given as a share of its length. */
  function showHere(spot) {
    if (here) here.remove();
    var line = spot && routeLines(ROUTES[spot.race.id])[0];
    if (!line || !map) return;
    var far = [0];
    for (var i = 1; i < line.length; i++) far.push(far[i - 1] + map.distance(line[i - 1], line[i]));
    var at = spot.part * far[far.length - 1];
    var n = Math.max(1, far.findIndex(function (meters) { return meters >= at; }));
    var part = (at - far[n - 1]) / ((far[n] - far[n - 1]) || 1);
    here = L.circleMarker([0, 1].map(function (side) {
      return line[n - 1][side] + (line[n][side] - line[n - 1][side]) * part;
    }), {radius: 8, color: '#fff', weight: 3, fillColor: SEASONS[shown].color,
         fillOpacity: 1, interactive: false, pane: 'markerPane', renderer: names.dots}).addTo(map);
  }

  // Every race has the same scale, so that they can be compared
  var every = [].concat.apply([], Object.keys(HILLS).map(function (id) {
    return feetOf(HILLS[id]) || [];
  }));
  var low = Math.min.apply(null, every), high = Math.max.apply(null, every);

  function drawHills() {
    choose(null);
    showHere(null);
    plan.dots = [];
    plan.next = null;
    ridge.replaceChildren();
    hero.style.setProperty('--color', SEASONS[shown].color);
    var courses = SEASONS[shown].races.map(function (race) {
      var day = dayOf(race.date, {month: 'short', day: 'numeric'}), soon = isNext(race, shown);
      return {before: !soon ? '' : race.date === today ? 'Today: ' : 'Next: ', name: race.name, at: day, km: race.km || 1, race: race, next: soon, feet: feetOf(HILLS[race.id])};
    }).filter(function (one) { return one.feet; });
    if (!courses.length) return;
    var width = ridge.parentNode.clientWidth;
    var joined = joinCourses(courses, SEASONS[shown].stops, Math.max(10 / width, 1 / 55));
    var count = Math.round(width / 3), heights = [];
    for (var i = 0; i <= count; i++) {
      heights.push(0.08 + 0.82 * (joined.feetAt(i / count) - low) / (high - low));
    }
    var climb = smooth(heights).map(function (height, i) { return [i / count, height]; });
    var placeAt = drawRidge(mapBox, ridge, climb, width > 860 ? 40 : 20);
    plan.from = placeAt(0).x;
    plan.to = placeAt(1).x;
    plan.dots = joined.dots;
    plan.dots.forEach(function (dot) { Object.assign(dot, placeAt(dot.along)); });
    addParts();
    plan.dots.forEach(function (dot) {
      dot.circle = addSvg(ridge, 'circle', {cx: dot.x, cy: dot.y, r: 5});
    });
    // An aid station's dot can't be a race's, so its start stands in for that
    var soon = courses.findIndex(function (one) { return one.next; });
    if (soon >= 0) {
      var one = courses[soon];
      plan.next = plan.dots[soon].course ? plan.dots[soon]
        : Object.assign({}, plan.dots[0], {before: one.before, name: one.name, at: one.at});
    }
    rest();
  }

  /* Each race's part of the ground, from its dot to the next one. */
  function addParts() {
    if (!plan.dots[0].course) return;
    var edge = ridge.querySelector('.edge'), bottom = ridge.viewBox.baseVal.height + 1;
    var line = edge.getAttribute('points').split(' ').map(function (point) {
      return point.split(',').map(Number);
    });
    plan.dots.forEach(function (dot, i) {
      var after = plan.dots[i + 1];
      var from = i ? dot.x : -20, to = after ? after.x : line[line.length - 1][0];
      var top = line.filter(function (point) { return point[0] >= from && point[0] <= to; });
      if (i) top.unshift([dot.x, dot.y]);
      if (after) top.push([after.x, after.y]);
      dot.part = addSvg(ridge, 'path', {
        'class': 'part', d: 'M' + from + ',' + bottom + ' ' + top.join(' ') + ' ' + to + ',' + bottom + 'z'
      });
      ridge.insertBefore(dot.part, edge);
    });
  }

  document.fonts.ready.then(function () {  // The tooltip's width can change
    choose(null);
    rest();
  });

  /* Pointing at the elevation, or just above it, shows the race, or the aid station, and the spot
     on the map. A click opens the race, and a tap does the same as pointing. */
  function point(event) {
    var spot = spotAt(event);
    if (spot.dot) choose(spot.dot); else rest();
    showHere(spot);
  }
  ridge.addEventListener('pointermove', function (event) {
    if (event.pointerType !== 'touch') point(event);
  });
  ridge.addEventListener('pointerleave', function (event) {
    if (event.pointerType !== 'touch') rest();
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
  document.addEventListener('pointerdown', function (event) {
    if (!ridge.contains(event.target)) rest();
  });

  buttons.forEach(function (button) {
    button.addEventListener('click', function () { show(button.dataset.season); });
  });
  buttons[0].parentNode.hidden = false;
  if (window.L) {
    map = routeMap(mapBox);
    map.setView([46.75, -92.2], 11);
    names = mapNames(map);
    var width = map.getSize().x;
    map.on('resize', function () {
      if (map.getSize().x === width) return;  // A phone's address bar
      width = map.getSize().x;
      drawHills();
      map.showLines(names.lines, {many: routes.length > 1});
    });
  }
  show(next ? next.season : 'fall');

  /* ── The latest results ── */

  function read(path) {
    return fetch(path + '?v=' + BUILT).then(function (reply) {
      if (!reply.ok) throw new Error(path + ': ' + reply.status);
      return reply.json();
    });
  }

  function clock(ms) {
    var all = Math.floor(ms / 1000);
    function two(n) { return String(n).padStart(2, '0'); }
    var hours = Math.floor(all / 3600), minutes = Math.floor(all / 60) % 60;
    return (hours ? hours + ':' + two(minutes) : minutes) + ':' + two(all % 60);
  }

  /* Later in a year comes later in this list. */
  function newest() {
    return Promise.all([
      read('/results/spring-series/years.json'),
      read('/results/fall-series/years.json')
    ]).then(function (years) {
      var last = [
        {race: 'spring-series', years: years[0]}, {race: 'curnow', years: JULY.curnow},
        {race: 'voyageur', years: JULY.voyageur}, {race: 'fall-series', years: years[1]}
      ].map(function (one) {
        return {race: one.race, year: Math.max.apply(null, one.years.concat(0))};
      });
      var year = Math.max.apply(null, last.map(function (one) { return one.year; }));
      return last.filter(function (one) { return one.year === year; }).pop();
    });
  }

  function finishesOf(one) {
    var series = /-series$/.test(one.race);
    return read('/results/' + one.race + (series ? '/' + one.year : '') + '.json')
      .then(function (all) {
        var page = '/results/' + one.race + '?year=' + one.year;
        if (!series) {
          return {
            title: (one.race === 'curnow' ? 'Curnow ' : 'Voyageur ') + one.year,
            page: page,
            rows: all[one.year].slice().sort(function (a, b) {
              return a.place - b.place;
            }).map(function (row) {
              return {name: (row.first || '') + ' ' + (row.last || ''),
                      gender: row.gender, time: row.time};
            })
          };
        }
        var rows = all.results.filter(function (row) {
          return row.time && !row.volunteer;
        });
        var day = rows.map(function (row) { return row.date; }).sort().pop();
        rows = rows.filter(function (row) { return row.date === day; })
          .sort(function (a, b) { return a.time - b.time; });
        return {
          standings: standingsOf(one, all),
          title: rows[0].course + ', ' + dayOf(day.slice(0, 10), {
            month: 'long', day: 'numeric', year: 'numeric'
          }),
          page: page + '&course=' + encodeURIComponent(rows[0].course),
          rows: rows.map(function (row) {
            return {name: row.name, gender: row.gender, time: clock(row.time)};
          })
        };
      });
  }

  /* A series' standings, which are final once its last race is in. */
  function standingsOf(one, all) {
    var season = one.race === 'spring-series' ? 'Spring Series ' : 'Fall Series ';
    var left = all.schedule.some(function (day) {
      return !day.published && !day.cancelled && !/rain date/i.test(day.course);
    });
    return {
      over: !left, heading: left ? 'Latest standings' : 'Final standings',
      title: season + one.year, page: '/standings/' + one.race + '?year=' + one.year,
      rows: all.standings.map(function (row) {
        return {name: row.Name, gender: row.Gender, place: row.Place,
                points: row['Total Points'].toLocaleString('en-US')};
      })
    };
  }

  var GENDERS = [['W', 'Women', 'Women’s'], ['M', 'Men', 'Men’s'],
                 ['X', 'Nonbinary', 'Nonbinary']];

  function head(box, race) {
    if (race.heading) box.querySelector('h2').textContent = race.heading;
    var link = document.createElement('a');
    link.href = race.page;
    link.textContent = race.title;
    box.querySelector('.titled p').append(link);
    box.hidden = false;
  }

  /* The first three women, men, and nonbinary runners, side by side. A phone
     has room for only the first of each. */
  function fillResults(box, race) {
    head(box, race);
    GENDERS.forEach(function (gender) {
      var best = race.rows.filter(function (row) {
        return row.gender === gender[0];
      }).slice(0, 3);
      var table = document.createElement('table');
      table.className = 'podium';
      table.createCaption().textContent = gender[1];
      var body = table.createTBody();
      best.forEach(function (row, i) {
        var line = body.insertRow();
        [i + 1, row.name.trim(), row.time].forEach(function (text) {
          line.insertCell().textContent = text;
        });
      });
      if (!best.length) {
        body.insertRow().insertCell().textContent = 'No runners in this race';
      }
      box.querySelector('.podiums').append(table);
    });
  }

  /* A series' leaders, who are its champions once it's over. */
  function fillStandings(box, race) {
    head(box, race);
    GENDERS.forEach(function (gender) {
      var first = race.rows.filter(function (row) {
        return row.gender === gender[0] && row.place === 1;
      });
      if (!first.length) return;
      var line = document.createElement('li');
      var title = document.createElement('b');
      var points = document.createElement('span');
      title.textContent = gender[2] + (race.over ? ' champion' : ' leader')
        + (first.length > 1 ? 's' : '') + ':';
      points.textContent = first[0].points + ' pts';
      line.append(title, ' ' + first.map(function (row) {
        return row.name.trim();
      }).join(' and ') + ' ', points);
      box.querySelector('.leaders').append(line);
    });
  }

  newest().then(finishesOf).then(function (race) {
    var boxes = document.querySelectorAll('#latest > div');
    fillResults(boxes[0], race);
    if (race.standings && race.standings.rows.length) fillStandings(boxes[1], race.standings);
  }).catch(function (error) {  // The link to every result still shows
    console.error('No latest results', error);
  });
})();
