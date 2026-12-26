/* The home page: a season's races on the map, and the latest results. */
(function () {
  var hero = document.querySelector('.hero');
  var buttons = Array.from(hero.querySelectorAll('[data-season]'));
  var next = window.NEXT_RACE;
  var today = window.TODAY;
  var map = null, names = null, routes = [];

  function cardsOf(season) {
    return Array.from(hero.querySelectorAll('[data-in="' + season + '"] .card'));
  }

  /* ── The season ── */

  function show(season) {
    buttons.forEach(function (button) {
      var on = button.dataset.season === season;
      button.classList.toggle('on', on);
      button.setAttribute('aria-pressed', on);
    });
    hero.querySelectorAll('[data-in]').forEach(function (part) {
      part.hidden = part.dataset.in !== season;
    });
    if (map) drawSeason(season);
  }

  function drawSeason(season) {
    routes.forEach(function (route) { route.remove(); });
    names.clear();
    var cards = cardsOf(season).filter(function (card) { return card.dataset.id; });
    routes = cards.map(function (card, i) {
      var lines = (ROUTES[card.dataset.id] || '').split(' / ').map(function (line) {
        return line.split(' ').filter(Boolean).map(function (pair) {
          return pair.split(',').map(Number);
        });
      }).filter(function (line) { return line.length; });
      var start = lines.length ? lines[0][0]
        : (card.dataset.gps || '').split(',').map(Number);
      if (start.length !== 2) return null;
      // Curnow runs along half of Voyageur, so it's a wider line underneath
      var width = card.dataset.id === 'curnow' ? 10 : 4;
      var route = drawRoute(map, lines, card.dataset.color, width);
      route.lines = lines.length ? lines : [[start]];
      function open() { window.location.href = card.href; }
      route.line.on('click', open);
      card.onmouseenter = function () { route.line.setStyle({weight: width + 3}); };
      card.onmouseleave = function () { route.line.setStyle({weight: width}); };
      names.add({
        at: start, name: card.querySelector('b').textContent, open: open,
        color: card.dataset.color, big: card.classList.contains('next')
      });
      names.lines = names.lines.concat(route.lines);
      route.under.bringToBack();  // So that it can't hide another route
      return route;
    }).filter(Boolean);
    map.showLines(names.lines);
    names.place();
  }

  hero.querySelectorAll('.card').forEach(function (card) {
    if (card.dataset.date < today) card.classList.add('past');
  });
  if (next) {
    var card = cardsOf(next.season).find(function (one) {
      return one.dataset.date === next.date;
    });
    if (card) {
      var label = document.createElement('i');
      label.textContent = next.date === today ? 'Today: ' : 'Next: ';
      card.classList.add('next');
      card.querySelector('.when').prepend(label);
      if (next.clock) {
        var time = document.createElement('span');
        time.className = 'time';
        time.textContent = ', ' + next.clock;
        card.querySelector('.when').append(time);
      }
    }
  }
  buttons.forEach(function (button) {
    button.addEventListener('click', function () { show(button.dataset.season); });
  });
  buttons[0].parentNode.hidden = false;
  var season = next ? next.season : 'fall';
  show(season);  // So that the map knows how tall the cards are
  if (window.L) {
    map = routeMap(document.getElementById('home-map'));
    map.setView([46.75, -92.2], 11);
    names = mapNames(map);
    drawSeason(season);
    var width = map.getSize().x;
    map.on('resize', function () {
      if (map.getSize().x === width) return;  // A phone's address bar
      width = map.getSize().x;
      map.showLines(names.lines);
    });
  }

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

  newest().then(finishesOf).then(function (race) {
    var box = document.getElementById('latest');
    var table = box.querySelector('table');
    [['W', 'Women'], ['M', 'Men'], ['X', 'Nonbinary']].forEach(function (gender) {
      var best = race.rows.filter(function (row) {
        return row.gender === gender[0];
      }).slice(0, 3);
      if (!best.length) return;
      var body = table.createTBody();
      var head = document.createElement('th');
      head.colSpan = 3;
      head.scope = 'rowgroup';
      head.textContent = gender[1];
      body.insertRow().append(head);
      best.forEach(function (row, i) {
        var line = body.insertRow();
        [i + 1, row.name.trim(), row.time].forEach(function (text) {
          line.insertCell().textContent = text;
        });
      });
    });
    var which = box.querySelector('.which');
    var link = document.createElement('a');
    link.href = race.page;
    link.textContent = race.title;
    which.append(link);
    which.hidden = table.hidden = false;
  }).catch(function (error) {  // The link to every result still shows
    console.error('No latest results', error);
  });
})();
