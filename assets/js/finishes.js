---
---
/* What the results pages, the runners' pages, and the page that finds them all
 * need, so that a time, a place, or who's who can't differ between them.
 */
const FINISHES = (function () {
  // From _data/runner-pages.yml
  const SHOW = {{ site.data.runner-pages.show | default: false | jsonify }};
  const WITHOUT = {{ site.data.runner-pages.without | jsonify }} || [];
  const without = new Set(WITHOUT.map((name) => String(name).trim().toLowerCase()));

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

  /* "25 Jul 2026" */
  function dated(day) {
    return [{day: 'numeric'}, {month: 'short'}, {year: 'numeric'}]
      .map((part) => dayOf(day.slice(0, 10), part)).join(' ');
  }

  /* Who a result belongs to. person is only there to tell apart two people
     with the same name. */
  const runnerOf = (name, person) => name.toLowerCase() + ' ' + (person || 0);

  /* Every finish of Curnow or Voyageur, oldest year first, with its gender
     place and the runner's number of finishes by then. */
  function readFinishes(all) {
    const results = [], finishes = {};
    Object.keys(all).sort().forEach((of) => {
      const genders = {};
      all[of].map((row) => ({
        ...row, year: Number(of), place: Number(row.place), age: Number(row.age) || ''
      })).sort((a, b) => a.place - b.place).forEach((row) => {
        row.name = ((row.first || '') + ' ' + (row.last || '')).trim();
        row.runner = runnerOf(row.name, row.person);
        row.genderPlace = genders[row.gender] = (genders[row.gender] || 0) + 1;
        row.finishNumber = finishes[row.runner] = (finishes[row.runner] || 0) + 1;
        row.seconds = seconds(row.time);
        results.push(row);
      });
    });
    return results;
  }

  /* A runner's page, or nothing if they don't have one. The name goes after a
     #, which browsers keep to themselves, so it's never sent to anyone. */
  function runnerPage(races, name, person) {
    if (!SHOW || !name || without.has(name.trim().toLowerCase())) return '';
    const who = new URLSearchParams({name});
    if (Number(person)) who.set('person', person);
    return '/runner/' + races + '#' + who;
  }

  /* ── Everyone's results, for the runners' pages ── */

  const NAMES = {curnow: 'Curnow', voyageur: 'Voyageur'};
  const ABOUT = {'curnow-voyageur': 'Curnow and Voyageur', series: 'Spring and Fall Series'};

  async function read(path, built) {
    const reply = await fetch(path + '?v=' + built);
    if (!reply.ok) throw new Error(path + ': ' + reply.status);
    return reply.json();
  }

  async function readJuly({built, dates}) {
    const races = Object.keys(NAMES);
    const files = await Promise.all(races.map((race) => read('/results/' + race + '.json', built)));
    return files.flatMap((file, i) => readFinishes(file).map((row) => ({
      runner: row.runner, name: row.name, person: row.person, year: row.year, place: row.place,
      among: row.gender + row.genderPlace, time: row.time, volunteer: false,
      day: (dates[races[i]] || {})[row.year] || '',
      race: NAMES[races[i]], page: '/results/' + races[i] + '?year=' + row.year
    })));
  }

  async function readSeries({built}) {
    const all = await Promise.all(['spring-series', 'fall-series'].map(async (series) => {
      const years = await read('/results/' + series + '/years.json', built);
      const files = await Promise.all(years.map((year) => read('/results/' + series + '/' + year + '.json', built)));
      return files.flatMap((file, i) => file.results.map((row) => ({
        runner: runnerOf(row.name), name: row.name, year: years[i],
        place: row.volunteer ? '' : row.place, among: row.volunteer ? '' : row.gender + row.gender_place,
        time: row.volunteer ? 'Volunteered' : clock(row.time), volunteer: Boolean(row.volunteer),
        day: row.date.slice(0, 10), race: row.course,
        page: '/results/' + series + '?' + new URLSearchParams({year: years[i], course: row.course})
      })));
    }));
    return all.flat();
  }

  /* Every result of everyone in those races, newest first. page has when the
     site was built, and the days Curnow and Voyageur were run. */
  async function readRunners(races, page) {
    const rows = await (races === 'series' ? readSeries(page) : readJuly(page));
    // A few early races' days aren't known
    const when = (row) => row.day || row.year + '-07';
    return rows.sort((a, b) => (when(a) < when(b) ? 1 : when(a) > when(b) ? -1 : 0));
  }

  const plural = (number, one, many) => number.toLocaleString('en-US') + '\u00a0' + (number === 1 ? one : many);

  /* "Curnow and Voyageur, 2006 to 2018: 12 finishes" */
  function sumUp(races, rows) {
    const years = rows.map((row) => row.year);
    const first = Math.min(...years), last = Math.max(...years);
    const ran = rows.filter((row) => !row.volunteer).length, helped = rows.length - ran;
    const parts = [
      ran ? plural(ran, 'finish', 'finishes') : '',
      helped ? 'volunteered at ' + plural(helped, 'race', 'races') : ''
    ];
    return ABOUT[races] + ', ' + first + (last > first ? ' to ' + last : '') + ': '
      + parts.filter(Boolean).join(' and ');
  }

  return {ABOUT, clock, dated, runnerOf, readFinishes, runnerPage, readRunners, sumUp};
})();
