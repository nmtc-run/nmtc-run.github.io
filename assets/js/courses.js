/* When each course was last run, on the list of courses. It comes from the
 * same files as the results pages, so publishing a race's results updates it.
 */
(function () {
  var SERIES = ['spring-series', 'fall-series'];
  var rows = Array.from(document.querySelectorAll('.courses .race'));

  function show(row, text, link) {
    row.querySelectorAll('.last').forEach(function (item) {
      item.textContent = item.tagName === 'SMALL' ? 'Last race: ' : '';
      var part = document.createElement(link ? 'a' : 'span');
      part.textContent = text;
      if (link) {
        part.href = link;
        part.setAttribute('aria-label', 'Results of ' + row.dataset.name
          + ', ' + text);
      }
      item.append(part);
    });
  }

  function read(path) {
    return fetch(path + '?v=' + BUILT).then(function (reply) {
      if (!reply.ok) throw new Error(path + ': ' + reply.status);
      return reply.json();
    });
  }

  // Curnow's and Voyageur's results have a year, but no day
  var left = {};
  rows.forEach(function (row) {
    if (row.dataset.years === undefined) {
      left[row.dataset.name] = row;
      return;
    }
    var year = Math.max.apply(null, row.dataset.years.split(' ').map(Number));
    if (year) show(row, String(year), '/results/' + row.id + '?year=' + year);
  });

  /* A year of both series, starting with the newest, until every course has
     been found. Volunteers don't count: they didn't run. */
  function look(years) {
    if (!Object.keys(left).length || !years.length) return null;
    var year = years[0];
    return Promise.all(SERIES.map(function (series) {
      if (all[series].indexOf(year) < 0) return [];
      return read('/results/' + series + '/' + year + '.json').then(
        function (file) {
          return file.results.filter(function (one) {
            return one.time && !one.volunteer && left[one.course];
          }).map(function (one) {
            return {course: one.course, series: series, date: one.date.slice(0, 10)};
          });
        }
      );
    })).then(function (found) {
      var last = {};
      found[0].concat(found[1]).forEach(function (one) {
        if (!last[one.course] || one.date > last[one.course].date) {
          last[one.course] = one;
        }
      });
      Object.keys(last).forEach(function (name) {
        show(left[name], dayOf(last[name].date, {
          month: 'short', day: 'numeric', year: 'numeric'
        }), '/results/' + last[name].series + '?year=' + year + '&course='
          + encodeURIComponent(name));
        delete left[name];
      });
      return look(years.slice(1));
    });
  }

  var all = {};
  Promise.all(SERIES.map(function (series) {
    return read('/results/' + series + '/years.json').then(function (years) {
      all[series] = years.map(Number);
    });
  })).then(function () {
    var years = all[SERIES[0]].concat(all[SERIES[1]]);
    return look(years.filter(function (year, i) {
      return years.indexOf(year) === i;
    }).sort(function (a, b) { return b - a; }));
  }).then(function () {
    Object.keys(left).forEach(function (name) { show(left[name], 'No results yet'); });
  }).catch(function (error) {  // Each course's own page has its past races
    console.error('No last races', error);
  });
})();
