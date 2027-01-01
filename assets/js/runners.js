/* Finds a runner's page by name, from everyone in the results. */
(function () {
  const {ABOUT, readRunners, runnerPage, sumUp} = FINISHES;
  const SHOWN = 50;
  const who = document.getElementById('who');
  const count = document.getElementById('count');
  const list = document.getElementById('found');
  let runners = null;

  /* Accents, capitals, and punctuation don't matter, and either half of a
     double last name can be found. */
  function plain(text) {
    return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u2019'.,]/g, '').replace(/-/g, ' ');
  }

  async function readAll() {
    const all = await Promise.all(Object.keys(ABOUT).map(async (races) => {
      const people = new Map();
      (await readRunners(races, RUNNERS)).forEach((row) => {
        if (!people.has(row.runner)) people.set(row.runner, []);
        people.get(row.runner).push(row);
      });
      return [...people.values()].map((rows) => ({
        name: rows[0].name, plain: ' ' + plain(rows[0].name),
        page: runnerPage(races, rows[0].name, rows[0].person), about: sumUp(races, rows)
      }));
    }));
    runners = all.flat().filter((runner) => runner.page)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  function look() {
    const words = plain(who.value).split(/\s+/).filter(Boolean);
    list.replaceChildren();
    count.textContent = '';
    if (!runners || !words.length) return;
    const found = runners.filter((runner) => words.every((word) => runner.plain.includes(' ' + word)));
    const many = found.length.toLocaleString('en-US');
    count.textContent = !found.length ? 'No runners match. Try fewer letters.'
      : found.length > SHOWN ? 'The first ' + SHOWN + ' of ' + many + '. Type more of the name to see fewer.'
        : many + (found.length === 1 ? ' match' : ' matches');
    list.append(...found.slice(0, SHOWN).map((runner) => {
      const item = document.createElement('li'), link = document.createElement('a');
      const name = document.createElement('b'), about = document.createElement('small');
      name.textContent = runner.name;
      about.textContent = runner.about;
      link.href = runner.page;
      link.append(name, about);
      item.append(link);
      return item;
    }));
  }

  who.addEventListener('input', look);
  // So that the Back button returns to the same names
  list.addEventListener('click', () => window.history.replaceState({who: who.value}, ''));
  if (window.history.state && window.history.state.who) who.value = window.history.state.who;
  who.focus();
  readAll().then(look).catch((error) => {
    console.error(error);
    count.textContent = 'The results didn\u2019t load. Reload the page to try again.';
  });
})();
