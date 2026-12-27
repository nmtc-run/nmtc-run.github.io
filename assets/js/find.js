/* The search box at the top of every page. It looks through /find.json, which
 * it reads the first time someone uses it.
 */
(function () {
  var box = document.getElementById('find');
  var open = box.querySelector('.find-open');
  var words = document.getElementById('find-words');
  var list = document.getElementById('find-list');
  var none = box.querySelector('.find-none');
  var SHOWN = 8;
  var things = null, reading = null, at = -1;
  box.hidden = false;

  function plain(text) {
    return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f’'.,]/g, '');
  }

  function read() {
    reading = reading || fetch('/find.json?v=' + BUILT).then(function (reply) {
      if (!reply.ok) throw new Error(reply.status);
      return reply.json();
    }).then(function (all) {
      things = all.map(function (thing) {
        thing.title = plain(thing.t);
        thing.all = thing.title + ' ' + plain(thing.k + ' ' + thing.w + ' ' + (thing.y || ''));
        return thing;
      });
      look();
    }).catch(function (error) {
      reading = null;  // Try again at the next letter
      console.error('Search could not start', error);
    });
  }

  function shut() {
    list.hidden = true;
    none.hidden = true;
    at = -1;
    words.setAttribute('aria-expanded', 'false');
    words.removeAttribute('aria-activedescendant');
  }

  function look() {
    var wanted = plain(words.value).split(/\s+/).filter(Boolean);
    shut();
    if (!things || !wanted.length) return;
    // Every word has to be there. The start of a title counts the most
    var found = things.map(function (thing, i) {
      var sum = 0;
      var fits = wanted.every(function (word) {
        var start = (' ' + thing.title).indexOf(' ' + word);
        if (start === 0) sum += 5;
        else if (start > 0) sum += 3;
        else if ((' ' + thing.all).indexOf(' ' + word) >= 0) sum += 1;
        else return false;
        return true;
      });
      return fits ? {thing: thing, sum: sum, i: i} : null;
    }).filter(Boolean).sort(function (a, b) {
      return b.sum - a.sum || a.i - b.i;
    }).slice(0, SHOWN);
    list.replaceChildren.apply(list, found.map(function (one, i) {
      var item = document.createElement('li');
      var link = document.createElement('a');
      var kind = document.createElement('small');
      item.id = 'find-' + i;
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', 'false');
      // Results open on the latest year, unless one was typed
      var year = wanted.find(function (word) {
        return one.thing.y && one.thing.y.split(' ').indexOf(word) >= 0;
      });
      link.href = one.thing.u + (year ? '?year=' + year : '');
      link.tabIndex = -1;
      link.textContent = one.thing.t + (year ? ', ' + year : '');
      kind.textContent = one.thing.k;
      link.append(kind);
      item.append(link);
      return item;
    }));
    list.hidden = !found.length;
    none.hidden = Boolean(found.length);
    none.textContent = 'Nothing found.\nTry a race, a course, or a year.';
    words.setAttribute('aria-expanded', String(Boolean(found.length)));
  }

  function point(to) {
    var items = list.children;
    if (list.hidden || !items.length) return;
    if (items[at]) items[at].setAttribute('aria-selected', 'false');
    at = (to + items.length) % items.length;
    items[at].setAttribute('aria-selected', 'true');
    words.setAttribute('aria-activedescendant', items[at].id);
  }

  function showBox(on) {  // On a phone, it's behind the button
    box.classList.toggle('open', on);
    open.setAttribute('aria-expanded', on);
    if (on) words.focus(); else shut();
  }

  words.addEventListener('focus', function () { read(); look(); });
  words.addEventListener('input', function () { read(); look(); });
  words.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); point(at + 1); }
    if (e.key === 'ArrowUp') { e.preventDefault(); point(at < 0 ? -1 : at - 1); }
    if (e.key === 'Enter') {
      var item = list.children[Math.max(at, 0)];
      if (item && !list.hidden) item.firstChild.click();
    }
    if (e.key === 'Escape') {
      if (list.hidden && none.hidden) { showBox(false); open.focus(); }
      shut();
    }
  });
  open.addEventListener('click', function () {
    showBox(!box.classList.contains('open'));
  });
  // Command+K on a Mac, Ctrl+K elsewhere. A shortcut that someone has set up
  // for their computer or browser gets the keys first, so it still works.
  var mac = /Mac|iPhone|iPad/.test(navigator.platform);
  document.addEventListener('keydown', function (e) {
    var held = mac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
    if (e.defaultPrevented || !held || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'k') return;
    e.preventDefault();
    showBox(true);
    words.select();
  });
  document.addEventListener('click', function (e) {
    if (!box.contains(e.target)) showBox(false);
  });
  box.addEventListener('focusout', function (e) {
    if (e.relatedTarget && !box.contains(e.relatedTarget)) shut();
  });

  // On a phone, the strip slides over to show the page that's open
  var strip = document.querySelector('.strip div');
  var current = strip && strip.querySelector('[aria-current]');
  if (current) {
    strip.scrollLeft = current.offsetLeft
      - (strip.clientWidth - current.offsetWidth) / 2;
  }

  // Escape closes a menu that the mouse or keyboard opened
  document.addEventListener('keydown', function (e) {
    var menu = document.querySelector('.main');
    if (e.key === 'Escape') menu.classList.add('closed');
  });
  ['pointermove', 'focusin'].forEach(function (kind) {
    document.querySelector('.main').addEventListener(kind, function (e) {
      if (e.target.classList.contains('tab')) this.classList.remove('closed');
    });
  });
})();
