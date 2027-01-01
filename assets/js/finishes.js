---
---
/* What the results pages and the runners' pages both need, so that a time,
 * a place, or who's who can't differ between them.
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

  return {clock, seconds, runnerOf, readFinishes, runnerPage};
})();
