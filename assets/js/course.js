/* A course's page: its next race, map, fastest times, and past races.
 *
 * The times come from the same files as the results pages, so publishing a
 * race's results updates its course's page, too.
 */
(function () {
  var SERIES = {'spring-series': 'Spring', 'fall-series': 'Fall'};
  var GENDERS = [['W', 'Women'], ['M', 'Men'], ['X', 'Nonbinary']];
  var FASTEST = 10;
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
  var today = new Intl.DateTimeFormat('en-CA', {
    timeZone: RACE_ZONE, year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(new Date());
  if (next.dataset.date && next.dataset.date < today) {
    next.textContent = 'Not scheduled';
  } else if (next.dataset.date && mapBox.dataset.gps) {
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

  /* ── The map ── */

  if (window.L && mapBox.dataset.gps) {
    var map = routeMap(mapBox);
    var at = mapBox.dataset.gps.split(',').map(Number);
    var color = mapBox.dataset.color;
    L.marker(at, {
      icon: pinIcon(color), title: 'Start', alt: 'Start'
    }).addTo(map);
    map.setView(at, 14);
    if (mapBox.dataset.route) {
      fetch(mapBox.dataset.route).then(function (reply) {
        if (!reply.ok) throw new Error(reply.status);
        return reply.text();
      }).then(function (text) {
        var route = readRoute(text);
        // White underneath, so that it stands out from the trails on the map
        L.polyline(route.lines, {
          color: '#fff', weight: 7, opacity: 0.8, interactive: false
        }).addTo(map);
        var line = L.polyline(route.lines, {
          color: color, weight: 4, interactive: false
        }).addTo(map);
        route.places.forEach(function (place, i) {
          L.circleMarker(place.at, {
            radius: 5, color: color, weight: 3, fillColor: '#fff',
            fillOpacity: 1
          }).bindTooltip(place.name, {
            permanent: true, direction: ['right', 'left', 'bottom', 'top'][i % 4]
          }).addTo(map);
        });
        map.fitBounds(line.getBounds().extend(at), {padding: [36, 36]});
      }).catch(function (error) {  // Its pin still shows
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

  function middle(finishes) {
    var half = Math.floor(finishes.length / 2);
    return finishes.length % 2 ? finishes[half].time
      : (finishes[half - 1].time + finishes[half].time) / 2;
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
        [['Place', 'n'], ['Name'], ['Time', 'n'], ['Year', 'n']].forEach(
          function (column) {
            var cell = make('th', column[0], column[1]);
            cell.scope = 'col';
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
    [['Race'], ['Finishers', 'n'], ['Fastest', 'n'], ['Middle finisher', 'n'],
     ['']].forEach(function (column) {
      var cell = make('th', column[0], column[1]);
      cell.scope = 'col';
      head.append(cell);
    });
    var body = table.createTBody();
    races.forEach(function (race) {
      var line = body.insertRow();
      var day = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric'
      }).format(new Date(race.date + 'T12:00:00Z'));
      var link = make('a', 'Results');
      link.href = resultsOf(race);
      link.setAttribute('aria-label', 'Results from ' + day);
      var last = make('td', undefined, 'n');
      last.append(link);
      line.append(make('td', day, 'name'),
                  make('td', String(race.finishes.length), 'n'),
                  make('td', clock(race.finishes[0].time), 'n'),
                  make('td', clock(middle(race.finishes)), 'n'), last);
    });
    table.hidden = false;
  }

  Promise.all(Object.keys(SERIES).map(racesOf)).then(function (all) {
    var races = [].concat.apply([], all).filter(Boolean).sort(
      function (a, b) { return a.date < b.date ? 1 : -1; }
    );
    if (!races.length) {
      document.getElementById('fastest-note').textContent = 'No results yet.';
      document.getElementById('no-results').textContent = 'No results yet.';
      return;
    }
    showFastest(races);
    showPast(races);
    document.getElementById('no-results').hidden = true;
    var typical = document.getElementById('typical');
    typical.querySelector('dt').textContent = 'Middle finisher, '
      + races[0].year;
    typical.querySelector('dd').textContent = clock(middle(races[0].finishes));
    typical.hidden = false;
  }).catch(function (error) {  // The links to the results still show
    console.error('No results for this course', error);
    document.getElementById('fastest-note').hidden = true;
  });
})();
