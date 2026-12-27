/* A course's page: its next race, map, fastest times, and past races.
 *
 * The times come from the same files as the results pages, so publishing a
 * race's results updates its course's page, too.
 */
(function () {
  var SERIES = {'spring-series': 'Spring', 'fall-series': 'Fall'};
  var GENDERS = [['W', 'Women'], ['M', 'Men'], ['X', 'Nonbinary']];
  var FASTEST = 3;
  var LAST_AFTERNOON_START = 16 * 60;  // Daylight matters to evening races
  var mapBox = document.getElementById('course-map');

  function make(tag, text, name) {
    var item = document.createElement(tag);
    if (text !== undefined) item.textContent = text;
    if (name) item.className = name;
    return item;
  }

  function clock(ms) {
    var all = Math.floor(ms / 1000);
    function two(n) { return String(n).padStart(2, '0'); }
    var hours = Math.floor(all / 3600), minutes = Math.floor(all / 60) % 60;
    return (hours ? hours + ':' + two(minutes) : minutes) + ':' + two(all % 60);
  }

  /* ── The next race ── */

  var next = document.getElementById('next-date');
  if (next.dataset.date && next.dataset.date < TODAY) {
    next.textContent = 'Not scheduled';
  } else if (next.dataset.date && !next.dataset.cancelled && mapBox.dataset.gps) {
    var start = minutesOf(next.dataset.time);
    var place = mapBox.dataset.gps.split(',').map(Number);
    var light = start >= LAST_AFTERNOON_START && daylight(
      next.dataset.date, start, place[0], place[1], COURSE.km
    );
    if (light) {
      document.querySelectorAll('#daylight [data-show]').forEach(function (item) {
        var text = light[item.dataset.show];
        item.querySelector('dd').textContent = text || '';
        item.hidden = !text;
      });
      document.getElementById('daylight').hidden = false;
    }
  }

  /* ── The elevation, along the bottom of the map ── */

  var ridge = document.querySelector('.ridge');
  var climb = ridge && ridge.querySelector('path').getAttribute('d').split(' ')
    .slice(1, -1).map(function (point) {
      point = point.split(',');
      return [point[0] / 1200, 1 - point[1] / 100];
    });

  /* ── The map ── */

  if (window.L && mapBox.dataset.gps) {
    var map = routeMap(mapBox);
    var at = mapBox.dataset.gps.split(',').map(Number);
    var color = mapBox.dataset.color;
    map.setView(at, 14);
    if (ridge) {
      drawRidge(mapBox, ridge, climb);
      map.on('resize credit', function () { drawRidge(mapBox, ridge, climb); });
    }
    map.topo.load(COURSE.id, 12);
    var names = mapNames(map);
    names.add({at: at, name: 'Start', color: color, first: true});
    names.place();
    if (mapBox.dataset.route) {
      fetch(mapBox.dataset.route).then(function (reply) {
        if (!reply.ok) throw new Error(reply.status);
        return reply.text();
      }).then(function (text) {
        var route = readRoute(text);
        drawRoute(map, route.lines, color, 4.5);
        // A route that names its places may start away from the parking lot
        if (route.places.some(function (place) { return place.name === 'Start'; })) {
          names.clear();
        }
        names.lines = route.lines;
        route.places.forEach(function (place) {
          names.add({at: place.at, name: place.name, color: color,
                     first: place.name === 'Start'});
        });
        map.showLines(route.lines.concat([[at]]));
        names.place();
      }).catch(function (error) {  // Its start still shows
        console.error('No route for this course', error);
      });
    }
  }

  /* ── Its results ── */

  function read(path) {
    return fetch(path + '?v=' + COURSE.built).then(function (reply) {
      if (!reply.ok) throw new Error(path + ': ' + reply.status);
      return reply.json();
    });
  }

  /* Every race here: {series, year, date, finishes}. Volunteers are left out,
     since the times they're given for points aren't real ones. */
  function racesOf(series) {
    return read('/results/' + series + '/years.json').then(function (years) {
      return Promise.all(years.map(function (year) {
        return read('/results/' + series + '/' + year + '.json').then(
          function (all) {
            var finishes = all.results.filter(function (row) {
              return row.course === COURSE.name && !row.volunteer && row.time;
            }).sort(function (a, b) { return a.time - b.time; });
            return finishes.length ? {
              series: series, year: year, finishes: finishes,
              date: finishes[0].date.slice(0, 10)
            } : null;
          }
        );
      }));
    });
  }

  function resultsOf(race, gender) {
    return '/results/' + race.series + '?year=' + race.year + '&course='
      + encodeURIComponent(COURSE.name) + (gender ? '&gender=' + gender : '');
  }

  function showFastest(races) {
    var times = [];
    races.forEach(function (race) {
      if (race.year < COURSE.since) return;
      race.finishes.forEach(function (row) {
        times.push({name: row.name, gender: row.gender, time: row.time,
                    race: race});
      });
    });
    times.sort(function (a, b) {
      return a.time - b.time || (a.race.date < b.race.date ? -1 : 1);
    });
    GENDERS.forEach(function (gender) {
      var seen = {};
      var best = times.filter(function (row) {
        if (row.gender !== gender[0] || seen[row.name]) return false;
        return seen[row.name] = true;
      }).slice(0, FASTEST);
      var box = make('section');
      box.append(make('h3', gender[1]));
      if (best.length) {
        var table = make('table', undefined, 'results');
        var head = table.createTHead().insertRow();
        [['', 'n'], ['Name'], ['Time', 'n'], ['Year', 'n']].forEach(
          function (column) {
            var cell = make('th', column[0], column[1]);
            cell.scope = 'col';
            if (!column[0]) cell.setAttribute('aria-label', 'Place');
            head.append(cell);
          }
        );
        var body = table.createTBody();
        best.forEach(function (row, i) {
          var line = body.insertRow();
          // The same time shares a place
          var place = best.findIndex(function (other) {
            return clock(other.time) === clock(row.time);
          }) + 1;
          var year = make('td', undefined, 'n');
          var link = make('a', String(row.race.year));
          link.href = resultsOf(row.race, gender[0]);
          year.append(link);
          line.append(make('td', String(place), 'n'),
                      make('td', row.name, 'name'),
                      make('td', clock(row.time), 'n'), year);
        });
        box.append(table);
      } else {
        box.append(make('p', 'No times yet.', 'muted'));
      }
      document.getElementById('fastest').append(box);
    });
  }

  function showPast(races) {
    var table = document.getElementById('past');
    var head = table.createTHead().insertRow();
    [['Date'], ['Runners', 'n'], ['Fastest', 'n'], ['']].forEach(function (column) {
      var cell = make('th', column[0], column[1]);
      cell.scope = 'col';
      head.append(cell);
    });
    var body = table.createTBody();
    races.forEach(function (race) {
      var line = body.insertRow();
      var day = dayOf(race.date, {month: 'short', day: 'numeric', year: 'numeric'});
      var link = make('a', 'Results');
      link.href = resultsOf(race);
      link.setAttribute('aria-label', 'Results from ' + day);
      var last = make('td', undefined, 'n');
      last.append(link);
      line.append(make('td', day, 'name'),
                  make('td', String(race.finishes.length), 'n'),
                  make('td', clock(race.finishes[0].time), 'n'), last);
    });
    table.hidden = false;
  }

  /* The latest results take the place of the directions, unless a race is still
     to come or its results aren't out yet. */
  function showResultsButton(races) {
    var data = next.dataset;
    var over = data.date && data.date <= TODAY;
    if (data.date && !over) return;
    if (over && !data.cancelled && !races.some(function (race) {
      return String(race.year) === data.date.slice(0, 4);
    })) return;
    var link = make('a', 'Results', 'button');
    link.href = resultsOf(races[0]);
    document.querySelector('.words .buttons').replaceChildren(link);
  }

  Promise.all(Object.keys(SERIES).map(racesOf)).then(function (all) {
    var races = [].concat.apply([], all).filter(Boolean).sort(
      function (a, b) { return a.date < b.date ? 1 : -1; }
    );
    if (!races.length) {
      document.getElementById('fastest-note').textContent = 'No results yet.';
      document.getElementById('fastest-note').hidden = false;
      document.getElementById('no-results').textContent = 'No results yet.';
      return;
    }
    showResultsButton(races);
    showFastest(races);
    showPast(races);
    document.getElementById('no-results').hidden = true;
  }).catch(function (error) {  // The links to the results still show
    console.error('No results for this course', error);
    document.getElementById('fastest-note').hidden = true;
  });
})();
