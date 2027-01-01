/* One runner's results, newest first.
 *
 * The address says who, such as /runner/curnow-voyageur#name=Sam+Example, and
 * has person=2 for the second of two people with the same name. A name shows
 * only if it's in the results, never straight from the address.
 */
(function () {
  const {ABOUT, dated, runnerOf, runnerPage, readRunners, sumUp} = FINISHES;
  const get = (id) => document.getElementById(id);
  let reading = null;

  function make(tag, text, name) {
    const item = document.createElement(tag);
    if (text !== undefined) item.textContent = text;
    if (name) item.className = name;
    return item;
  }

  function draw(rows) {
    const table = get('results');
    const head = make('tr');
    [['Date', '', 'minor'], ['Race', '', 'name'], ['Place', 'P', 'place n'],
      ['GP', 'GP', 'among'], ['Time', '', 'n']].forEach(([title, short, kind]) => {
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
      const date = row.day ? dated(row.day) : String(row.year);
      const race = make('td', undefined, 'name');
      const link = make('a', row.race);
      link.href = row.page;
      race.append(make('span', rows[0].name + ' - ', 'whose'), link, make('small', date, 'phone-only'));
      line.append(make('td', date, 'minor'), race, make('td', row.place, 'place n'),
        make('td', row.among, 'among'), make('td', row.time, 'n'));
      // A click anywhere in the row opens the race, and text can still be selected
      line.addEventListener('click', (e) => {
        if (e.target.closest('a') || String(window.getSelection())) return;
        if (e.metaKey || e.ctrlKey) window.open(link.href, '_blank');
        else link.click();
      });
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
        reading = reading || readRunners(RUNNER.races, RUNNER);
        const wanted = runnerOf(name, Number(person));
        rows = (await reading).filter((row) => row.runner === wanted);
      } catch (error) {
        console.error(error);
        reading = null;
        trouble = true;
      }
    }
    get('runner').textContent = rows.length ? rows[0].name : RUNNER.title;
    document.title = (rows.length ? rows[0].name : RUNNER.title) + ' - NMTC';
    get('count').textContent = rows.length ? sumUp(RUNNER.races, rows) : ABOUT[RUNNER.races];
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
