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
    if (!map) return;  // On a phone, the title's height sets the map's
    map.invalidateSize({animate: false});
    map.showLines(names.lines, {many: routes.length > 1});
  });
  window.addEventListener('resize', fitButtons);

  /* A phone's two buttons over the headline. Until there's a next race, or
     the results are read, they go to all of them. */
  function fillShortcut(id, page, name, about) {
    var link = document.querySelector('#' + id + ' a');
    link.href = page;
    link.querySelector('strong').textContent = name;
    link.querySelector('span').textContent = about;
  }
  /* A series race's button has a right part, for its series. */
  function addSeries(id, page, text) {
    var link = make('a', text, 'series');
    link.href = page;
    document.getElementById(id).append(link);
  }
  if (next) {
    fillShortcut('to-next', next.page, next.name,
                 [next.distance, dayOf(next.date)].filter(Boolean).join(', '));
    if (next.date === today) document.querySelector('#to-next small').textContent = 'Today';
    if (next.series) addSeries('to-next', SEASONS[next.season].page, SEASONS[next.season].name);
  }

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
    // A July race that's cancelled still shows, until its day is past
    var off = !day && CALENDAR.find(function (one) {
      return one.season === season && !one.series && one.date >= today && one.cancelled;
    });
    var top = make('p');
    top.append(off ? make('b', cancelledText(off.reason), 'off') : make('b', !day || day !== next ? 'Coming up'
      : day.date === today ? 'Today' : 'Next race'));
    if (!off && (!day || day.series)) {
      var about = make('a', SEASONS[season].name);
      about.href = SEASONS[season].page;
      top.append(about);
    }
    box.replaceChildren(top);
    day = day || off;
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
        return day.season === season && (isOn(day) || day.cancelled);
      }).map(function (day) {
        var row = make('a', '', 'card' + (day === next ? ' next' : day.date < today ? ' past' : ''));
        row.href = day.page;
        var when = make('span', '', 'when');
        if (day === next) when.append(make('i', day.date === today ? 'Today: ' : 'Next: '));
        when.append(dayOf(day.date) + (day === next && day.clock ? ', ' + day.clock : ''));
        var name = make('b', day.name);
        if (day.cancelled) name.append(make('small', cancelledText(day.reason), 'off'));
        row.append(when, name, make('span', day.distance, 'dist'));
        return row;
      }));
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
            name: SEASONS[one.race].name, about: 'July ' + one.year,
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
          about: SEASONS[one.race.replace('-series', '')].name + ', ' + dayOf(day.slice(0, 10), {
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

  newest().then(finishesOf).then(function (race) {
    var boxes = document.querySelectorAll('#latest > div');
    fillShortcut('to-latest', race.page, race.name, race.about);
    if (race.standings) addSeries('to-latest', race.standings.page, 'Overall standings');
    fillResults(boxes[0], race);
    if (race.standings && race.standings.rows.length) fillStandings(boxes[1], race.standings);
  }).catch(function (error) {  // The link to every result still shows
    console.error('No latest results', error);
  });
})();
