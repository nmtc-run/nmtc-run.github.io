/* The list of courses: sorting it, and when each was last run. That comes from
 * the same files as the results pages, so publishing a race's results updates it.
 */
(function () {
  var SERIES = ['spring-series', 'fall-series'];
  var rows = Array.from(document.querySelectorAll('.courses .race'));

  /* ── Sorting ── */

  var heads = Array.from(document.querySelectorAll('.courses th[data-sort]'));
  var sorted = {by: 'name', down: false};

  // What a row is sorted by. Nothing at all always goes last
  function keyOf(row) {
    if (sorted.by === 'name') return row.dataset.name.toLowerCase();
    if (sorted.by !== 'km') return row.dataset[sorted.by] || '';
    var length = parseFloat(row.dataset.distance);
    return length ? length * (/mi$/.test(row.dataset.distance) ? 1.609344 : 1) : '';
  }

  function sort() {
    heads.forEach(function (head) {
      if (head.dataset.sort !== sorted.by) head.removeAttribute('aria-sort');
      else head.setAttribute('aria-sort', sorted.down ? 'descending' : 'ascending');
    });
    // rows is always from A to Z, which settles any ties
    rows.slice().sort(function (a, b) {
      var x = keyOf(a), y = keyOf(b);
      if (x === y) return 0;
      if (x === '' || y === '') return x === '' ? 1 : -1;
      return (x > y ? 1 : -1) * (sorted.down ? -1 : 1);
    }).forEach(function (row) { row.parentNode.append(row); });
  }

  heads.forEach(function (head) {
    var button = document.createElement('button');
    button.type = 'button';
    button.textContent = head.textContent;
    button.addEventListener('click', function () {
      var by = head.dataset.sort;
      // The latest race is the one to see first
      sorted = {by: by, down: by === sorted.by ? !sorted.down : by === 'last'};
      sort();
    });
    head.replaceChildren(button);
  });
  sort();

  /* ── Each one's last race ── */

  function show(row, day, link) {
    row.dataset.last = day || '';
    var text = !day ? 'No results yet' : day.length < 8 ? day.slice(0, 4)
      : dayOf(day, {month: 'short', day: 'numeric', year: 'numeric'});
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

  // Curnow's and Voyageur's results have a year. july-dates.yml has the days
  var left = {};
  rows.forEach(function (row) {
    if (row.dataset.years === undefined) {
      left[row.dataset.name] = row;
      return;
    }
    var year = Math.max.apply(null, row.dataset.years.split(' ').map(Number));
    var day = (JSON.parse(row.dataset.days) || {})[year] || year + '-07';
    if (year) show(row, day, '/results/' + row.id + '?year=' + year);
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
        show(left[name], last[name].date, '/results/' + last[name].series + '?year=' + year + '&course='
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
    Object.keys(left).forEach(function (name) { show(left[name], ''); });
    if (sorted.by === 'last') sort();
  }).catch(function (error) {  // Each course's own page has its past races
    console.error('No last races', error);
  });
})();
