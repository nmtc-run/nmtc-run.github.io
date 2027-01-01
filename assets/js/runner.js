/* One runner's results, newest first.
 *
 * The address says who, such as /runner/curnow-voyageur#name=Sam+Example, and
 * has person=2 for the second of two people with the same name. A name shows
 * only if it's in the results, never straight from the address.
 */
(function () {
  const {clock, runnerOf, readFinishes, runnerPage} = FINISHES;
  const NAMES = {curnow: 'Curnow', voyageur: 'Voyageur'};
  const get = (id) => document.getElementById(id);
  const plural = (number, one, many) => number.toLocaleString('en-US') + '\u00a0' + (number === 1 ? one : many);
  let reading = null;

  function make(tag, text, name) {
    const item = document.createElement(tag);
    if (text !== undefined) item.textContent = text;
    if (name) item.className = name;
    return item;
  }

  async function read(path) {
    const reply = await fetch(path + '?v=' + RUNNER.built);
    if (!reply.ok) throw new Error(path + ': ' + reply.status);
    return reply.json();
  }

  /* Everyone's results, each as {runner, name, day, year, race, page, place,
     genderPlace, time, volunteer}. */
  async function readJuly() {
    const races = Object.keys(NAMES);
    const files = await Promise.all(races.map((race) => read('/results/' + race + '.json')));
    return files.flatMap((file, i) => readFinishes(file).map((row) => ({
      runner: row.runner, name: row.name, year: row.year, place: row.place,
      genderPlace: row.genderPlace, time: row.time, volunteer: false,
      day: (RUNNER.dates[races[i]] || {})[row.year] || '',
      race: NAMES[races[i]], page: '/results/' + races[i] + '?year=' + row.year
    })));
  }

  async function readSeries() {
    const all = await Promise.all(['spring-series', 'fall-series'].map(async (series) => {
      const years = await read('/results/' + series + '/years.json');
      const files = await Promise.all(years.map((year) => read('/results/' + series + '/' + year + '.json')));
      return files.flatMap((file, i) => file.results.map((row) => ({
        runner: runnerOf(row.name), name: row.name, year: years[i],
        place: row.volunteer ? '' : row.place, genderPlace: row.volunteer ? '' : row.gender_place,
        time: row.volunteer ? 'Volunteered' : clock(row.time), volunteer: Boolean(row.volunteer),
        day: row.date.slice(0, 10), race: row.course,
        page: '/results/' + series + '?' + new URLSearchParams({year: years[i], course: row.course})
      })));
    }));
    return all.flat();
  }

  /* "Curnow and Voyageur, 2006 to 2018: 12 finishes" */
  function summary(rows) {
    const years = rows.map((row) => row.year);
    const first = Math.min(...years), last = Math.max(...years);
    const ran = rows.filter((row) => !row.volunteer).length, helped = rows.length - ran;
    const parts = [
      ran ? plural(ran, 'finish', 'finishes') : '',
      helped ? 'volunteered at ' + plural(helped, 'race', 'races') : ''
    ];
    return RUNNER.about + ', ' + first + (last > first ? ' to ' + last : '') + ': '
      + parts.filter(Boolean).join(' and ');
  }

  function draw(rows) {
    const table = get('results');
    const head = make('tr');
    [['Date', '', 'minor'], ['Race', '', 'name'], ['Place', 'P', 'place n'],
      ['GP', 'GP', 'n gp'], ['Time', '', 'n']].forEach(([title, short, kind]) => {
      const cell = make('th', undefined, kind);
      cell.scope = 'col';
      if (title === 'GP') {
        cell.title = 'Gender place';
        cell.setAttribute('aria-label', 'Gender place');
      }
      if (short && short !== title) {
        cell.append(make('span', title, 'wide-only'), make('span', short, 'phone-only'));
      } else cell.textContent = title;
      head.append(cell);
    });
    const body = make('tbody');
    rows.forEach((row) => {
      const line = make('tr');
      // A few early races' days aren't known
      const date = row.day
        ? dayOf(row.day, {month: 'short', day: 'numeric', year: 'numeric'}) : String(row.year);
      const race = make('td', undefined, 'name');
      const link = make('a', row.race);
      link.href = row.page;
      race.append(link, make('small', date, 'phone-only'));
      line.append(make('td', date, 'minor'), race, make('td', row.place, 'place n'),
        make('td', row.genderPlace, 'n gp'), make('td', row.time, 'n'));
      body.append(line);
    });
    const top = make('thead');
    top.append(head);
    table.replaceChildren(top, body);
  }

  async function show() {
    const who = new URLSearchParams(window.location.hash.slice(1));
    const name = (who.get('name') || '').trim(), person = who.get('person');
    let rows = [], trouble = false;
    if (runnerPage(RUNNER.races, name, person)) {
      try {
        reading = reading || (RUNNER.races === 'series' ? readSeries() : readJuly());
        const wanted = runnerOf(name, Number(person));
        rows = (await reading).filter((row) => row.runner === wanted);
      } catch (error) {
        console.error(error);
        reading = null;
        trouble = true;
      }
    }
    const when = (row) => row.day || row.year + '-07';
    rows.sort((a, b) => (when(a) < when(b) ? 1 : when(a) > when(b) ? -1 : 0));
    get('runner').textContent = rows.length ? rows[0].name : RUNNER.title;
    document.title = (rows.length ? rows[0].name : RUNNER.title) + ' - NMTC';
    get('count').textContent = rows.length ? summary(rows) : RUNNER.about;
    get('none').hidden = rows.length > 0;
    if (trouble) get('none').textContent = 'The results didn\u2019t load. Reload the page to try again.';
    else {
      const results = make('a', 'See the results');
      results.href = '/results';
      get('none').replaceChildren('No results under that name. ', results);
    }
    if (rows.length) draw(rows);
    else get('results').replaceChildren();
  }

  window.addEventListener('hashchange', show);
  show();
})();
