/* The home page: a season's races on the map, and the latest results. */
(function () {
  var hero = document.querySelector('.hero');
  var buttons = Array.from(hero.querySelectorAll('[data-season]'));
  var next = window.NEXT_RACE;
  var today = window.TODAY;
  var mapBox = document.getElementById('home-map');
  var map = null, names = null, ridge = null, routes = [];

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
  document.fonts.ready.then(function () {
    fitButtons();
    if (!map) return;  // The title's height can change, and a phone's sets the map's
    map.invalidateSize({animate: false});
    map.showLines(names.lines, {many: routes.length > 1});
  });
  window.addEventListener('resize', fitButtons);

  /* The two buttons over the headline. Until there's a next race, or
     the results are read, they go to all of them. */
  function fillShortcut(id, page, name, day) {
    var link = document.querySelector('#' + id + ' a');
    link.href = page;
    link.querySelector('strong').textContent = name;
    link.querySelector('small').append(': ' + day);
  }
  /* A series race's button has a right part, for its series. */
  function addSeries(id, page, text) {
    var link = make('a', text, 'series');
    link.href = page;
    document.getElementById(id).append(link);
  }
  if (next) {
    fillShortcut('to-next', next.page, next.name, next.date === today ? 'Today' : dayOf(next.date));
    if (next.series) addSeries('to-next', SEASONS[next.season].page, SEASONS[next.season].name);
  }

  /* ── The season ── */

  function show(season) {
    buttons.forEach(function (button) {
      var on = button.dataset.season === season;
      button.classList.toggle('on', on);
      button.setAttribute('aria-pressed', on);
    });
    // The way to its page: a link under the buttons, or a phone's panel
    ['.season-link', '.season-panel'].forEach(function (one) {
      var link = hero.querySelector(one);
      link.href = SEASONS[season].page;
      link.firstElementChild.textContent = SEASONS[season].name;
      link.hidden = false;
    });
    // The Spring and Fall Series have no registration ahead of time
    hero.querySelector('.season-panel span').textContent =
      JULY[season] ? 'Info, registration, and results' : 'Schedule, info, and results';
    if (map) drawSeason(season);
  }

  function make(tag, text, name) {
    var item = document.createElement(tag);
    if (text) item.textContent = text;
    if (name) item.className = name;
    return item;
  }

  function drawSeason(season) {
    SEASONS[season].races.forEach(function (race) { race.lines = routeLines(ROUTES[race.id]); });
    ridge.show(SEASONS[season]);  // First, so that the map knows how tall it is
    routes.forEach(function (route) { route.remove(); });
    names.clear();
    var color = SEASONS[season].color;
    routes = SEASONS[season].races.map(function (race) {
      var lines = race.lines;
      var start = lines.length ? lines[0][0] : (race.gps || '').split(',').map(Number);
      if (start.length !== 2) return null;
      var route = drawRoute(map, lines, color, 4);
      function open() { window.location.href = race.page; }
      route.line.on('click', open);
      names.add({at: start, name: race.name, open: open, color: color,
                 first: isNext(race)});
      names.lines = names.lines.concat(lines.length ? lines : [[start]]);
      route.under.bringToBack();  // So that it can't hide another route
      return route;
    }).filter(Boolean);
    map.showLines(names.lines, {many: routes.length > 1});
    names.place();
  }

  buttons.forEach(function (button) {
    button.addEventListener('click', function () { show(button.dataset.season); });
  });
  buttons[0].parentNode.hidden = false;
  if (window.L) {
    map = routeMap(mapBox);
    map.setView([46.75, -92.2], 11);
    names = mapNames(map);
    ridge = mapRidge(hero, map, names);
    var width = map.getSize().x;
    map.on('resize', function () {
      if (map.getSize().x === width) return;  // A phone's address bar
      width = map.getSize().x;
      ridge.draw();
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
            name: SEASONS[one.race].name, day: 'July ' + one.year,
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
          name: rows[0].course,
          day: dayOf(day.slice(0, 10), {
            month: 'short', day: 'numeric', year: 'numeric'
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
      over: !left,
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
        line.cells[1].className = 'who';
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
      line.append(title, ' ');
      first.forEach(function (row, i) {
        var who = document.createElement('span');
        who.className = 'who';
        who.textContent = row.name.trim();
        line.append(i ? ' and ' : '', who);
      });
      line.append(' ', points);
      box.querySelector('.leaders').append(line);
    });
  }

  var boxes = document.querySelectorAll('#latest > div');

  /* Each title, name, and time or points goes on one line. If any in a box
     don't fit, a computer stacks all of the box's lines rather than having them
     side by side, and a phone puts all of its names under their titles. */
  function fitLatest() {
    boxes.forEach(function (box) {
      box.classList.remove('stacked');
      var list = box.querySelector('.leaders');
      var cut = Array.from(box.querySelectorAll('.who')).some(function (who) {
        var name = document.createRange();
        name.selectNodeContents(who);
        return name.getBoundingClientRect().width > who.getBoundingClientRect().width + 0.1;
      });
      box.classList.toggle('stacked', cut || !!list && list.scrollWidth > list.clientWidth);
    });
  }
  window.addEventListener('resize', fitLatest);
  document.fonts.ready.then(fitLatest);

  newest().then(finishesOf).then(function (race) {
    fillShortcut('to-latest', race.page, race.name, race.day);
    if (race.standings) addSeries('to-latest', race.standings.page, 'Overall standings');
    fillResults(boxes[0], race);
    if (race.standings && race.standings.rows.length) fillStandings(boxes[1], race.standings);
    fitLatest();
  }).catch(function (error) {  // The link to every result still shows
    console.error('No latest results', error);
  });
})();
