/* Results and standings, for every race.
 *
 * The address holds what's chosen, such as
 * /results/voyageur?year=2026&gender=W, so any of it can be shared.
 */
(async function () {
  const {clock, dated, readFinishes, runnerPage} = FINISHES;
  const RECORD_AGES = [
    ['Open', 0, 999], ['U17', 1, 17], ['18-29', 18, 29], ['30-39', 30, 39],
    ['40-49', 40, 49], ['50-59', 50, 59], ['60-69', 60, 69], ['70+', 70, 999]
  ];
  const NAMES = {
    'spring-series': 'Spring Series', curnow: 'Curnow', voyageur: 'Voyageur',
    'fall-series': 'Fall Series'
  };
  const GENDERS = {
    W: ['woman', 'women'], M: ['man', 'men'],
    X: ['nonbinary runner', 'nonbinary runners']
  };
  const ENBY = ['enby runner', 'enby runners'];  // On a phone, to stay on one line
  // On a phone, a standings row opens to show the points from each race
  const narrow = window.matchMedia('(max-width: 620px)');
  const AT_FIRST = 10, MORE = 100;  // Rows at first, and with each "Show 100 more"
  const get = (id) => document.getElementById(id);
  const isSeries = (race) => race.endsWith('-series');
  const address = new URL(window.location);
  const files = {};      // Each series year, once it has been read

  const race = RESULTS.race;
  let year = address.searchParams.get('year');
  let course = address.searchParams.get('course') || 'All';
  let gender = address.searchParams.get('gender') || 'All';
  if (!(gender in GENDERS)) gender = 'All';
  let events = [];       // Curnow's or Voyageur's finishes, in every year
  let schedule = [];
  let rows = [], columns = [], shown = [];
  let sorted = null;     // {column, down}
  let limit = AT_FIRST;  // How many rows show

  /* ── Small helpers ── */

  function make(tag, text, name) {
    const item = document.createElement(tag);
    if (text !== undefined) item.textContent = text;
    if (name) item.className = name;
    return item;
  }

  async function read(path) {
    const reply = await fetch(path + '?v=' + RESULTS.built);
    if (!reply.ok) throw new Error(path + ': ' + reply.status);
    return reply.json();
  }

  /* ── The years, and which races have them ── */

  const choices = Array.from(document.querySelectorAll('#race-choice a'));
  const years = {};
  await Promise.all(choices.map(async (link) => {
    const id = link.dataset.race;
    years[id] = link.dataset.years
      ? link.dataset.years.trim().split(' ').map(Number)
      : await read('/results/' + id + '/years.json').catch(() => []);
    years[id].sort((a, b) => b - a);
  }));

  /* "Jul 12, Canceled: wildfire smoke", for a year Curnow or Voyageur wasn't run. */
  function calledOff(id, of) {
    const day = (RESULTS.cancelled[id] || {})[of];
    if (!day || years[id].includes(Number(of))) return '';
    return dayOf(day.date, {month: 'short', day: 'numeric'}) + ', ' + cancelledText(day.reason);
  }
  const offYears = (id) => Object.keys(RESULTS.cancelled[id] || {}).filter((of) => calledOff(id, of));

  const view = isSeries(race) ? RESULTS.view || 'races' : 'finishers';

  async function season(of) {
    files[of] = files[of] || await read('/results/' + race + '/' + of + '.json');
    return files[of];
  }

  /* Given a race without a year, such as in a link from its series' page,
     the newest year with results for it. */
  async function newestYear() {
    if (view !== 'races' || course === 'All') return years[race][0];
    for (const of of years[race]) {
      if ((await season(of)).results.some((row) => row.course === course)) return of;
    }
    return years[race][0];
  }
  const known = [...new Set([...years[race], ...offYears(race).map(Number)])]
    .sort((a, b) => b - a);
  // Standings are for one year at a time
  if (!(year === 'All' && view !== 'standings') && !known.includes(Number(year))) {
    year = await newestYear();
  }
  year = String(year);

  /* A season opens on its latest race. */
  async function latestRace() {
    const run = ((await season(year)).schedule || []).filter((day) => day.published && !day.cancelled);
    return run.length ? run.pop().course : 'All';
  }
  if (view === 'races' && year !== 'All' && !address.searchParams.has('course')) {
    course = await latestRace().catch(() => 'All');
  }

  const select = get('year');
  if (view !== 'standings') select.append(new Option('All years', 'All'));
  select.append(...known.map((y) => new Option(y, y)));
  select.value = year;

  /* ── What the table shows ── */

  // main columns show on phones. The rest are in small print under the name
  const place = (key, title) => ({key, title, short: 'P', kind: 'place', main: true, number: true});
  const FINISHERS = [
    {key: 'year', title: 'Year', number: true},
    place('place', 'Place'),
    {key: 'name', title: 'Name', kind: 'name', main: true},
    {key: 'time', title: 'Time', number: true, main: true, sort: (row) => row.seconds},
    {key: 'age', title: 'Age', number: true},
    {key: 'gender', title: 'Gender'},
    {key: 'genderPlace', title: 'Gender place', number: true},
    {key: 'finishNumber', title: 'Finish #', number: true}
  ];
  const RACES = [
    {key: 'year', title: 'Year', number: true},
    place('place', 'Place'),
    {key: 'name', title: 'Name', kind: 'name', main: true},
    {key: 'course', title: 'Race'},
    {key: 'clock', title: 'Time', number: true, main: true, sort: (row) => row.time},
    {key: 'gender', title: 'Gender'},
    {key: 'gender_place', title: 'Gender place', number: true},
    {key: 'points', title: 'Points', number: true}
  ];
  // This is shown instead of Gender and Gender place: "W3" is the third woman.
  // Downloads and copies keep the two apart, for sorting in a spreadsheet
  const AMONG = {
    title: 'Gender place', kind: 'among', main: true,
    text: (row) => among(row, placeAmong(row)),
    sort: (row) => (placeAmong(row) || Infinity) * 3 + 'MWX'.indexOf(row.gender || row.Gender)
  };
  const placeAmong = (row) => row.genderPlace || row.gender_place || row.Place;

  async function load() {
    rows = [];
    schedule = [];
    const wanted = year === 'All' ? years[race] : [Number(year)];
    if (view === 'finishers') {
      columns = FINISHERS.filter((c) => c.key !== 'year' || year === 'All');
      rows = events.filter((row) => year === 'All' || row.year === Number(year))
        .sort((a, b) => b.year - a.year || a.place - b.place);
      return;
    }
    if (!wanted.every((of) => years[race].includes(of))) return;
    const seasons = await Promise.all(wanted.map(season));
    schedule = year === 'All' ? [] : seasons[0].schedule || [];
    if (view === 'standings') {
      if (year !== 'All') readStandings(seasons[0].standings || []);
      return;
    }
    columns = RACES.filter((c) => (c.key !== 'year' || year === 'All')
      && (c.key !== 'course' || course === 'All'));
    rows = seasons.flatMap((file, i) => file.results
      .filter((row) => course === 'All' || row.course === course)
      .map((row) => ({
        ...row, year: wanted[i],
        // Volunteers are given a time, only to work out their points
        clock: row.volunteer ? 'Volunteered' : clock(row.time)
      })));
    rows.sort((a, b) => b.year - a.year || a.time - b.time);
  }

  function readStandings(standings) {
    const total = (row) => Number(row['Total Points']) || 0;
    rows = standings.map((row) => ({...row}));
    if (rows.some((row) => row['Overall Place'] == null)) {
      rows.sort((a, b) => total(b) - total(a))
        .forEach((row, i) => { row['Overall Place'] = i + 1; });
    }
    rows.sort((a, b) => a['Overall Place'] - b['Overall Place']);
    const fixed = ['Overall Place', 'Gender', 'Place', 'Name', 'Total Points', 'Bonus'];
    const races = [...new Set(rows.flatMap(Object.keys))]
      .filter((key) => key.trim() && !fixed.includes(key));
    // The dropped score is in brackets. For anyone who missed a race, that's
    // the first 0. A race still to come doesn't count as missed
    const held = races.filter((key) => schedule.some((day) => day.course === key && day.published));
    rows.forEach((row) => {
      if (races.some((key) => String(row[key]).startsWith('['))) return;
      const missed = held.find((key) => Number(row[key]) === 0);
      if (missed) row[missed] = '[0]';
    });
    columns = [
      place('Overall Place', 'Place'),
      {key: 'Name', title: 'Name', kind: 'name', main: true},
      {key: 'Total Points', title: 'Total', number: true, main: true},
      {key: 'Bonus', title: 'Bonus', number: true},
      ...races.map((key) => ({
        key, title: key, number: true,
        // [148] is a score that isn't counted in the total
        sort: (row) => Number(String(row[key] ?? '').replace(/[[\]]/g, '')) || 0
      })),
      {key: 'Gender', title: 'Gender'},
      {key: 'Place', title: 'Gender place', number: true}
    ];
  }

  /* ── Drawing it ── */

  const value = (row, column) => (column.text ? column.text(row) : row[column.key] ?? '');

  function choose() {
    const words = get('search').value.toLowerCase().split(/\s+/).filter(Boolean);
    shown = rows.filter((row) => {
      const name = String(row.name || row.Name || '').toLowerCase();
      return (gender === 'All' || (row.gender || row.Gender) === gender)
        && words.every((word) => name.includes(word));
    });
    if (!sorted) return;
    const {column, down} = sorted;
    const by = column.sort || ((row) => {
      const text = value(row, column);
      if (!column.number) return String(text).toLowerCase();
      return text === '' || isNaN(text) ? Infinity : Number(text);
    });
    shown.sort((a, b) => {
      const x = by(a), y = by(b);
      return (x > y ? 1 : x < y ? -1 : 0) * (down ? -1 : 1);
    });
  }

  function drawTable() {
    choose();
    const table = get('results');
    const opens = narrow.matches && view === 'standings';
    // The race goes under the name, where a long one doesn't take two lines
    const drawn = columns.filter((column) => !/^(gender|gender place|race)$/i.test(column.title)
      && (column.main || !narrow.matches));
    drawn.splice(drawn.findIndex((column) => column.kind === 'name') + 1, 0, AMONG);
    table.replaceChildren();
    table.classList.toggle('wide', view === 'standings');
    const head = make('tr');
    drawn.forEach((column) => {
      const cell = make('th', undefined, classOf(column));
      const button = make('button', column.title);
      button.type = 'button';
      if (column.short && narrow.matches) {
        button.textContent = column.short;
        button.setAttribute('aria-label', column.title);
      }
      if (column === AMONG) {
        button.textContent = 'GP';
        button.title = column.title;
        button.setAttribute('aria-label', column.title);
      }
      cell.scope = 'col';
      const on = sorted && sorted.column === column;
      if (on) cell.setAttribute('aria-sort', sorted.down ? 'descending' : 'ascending');
      button.addEventListener('click', () => {
        // Points and finishes are best from the top
        const points = /Total|Bonus|points|finishNumber/.test(column.key);
        sorted = {column, down: on ? !sorted.down : points};
        drawTable();
      });
      cell.append(button);
      head.append(cell);
    });
    const body = make('tbody');
    shown.slice(0, limit).forEach((row) => {
      const line = make('tr');
      drawn.forEach((column) => {
        const cell = make('td', value(row, column), classOf(column));
        // Their place already says VOL, and a phone has no room to say it twice
        if (narrow.matches && column.key === 'clock' && row.place === 'VOL') cell.textContent = '';
        if (column.kind === 'name') {
          if (opens) {
            const button = make('button', cell.textContent, 'open');
            button.type = 'button';
            button.setAttribute('aria-expanded', 'false');
            cell.replaceChildren(button);
          } else cell.replaceChildren(nameOf(cell.textContent, row.person));
          const more = small(row);
          if (more) cell.append(make('small', more));
        }
        line.append(cell);
      });
      if (opens) line.addEventListener('click', () => open(row, line));
      body.append(line);
    });
    if (shown.length) {
      const top = make('thead');
      top.append(head);
      table.append(top, body);
    }
    get('more').hidden = shown.length <= limit + MORE;
    get('more').textContent = 'Show ' + MORE + ' more';
    get('all').hidden = shown.length <= limit;
    get('all').textContent = 'Show all ' + shown.length.toLocaleString('en-US');
    get('count').textContent = summary();
    get('none').hidden = shown.length > 0;
    get('none').classList.toggle('off', calledOff(race, year) !== '');
    get('none').textContent = rows.length ? 'No runners match. Try fewer letters, or all genders.' : missing();
    get('filter').hidden = !rows.length;
    if (!rows.length) showTools(false);
    get('filter').classList.toggle('on', gender !== 'All' || get('search').value.trim() !== '');
    document.querySelector('.take').hidden = !shown.length;
    document.querySelectorAll('.scoring').forEach((note) => { note.hidden = !shown.length; });
  }

  /* A name, as a link to that runner's page if they have one. */
  function nameOf(name, person, text) {
    const to = runnerPage(isSeries(race) ? 'series' : 'curnow-voyageur', name, person);
    if (!to) return document.createTextNode(text || name);
    const link = make('a', text || name);
    link.href = to;
    return link;
  }

  /* A runner's points from each race, under their row in the standings. */
  function open(row, line) {
    const button = line.querySelector('.open');
    const on = button.getAttribute('aria-expanded') === 'false';
    button.setAttribute('aria-expanded', on);
    line.classList.toggle('active', on);
    if (!on) {
      line.nextSibling.remove();
      return;
    }
    const cell = make('td');
    cell.colSpan = line.cells.length;
    const points = make('dl', undefined, 'scores');
    columns.filter((c) => !c.main && c.number && c.key !== 'Place').forEach((c) => {
      const pair = make('div');
      pair.append(make('dt', c.title), make('dd', value(row, c)));
      points.append(pair);
    });
    cell.append(points);
    if (runnerPage('series', row.Name)) {
      const all = make('p', undefined, 'all-results');
      all.append(nameOf(row.Name, 0, 'All results'));
      cell.append(all);
    }
    const more = make('tr', undefined, 'scores-row');
    more.append(cell);
    line.after(more);
  }

  function classOf(column) {
    return [column.kind, column.number ? 'n' : '', column.main ? '' : 'minor']
      .filter(Boolean).join(' ');
  }

  /* "3rd", for a runner's third finish. */
  function nth(number) {
    const end = {1: 'st', 2: 'nd', 3: 'rd'};
    const teen = Math.floor(number / 10) % 10 === 1;
    return number + ((!teen && end[number % 10]) || 'th');
  }
  const among = (row, number) => (number ? (row.gender || row.Gender) + number : '');

  /* In small print under the name: which race it was, when every race is mixed,
     and on a phone, what doesn't fit in the table. */
  function small(row) {
    const parts = {
      standings: () => [],
      finishers: () => !narrow.matches ? [] : [year === 'All' ? row.year : '', row.age && year !== 'All' ? 'Age ' + row.age : '',
        nth(row.finishNumber) + ' finish'],
      races: () => [narrow.matches && year === 'All' ? row.year : '', course === 'All' ? row.course : '']
    };
    return parts[view]().filter(Boolean).join(', ');
  }

  /* Why there's nothing to show. */
  function missing() {
    const off = calledOff(race, year);
    if (off) return cancelledText(RESULTS.cancelled[race][year].reason);
    const about = [year === 'All' ? '' : year,
      view === 'races' && course !== 'All' ? course : NAMES[race]].filter(Boolean).join(' ');
    return 'No results for ' + about + '.';
  }

  /* Under the title: "25 Jul 2026 • 163 finishers". */
  function summary() {
    const off = calledOff(race, year) && RESULTS.cancelled[race][year].date;
    if (off) return dated(off);
    if (!rows.length) return '';
    const day = view === 'finishers' ? ((RESULTS.dates || {})[race] || {})[year]
      : (schedule.find((one) => view === 'races' && one.course === course) || {}).date;
    const mixed = year === 'All' || (view === 'races' && course === 'All');
    const count = (list, [one, many]) =>
      list.length.toLocaleString('en-US') + ' ' + (list.length === 1 ? one : many);
    let words;
    if (mixed) words = count(shown, ['result', 'results']);
    else if (gender !== 'All') words = count(shown, narrow.matches && gender === 'X' ? ENBY : GENDERS[gender]);
    else if (view === 'finishers') words = count(shown, ['finisher', 'finishers']);
    else if (view === 'standings') words = count(shown, ['person', 'runners and volunteers']);
    else words = count(shown.filter((row) => !row.volunteer), ['runner', 'runners']);
    return (day ? dated(day) + ' • ' : '') + words;
  }

  function title() {
    const name = view === 'races' && course !== 'All' ? course : NAMES[race];
    return name + (view === 'standings' ? ' standings' : ' results');
  }

  function drawChoices() {
    get('all-finishers').textContent = title();
    // A phone has room for only "Spring standings" or "Bear Creek"
    const extra = year === 'All' || (view === 'races' && course !== 'All') ? ' results' : ' Series';
    const [first, rest] = title().split(extra);
    if (rest !== undefined) {
      get('all-finishers').replaceChildren(first, make('span', extra, 'long'), rest);
    }
    select.classList.toggle('every', year === 'All');
    choices.forEach((link) => {
      const id = link.dataset.race;
      // A race that wasn't run that year opens on its newest one
      const has = years[id].includes(Number(year)) || calledOff(id, year);
      const to = new URL(link.href);
      to.search = '';
      if (has) to.searchParams.set('year', year);
      if (gender !== 'All') to.searchParams.set('gender', gender);
      link.href = to.pathname + to.search;
      link.classList.toggle('on', id === race);
      if (id !== race) return;
      link.setAttribute('aria-current', 'true');
      get('results-page').style.setProperty('--color', link.style.getPropertyValue('--color'));
    });
    get('gender').value = gender;
    drawSeason();
    drawPages();
  }

  /* The bar under the title: a series' standings, and each race that counts
     toward them. Curnow and Voyageur have their page's sections instead.
     find.js puts them in a menu when they don't all fit. */
  function drawSeason() {
    const strip = get('season');
    if (!strip) return;
    const list = strip.querySelector('div');
    list.replaceChildren();
    const add = (name, link, here, note, inMenu) => {
      const item = make(link ? 'a' : 'span', name);
      if (link) {
        const to = new URLSearchParams({year});
        if (link.course) to.set('course', link.course);
        if (gender !== 'All') to.set('gender', gender);
        item.href = link.page + race + '?' + to;
      }
      if (here) item.setAttribute('aria-current', 'page');
      if (note) item.append(make('small', note, inMenu && 'in-menu'));
      list.append(item);
    };
    if (year !== 'All') {
      add('Standings', {page: '/standings/'}, view === 'standings');
      list.lastChild.className = 'stays';  // Beside the menu, not in it
    }
    schedule.forEach((day) => {
      const date = dayOf(day.date.slice(0, 10), {month: 'short', day: 'numeric'});
      if (day.cancelled) add(day.course, null, false, 'Canceled');
      else if (!day.published) add(day.course, null, false, date);
      else {
        // The bar has no room for the dates of races with results
        add(day.course, {page: '/results/', course: day.course},
          view === 'races' && course === day.course, date, true);
      }
    });
    if (year === 'All' && course !== 'All') {
      add(course, {page: '/results/', course}, true);
    }
    add('All races', {page: '/results/', course: 'All'}, view === 'races' && course === 'All');
  }

  /* The link to a series' race is there only while one race is chosen. Curnow's
     and Voyageur's pages have theirs from the start. */
  function drawPages() {
    if (view === 'finishers') return;
    const to = view === 'races' && RESULTS.coursePages[course];
    document.querySelectorAll('[data-page=race]').forEach((link) => {
      link.hidden = !to;
      if (to) link.href = to;
    });
  }

  function remember() {
    const to = new URL(window.location);
    to.searchParams.set('year', year);
    to.searchParams.set('gender', gender);
    if (view === 'races') to.searchParams.set('course', course);
    window.history.replaceState({}, '', to);
  }

  async function show() {
    limit = AT_FIRST;
    sorted = null;
    try {
      await load();
    } catch (error) {
      console.error(error);
      rows = [];
    }
    // Standings open with the most points first, and every year of Curnow or
    // Voyageur with the fastest time first
    const by = {standings: 'Total Points', finishers: year === 'All' ? 'time' : ''}[view];
    const first = columns.find((column) => column.key === by);
    if (first) sorted = {column: first, down: view === 'standings'};
    drawChoices();
    drawTable();
  }

  /* ── Course records, past champions, and the clubs ── */

  function drawSmall(name, titles, lines, atFirst = Infinity) {
    const table = document.querySelector('[data-table="' + name + '"]');
    if (!table) return;
    const head = make('tr');
    titles.forEach((text) => {
      const cell = make('th', text);
      cell.scope = 'col';
      head.append(cell);
    });
    const top = make('thead'), body = make('tbody');
    top.append(head);
    lines.forEach((cells, i) => {
      const line = make('tr', undefined, i < atFirst ? '' : 'later');
      cells.forEach((cell) => {
        // A runner is [name, person, small print]
        const item = make('td', Array.isArray(cell) ? undefined : cell);
        if (Array.isArray(cell)) {
          item.className = 'who';
          item.append(nameOf(cell[0], cell[1]));
          if (cell[2]) item.append(make('small', cell[2]));
        }
        line.append(item);
      });
      // A year without a race has only one thing to say
      if (cells.length < titles.length) {
        const across = titles.length - cells.length + 1, only = line.lastChild;
        // A phone shows one gender's column, so there's nothing to span
        const span = () => { only.colSpan = narrow.matches ? 1 : across; };
        span();
        narrow.addEventListener('change', span);
        line.lastChild.className = 'across';
      }
      body.append(line);
    });
    table.append(top, body);
    if (lines.length <= atFirst) return;
    const all = make('button', 'Show all ' + lines.length, 'button');
    all.type = 'button';
    all.addEventListener('click', () => {
      table.classList.add('all');
      all.remove();
      const next = table.tBodies[0].rows[atFirst];
      next.tabIndex = -1;
      next.focus({preventScroll: true});
    });
    table.parentNode.after(all);
  }

  /* The best of these for men, women, and nonbinary runners. */
  function best(results, isBetter) {
    return ['M', 'W', 'X'].map((of) => results
      .filter((row) => row.gender === of)
      .reduce((found, row) => (!found || isBetter(row, found) ? row : found), null));
  }

  function drawRecords() {
    const counted = events.filter((row) => row.year >= RESULTS.recordsSince);
    drawSmall('records', ['Category', 'Men', 'Women', 'Nonbinary'],
      RECORD_AGES.map(([category, from, to]) => [category, ...best(
        counted.filter((row) => row.age >= from && row.age <= to),
        (row, found) => row.seconds < found.seconds
      ).map((row) => (row ? [row.name, row.person, row.time + ' (' + row.year + ')'] : ''))]));
    const held = [...new Set([...events.map((row) => row.year), ...offYears(race).map(Number)])]
      .sort((a, b) => b - a);
    drawSmall('champions', ['Year', 'Men', 'Women', 'Nonbinary'],
      held.map((of) => calledOff(race, of)
        ? [of, cancelledText(RESULTS.cancelled[race][of].reason)] : [of, ...best(
        events.filter((row) => row.year === of),
        (row, found) => row.place < found.place
      ).map((row) => (row ? [row.name, row.person, row.time] : ''))]), AT_FIRST);
    drawClub('fiveHundred', RESULTS.clubs[0], RESULTS.clubs[1]);
    drawClub('thousand', RESULTS.clubs[1], Infinity);
  }

  /* Everyone with at least this many finishes, but fewer than the next club. */
  function drawClub(name, from, next) {
    const runners = {};
    events.forEach((row) => (runners[row.runner] = runners[row.runner] || []).push(row));
    drawSmall(name, ['Name', 'Finishes'], Object.values(runners)
      .filter((finishes) => finishes.length >= from && finishes.length < next)
      .map((finishes) => ({
        count: finishes.length, first: finishes[0], last: finishes[finishes.length - 1]
      }))
      .sort((a, b) => b.count - a.count || b.last.year - a.last.year
        || a.first.year - b.first.year)
      .map(({count, first, last}) => [
        [last.name, last.person], count + ' (' + first.year + ' - ' + last.year + ')'
      ]), AT_FIRST);
  }

  /* ── Choosing ── */

  select.addEventListener('change', async () => {
    year = select.value;
    // Not every race is run every year
    if (view === 'races' && year !== 'All' && course !== 'All') {
      const days = ((await season(year).catch(() => ({}))).schedule || []);
      if (!days.some((day) => day.course === course && day.published)) course = await latestRace();
    }
    remember();
    show();
  });
  get('gender').addEventListener('change', (e) => {
    gender = e.target.value;
    limit = AT_FIRST;
    remember();
    drawChoices();
    drawTable();
    toTop();
  });
  /* Search and gender, which the button at the front of the bar shows. */
  function showTools(on) {
    get('tools').hidden = !on;
    get('filter').setAttribute('aria-expanded', on);
  }
  get('filter').addEventListener('click', () => {
    const on = get('tools').hidden;
    showTools(on);
    // On a phone, the keyboard would cover the runners
    if (on && window.matchMedia('(hover: hover)').matches) get('search').focus();
  });
  get('tools').addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || get('search').value) return;
    showTools(false);
    get('filter').focus();
  });
  /* The menu of pages about this race, at the end of a phone's bar. */
  function showAbout(on) {
    get('about-list').hidden = !on;
    get('about').setAttribute('aria-expanded', on);
  }
  document.addEventListener('click', (e) => {
    showAbout(get('about').contains(e.target) && get('about-list').hidden);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || get('about-list').hidden) return;
    showAbout(false);
    get('about').focus();
  });
  document.querySelector('.strip').addEventListener('focusout', (e) => {
    if (e.relatedTarget && !e.relatedTarget.closest('#about, #about-list')) showAbout(false);
  });
  /* The bar goes along down the page, so the runners found may be above. */
  function toTop() {
    const bar = document.querySelector('.strip').getBoundingClientRect();
    const top = get('results').parentNode.getBoundingClientRect().top;
    // Going up brings back a phone's logo bar, over this one
    const logo = window.matchMedia('(max-width: 860px)').matches ? 74 : 0;
    if (top < bar.bottom) window.scrollBy(0, top - bar.height - logo - 10);
  }
  narrow.addEventListener('change', drawTable);
  // On a phone, course records and past champions show one gender at a time
  const records = document.querySelector('.records');
  function pick(column) {
    records.dataset.show = column;
    records.querySelectorAll('.pick button').forEach((button) => {
      button.classList.toggle('on', button.dataset.show === column);
      button.setAttribute('aria-pressed', button.dataset.show === column);
    });
  }
  if (records) {
    pick('3');
    records.addEventListener('click', (e) => {
      if (e.target.matches('.pick button')) pick(e.target.dataset.show);
    });
  }
  get('search').addEventListener('input', () => { limit = AT_FIRST; drawTable(); toTop(); });
  /* The first new row gets the focus, since a button that's done goes away. */
  function showMore(rows) {
    const next = limit;
    limit = rows;
    drawTable();
    const row = get('results').tBodies[0].rows[next];
    row.tabIndex = -1;
    row.focus({preventScroll: true});
  }
  get('more').addEventListener('click', () => showMore(limit + MORE));
  get('all').addEventListener('click', () => showMore(Infinity));

  /* ── Taking it with you ── */

  const lines = () => [
    columns.map((column) => column.title),
    ...shown.map((row) => columns.map((column) => value(row, column)))
  ];
  get('download').addEventListener('click', () => {
    const quote = (cell) => {
      let text = String(cell);
      // So that a spreadsheet doesn't take a name for a formula
      if (/^[=+@-]/.test(text)) text = "'" + text;
      return /[",\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
    };
    const csv = lines().map((line) => line.map(quote).join(',')).join('\r\n');
    const link = make('a');
    // The mark at the start tells Excel how the accents are written
    link.href = URL.createObjectURL(new Blob(['\ufeff' + csv], {type: 'text/csv'}));
    link.download = [year === 'All' ? 'all years' : year, title(), gender === 'All' ? '' : gender]
      .filter(Boolean).join(' ').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  });
  get('copy').addEventListener('click', async () => {
    const button = get('copy');
    await navigator.clipboard.writeText(lines().map((line) => line.join('\t')).join('\n'));
    button.textContent = 'Copied';
    setTimeout(() => { button.textContent = 'Copy'; }, 1500);
  });
  get('print').addEventListener('click', () => {
    limit = Infinity;
    drawTable();
    window.print();
  });

  /* ── Opening the page ── */

  if (view === 'finishers') {
    events = readFinishes(await read('/results/' + race + '.json').catch(() => ({})));
    drawRecords();
  }
  await show();
  // The tables above a linked section weren't there when the page opened
  const linked = window.location.hash && get(decodeURIComponent(window.location.hash.slice(1)));
  if (linked) linked.scrollIntoView();
})();
