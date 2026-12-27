/* Results and standings, for every race.
 *
 * The address holds what's chosen, such as
 * /results/voyageur?year=2026&gender=W, so any of it can be shared.
 */
(async function () {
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
  const AT_FIRST = 10, MORE = 100;  // Rows at first, and with each "Show 100 more"
  const get = (id) => document.getElementById(id);
  const isSeries = (race) => race.endsWith('-series');
  const address = new URL(window.location);
  const files = {};      // Each series year, once it has been read

  let race = RESULTS.race;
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

  function clock(ms) {
    if (ms === null || ms === undefined || ms === '') return '';
    const all = Math.floor(ms / 1000);
    const two = (n) => String(n).padStart(2, '0');
    const hours = Math.floor(all / 3600), minutes = Math.floor(all / 60) % 60;
    return (hours ? hours + ':' + two(minutes) : minutes) + ':' + two(all % 60);
  }

  function seconds(time) {
    const [h, m, s] = time.split(':').map(Number);
    return h * 3600 + m * 60 + s;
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

  /* "Jul 12, Cancelled: wildfire smoke", for a year Curnow or Voyageur wasn't run. */
  function calledOff(id, of) {
    const day = (RESULTS.cancelled[id] || {})[of];
    if (!day || years[id].includes(Number(of))) return '';
    return dayOf(day.date, {month: 'short', day: 'numeric'}) + ', ' + cancelledText(day.reason);
  }
  const offYears = (id) => Object.keys(RESULTS.cancelled[id] || {}).filter((of) => calledOff(id, of));

  if (!race) {  // The newest results: the last race of the newest year
    const wanted = RESULTS.view === 'standings'
      ? choices.filter((link) => isSeries(link.dataset.race)) : choices;
    const newest = Math.max(...wanted.map((link) => years[link.dataset.race][0] || 0));
    race = wanted.map((link) => link.dataset.race)
      .filter((id) => years[id].includes(newest)).pop();
  }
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
  const known = [...new Set([...Object.values(years), choices.flatMap((link) =>
    offYears(link.dataset.race).map(Number))].flat())].sort((a, b) => b - a);
  if (year !== 'All' && !known.includes(Number(year))) year = await newestYear();
  year = String(year);
  // Without a race of its own, the page opens on the series' latest one
  if (!RESULTS.race && view === 'races' && year !== 'All' && !address.searchParams.has('course')) {
    const run = ((await season(year)).schedule || []).filter((day) => day.published && !day.cancelled);
    if (run.length) course = run.pop().course;
  }

  const select = get('year');
  select.append(new Option('All years', 'All'), ...known.map((y) => new Option(y, y)));
  select.value = year;

  /* ── What the table shows ── */

  // main columns show on phones. The rest are in small print under the name
  const place = (key, title) => ({key, title, kind: 'place', main: true, number: true});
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

  /* Every finish, oldest year first, with its gender place and the runner's
     number of finishes by then. */
  function readFinishes(all) {
    const results = [], finishes = {};
    Object.keys(all).sort().forEach((of) => {
      const genders = {};
      all[of].map((row) => ({
        ...row, year: Number(of), place: Number(row.place), age: Number(row.age) || ''
      })).sort((a, b) => a.place - b.place).forEach((row) => {
        row.name = ((row.first || '') + ' ' + (row.last || '')).trim();
        // person is only there to tell apart two people with the same name
        row.runner = row.name.toLowerCase() + ' ' + (row.person || 0);
        row.genderPlace = genders[row.gender] = (genders[row.gender] || 0) + 1;
        row.finishNumber = finishes[row.runner] = (finishes[row.runner] || 0) + 1;
        row.seconds = seconds(row.time);
        results.push(row);
      });
    });
    return results;
  }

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

  const value = (row, column) => row[column.key] ?? '';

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
    table.replaceChildren();
    table.classList.toggle('wide', view === 'standings');
    const head = make('tr');
    columns.forEach((column) => {
      const cell = make('th', undefined, classOf(column));
      const button = make('button', column.title);
      button.type = 'button';
      cell.scope = 'col';
      const on = sorted && sorted.column === column;
      if (on) cell.setAttribute('aria-sort', sorted.down ? 'descending' : 'ascending');
      button.addEventListener('click', () => {
        // Points are best from the top
        const points = /Total|Bonus|points/.test(column.key);
        sorted = {column, down: on ? !sorted.down : points};
        drawTable();
      });
      cell.append(button);
      head.append(cell);
    });
    const body = make('tbody');
    shown.slice(0, limit).forEach((row) => {
      const line = make('tr');
      columns.forEach((column) => {
        const cell = make('td', value(row, column), classOf(column));
        if (column.kind === 'name' && view !== 'standings') cell.append(small(row));
        line.append(cell);
      });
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
    ['download', 'copy', 'print'].forEach((id) => { get(id).disabled = !shown.length; });
  }

  function classOf(column) {
    return [column.kind, column.number ? 'n' : '', column.main ? '' : 'minor']
      .filter(Boolean).join(' ');
  }

  /* On a phone, what doesn't fit in the table goes under the name. */
  function small(row) {
    return make('small', columns.filter((c) => !c.main && value(row, c) !== '')
      .map((c) => ({
        age: 'Age ' + row.age, gender: row.gender,
        genderPlace: 'Place in gender ' + row.genderPlace,
        gender_place: 'Place in gender ' + row.gender_place,
        points: row.points + ' points',
        finishNumber: 'Finish #' + row.finishNumber
      })[c.key] || value(row, c)).join(', '));
  }

  function summary() {
    if (view === 'standings' && year === 'All') {
      return 'Standings are for one year at a time. Choose a year.';
    }
    if (!rows.length) {
      const off = calledOff(race, year);
      if (off) return year + ', ' + off;
      const about = [year === 'All' ? '' : year, title(false)].filter(Boolean).join(' ');
      return 'No results for ' + about + '.';
    }
    const mixed = year === 'All' || (view === 'races' && course === 'All');
    let [one, many] = view === 'finishers'
      ? ['finisher', 'finishers'] : ['person', 'runners and volunteers'];
    if (mixed) [one, many] = ['result', 'results'];
    else if (gender !== 'All') [one, many] = GENDERS[gender];
    return shown.length.toLocaleString('en-US') + ' '
      + (shown.length === 1 ? one : many);
  }

  function title(full = true) {
    const name = NAMES[race];
    if (view === 'races' && course !== 'All') return full ? course + ' results' : course;
    if (!full) return name;
    return name + (view === 'standings' ? ' standings' : ' results');
  }

  function drawChoices() {
    get('all-finishers').textContent = title();
    choices.forEach((link) => {
      const id = link.dataset.race;
      const has = year === 'All' ? !isSeries(id)
        : years[id].includes(Number(year)) || calledOff(id, year);
      const to = new URL(link.href);
      to.searchParams.set('year', year);
      if (gender !== 'All') to.searchParams.set('gender', gender);
      link.classList.toggle('on', id === race);
      if (id === race) link.setAttribute('aria-current', 'true');
      if (has) {
        link.href = to.pathname + to.search;
        link.removeAttribute('aria-disabled');
        link.removeAttribute('title');
      } else {
        link.setAttribute('aria-disabled', 'true');
        link.title = year === 'All'
          ? 'Series results are for one year at a time'
          : 'No ' + NAMES[id] + ' results for ' + year;
      }
    });
    document.querySelectorAll('#gender-choice button').forEach((button) => {
      const on = button.dataset.gender === gender;
      button.classList.toggle('on', on);
      button.setAttribute('aria-pressed', on);
    });
    drawSeason();
  }

  /* A series' standings, and each race that counts toward them. */
  function drawSeason() {
    get('season').hidden = !schedule.length;
    const list = document.querySelector('.season-races');
    list.replaceChildren();
    const add = (name, note, link, here) => {
      const item = make('li');
      const inside = make(link ? 'a' : 'span', name);
      if (link) {
        const to = new URLSearchParams({year});
        if (link.course) to.set('course', link.course);
        if (gender !== 'All') to.set('gender', gender);
        inside.href = link.page + race + '?' + to;
      }
      if (here) inside.setAttribute('aria-current', 'page');
      inside.append(make('small', note));
      item.append(inside);
      list.append(item);
    };
    add('Standings', 'Whole series', {page: '/standings/'}, view === 'standings');
    schedule.forEach((day) => {
      const when = dayOf(day.date.slice(0, 10), {month: 'short', day: 'numeric'});
      if (day.cancelled) add(day.course, when + ', ' + cancelledText(day.cancel_reason));
      else if (!day.published) add(day.course, when);
      else {
        add(day.course, when, {page: '/results/', course: day.course},
          view === 'races' && course === day.course);
      }
    });
    add('All races', 'Every result', {page: '/results/', course: 'All'},
      view === 'races' && course === 'All');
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
    drawChoices();
    drawTable();
  }

  /* ── Course records, past champions, and the clubs ── */

  function drawSmall(name, titles, lines) {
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
    lines.forEach((cells) => {
      const line = make('tr');
      cells.forEach((cell) => {
        const item = make('td', Array.isArray(cell) ? cell[0] : cell);
        if (Array.isArray(cell) || titles[line.cells.length] === 'Name') item.className = 'who';
        if (Array.isArray(cell)) item.append(make('small', cell[1]));
        line.append(item);
      });
      // A year without a race has only one thing to say
      if (cells.length < titles.length) {
        line.lastChild.colSpan = titles.length - cells.length + 1;
        line.lastChild.className = 'off';
      }
      body.append(line);
    });
    table.append(top, body);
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
      ).map((row) => (row ? [row.name, row.time + ' (' + row.year + ')'] : ''))]));
    const held = [...new Set([...events.map((row) => row.year), ...offYears(race).map(Number)])]
      .sort((a, b) => a - b);
    drawSmall('champions', ['Year', 'Men', 'Women', 'Nonbinary'],
      held.map((of) => calledOff(race, of) ? [of, calledOff(race, of)] : [of, ...best(
        events.filter((row) => row.year === of),
        (row, found) => row.place < found.place
      ).map((row) => (row ? [row.name, row.time] : ''))]));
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
        last.name, count + ' (' + first.year + ' - ' + last.year + ')'
      ]));
  }

  /* ── Choosing ── */

  select.addEventListener('change', () => {
    year = select.value;
    remember();
    show();
  });
  get('gender-choice').addEventListener('click', (e) => {
    if (!e.target.dataset.gender) return;
    gender = e.target.dataset.gender;
    limit = AT_FIRST;
    remember();
    drawChoices();
    drawTable();
  });
  get('race-choice').addEventListener('click', (e) => {
    if (e.target.getAttribute('aria-disabled')) e.preventDefault();
  });
  get('filters').addEventListener('submit', (e) => e.preventDefault());
  get('search').addEventListener('input', () => { limit = AT_FIRST; drawTable(); });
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
