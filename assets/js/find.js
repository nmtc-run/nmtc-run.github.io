/* The search box at the top of every page. It looks through /find.json, which
 * it reads the first time someone uses it. On a phone, it's at the top of the
 * menu, which this opens and closes.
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

  // The menu on a phone. Nothing under it can be reached while it's open
  var phone = window.matchMedia('(max-width: 860px)');
  var before = 0;  // How far down the page was
  function showMenu(on) {
    if (on === box.classList.contains('open')) return;
    if (on) { before = window.scrollY; barWas = barIs; showBar(''); window.scrollTo(0, 0); }
    box.classList.toggle('open', on);
    document.documentElement.classList.toggle('menu-open', on);
    open.setAttribute('aria-expanded', on);
    document.querySelectorAll('.skip, main, .foot').forEach(function (part) {
      part.inert = on;
    });
    if (!on) {
      words.value = '';
      shut();
      window.scrollTo(0, before);
      showBar(barWas);
      last = before;
    }
  }

  /* Partway down a page, a phone's bar is off the screen, and scrolling up
     brings it back. It's '' at the top of the page, 'off', or 'back'. */
  var barIs = '', barWas = '', last = window.scrollY, jumping = 0;
  function showBar(how) {
    barIs = how;
    document.documentElement.classList.toggle('bar-off', how !== '');
    document.documentElement.classList.toggle('bar-back', how === 'back');
  }
  function moveBar() {
    if (box.classList.contains('open')) return;
    // An iPhone's page bounces past its ends, which isn't scrolling up
    var end = document.documentElement.scrollHeight - window.innerHeight;
    var y = Math.max(0, Math.min(window.scrollY, end)), moved = y - last;
    if (!phone.matches || !y) { last = y; showBar(''); return; }
    if (barIs === '' && y < 90) { last = y; return; }  // It's still in view
    if (Date.now() < jumping) { last = y; showBar('off'); return; }
    if (barIs === '') showBar('off');
    if (Math.abs(moved) < 6) return;
    last = y;
    showBar(moved < 0 ? 'back' : 'off');
  }
  window.addEventListener('scroll', moveBar, {passive: true});
  // Going to a section isn't scrolling up, and the bar would cover its heading
  document.addEventListener('click', function (e) {
    var link = e.target.closest('a[href*="#"]');
    if (link && link.pathname === window.location.pathname) jumping = Date.now() + 800;
  });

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
      if (!list.hidden || !none.hidden) { e.stopPropagation(); shut(); }
    }
  });
  open.addEventListener('click', function () {
    showMenu(!box.classList.contains('open'));
  });
  // Command+K on a Mac, Ctrl+K elsewhere. A shortcut that someone has set up
  // for their computer or browser gets the keys first, so it still works.
  var mac = /Mac|iPhone|iPad/.test(navigator.platform);
  document.addEventListener('keydown', function (e) {
    var held = mac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
    if (e.defaultPrevented || !held || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'k') return;
    e.preventDefault();
    if (phone.matches) showMenu(true);
    words.focus();
    words.select();
  });
  document.addEventListener('click', function (e) {
    if (!box.contains(e.target)) shut();
  });
  // It's shut when someone comes back to the page, or turns the phone
  window.addEventListener('pagehide', function () { showMenu(false); });
  phone.addEventListener('change', function () { showMenu(false); });
  box.addEventListener('focusout', function (e) {
    if (e.relatedTarget && !box.contains(e.relatedTarget)) shut();
  });

  /* ── The strip under a page's title ── */

  var strip = document.querySelector('.strip div');
  var current = strip && strip.querySelector('[aria-current]');

  // When it's too narrow for everything in it, a button takes its place, named
  // for the page or section that's open. It has a menu of them all. A series'
  // standings stay beside it, and the button is "Races" while they're open
  var bar = strip && strip.parentNode;
  var menu = document.getElementById('others'), others = document.getElementById('others-list');

  function name() {
    var stays = strip.querySelector('.stays');
    // Above the first of a page's own sections
    if (!current && strip.querySelector('a[href^="#"]')) {
      menu.querySelector('b').textContent = 'Jump to section';
      menu.removeAttribute('aria-label');
      return;
    }
    var link = current && current !== stays ? current : strip.firstElementChild;
    if (!link) return;
    var words = link === stays ? 'Races' : link.firstChild.textContent;  // Without its date
    menu.querySelector('b').textContent = words;
    menu.setAttribute('aria-label', bar.getAttribute('aria-label') + ': ' + words);
  }
  function fold() {
    bar.classList.remove('folded');
    bar.classList.toggle('folded', strip.scrollWidth > strip.clientWidth);
    if (!bar.classList.contains('folded')) showOthers(false);
  }
  function showOthers(on) {
    if (on) {
      others.replaceChildren.apply(others, Array.from(strip.children).filter(function (item) {
        return !item.offsetWidth;
      }).map(function (item) {
        var line = document.createElement('li'), copy = item.cloneNode(true);
        // The bar's own link also underlines the section it goes to
        if (item.hash) copy.addEventListener('click', function (e) { e.preventDefault(); item.click(); });
        line.append(copy);
        return line;
      }));
    }
    others.hidden = !on;
    menu.setAttribute('aria-expanded', on);
    // Under its button, unless that would run it off the page
    if (on) others.style.left = Math.min(menu.offsetLeft, bar.clientWidth - others.offsetWidth - 12) + 'px';
  }
  if (strip) {
    document.addEventListener('click', function (e) {
      showOthers(menu.contains(e.target) && others.hidden);
    });
    bar.addEventListener('focusout', function (e) {
      if (e.relatedTarget && !e.relatedTarget.closest('#others, #others-list')) showOthers(false);
    });
    bar.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || others.hidden) return;
      showOthers(false);
      menu.focus();
    });
    name();
    fold();
    window.addEventListener('resize', fold);
    // On results, results.js fills in a season, and shows or hides the filter button
    new MutationObserver(function () {
      current = strip.querySelector('[aria-current]');
      name();
      fold();
    }).observe(strip, {childList: true});
    var filter = document.getElementById('filter');
    if (filter) new MutationObserver(fold).observe(filter, {attributeFilter: ['hidden']});
    document.fonts.ready.then(fold);  // The names' widths change with the font
  }

  // Where it has the page's sections, it underlines the one at the top
  var parts = !strip ? [] : Array.from(strip.querySelectorAll('a[href^="#"]')).map(function (link) {
    return {link: link, at: document.getElementById(link.hash.slice(1))};
  }).filter(function (part) { return part.at; });
  var held = 0;  // Until when a click decides, as the page jumps

  function mark(link) {
    if (link === current) return;
    if (current) current.removeAttribute('aria-current');
    if (link) link.setAttribute('aria-current', 'location');
    current = link;
    name();
    // The menu may be open as the page scrolls
    others.querySelectorAll('a').forEach(function (copy) {
      if (link && copy.hash === link.hash) copy.setAttribute('aria-current', 'location');
      else copy.removeAttribute('aria-current');
    });
  }
  function markPart() {
    if (Date.now() < held || box.classList.contains('open')) return;
    var place = bar.getBoundingClientRect(), line = place.bottom + 40;
    if (place.top > 90) { mark(null); return; }  // It's still under the title
    var left = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
    // The last sections may never reach the top. Near the end of the page, the
    // line comes down to meet them
    var short = parts[parts.length - 1].at.getBoundingClientRect().top - left - line;
    if (short > 0) line += (short + 1) * Math.max(0, 1 - left / (short * 1.5));
    mark(parts.reduce(function (found, part) {
      return part.at.getBoundingClientRect().top <= line ? part.link : found;
    }, null));
  }
  if (parts.length) {
    strip.addEventListener('click', function (e) {
      var link = e.target.closest('a');
      if (!link) return;
      held = Date.now() + 200;
      mark(link);
    });
    window.addEventListener('scroll', markPart, {passive: true});
    window.addEventListener('resize', markPart);
    markPart();
  }

  // Escape closes a menu that the mouse or keyboard opened
  document.addEventListener('keydown', function (e) {
    var menu = document.querySelector('.main');
    if (e.key !== 'Escape') return;
    menu.classList.add('closed');
    if (box.classList.contains('open')) { showMenu(false); open.focus(); }
  });
  ['pointermove', 'focusin'].forEach(function (kind) {
    document.querySelector('.main').addEventListener(kind, function (e) {
      if (e.target.classList.contains('tab')) this.classList.remove('closed');
    });
  });
})();
