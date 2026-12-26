# Redesign of nmtc.run: handoff notes

Written December 26, 2026, for a new Claude session on another computer. Read all of it before changing anything. This folder starts with an underscore so Jekyll never publishes it. Delete it before going live. The repository is public, so keep private details out of these notes.

## Where things stand

- The redesign is on the branch `redesign`, which started from `main` at `b49ede4`. The live site is built from `main` only, so nothing on this branch is live.
- All pages are built: home, Spring, Fall, Curnow, Voyageur, 17 course pages and their list, results, standings, and every text page.
- The last finished request was black-and-white streets as the default on every map, with a connected toggle to satellite view: "Sat. | St. view" and "Sat. view | St.".
- Nothing is half done. The next step is whatever the owner asks for, or the "Before going live" list.

## Rules from the owner

- Commit, push, and go live only when the owner explicitly says so, each time.
- Never delete large sections of code unless asked. Make the smallest reasonable change.
- Use the Oxford comma in lists of three or more, everywhere. Use plain language.
- Buttons and settings must say clearly what they do. The deciding button goes in the lower right corner.
- Nearly all of the old site's text must carry over. No web address may change, including section links such as `/voyageur#aid-stations`.
- This site is public. Never publish emails, phone numbers, private notes, or runners who did not finish or start. GPX files never keep times or heart rates.
- Ask before downloading files.

## Design decisions already made

- Inspired by the new logo: a bit modern, a bit organic. Flat color, no gradients, no runner silhouettes, no western themes, and no state outlines.
- The "Calmer" version: Rubik 600 headings, Inter for the rest, straight edges, and no tree frame.
- Light gray sidebar on desktop, and a menu button on phones. Black was rejected as too black.
- Race pages open with color and the route, then a photo.
- Drawn race icons (bear, waves, skis, lighthouse, leaf, and ski jump) were tried and rejected. Tiles show course routes. The owner is not sold on routes as the race icon either, but has not chosen a replacement. Don't bring it up again unless they do.
- Series pages lead with a map and a table. Each row ends with two buttons: Google Maps and Details. Details opens the course page.
- Every course has a page, even with no race scheduled.
- Results are one page: year, then race, then gender.
- The next race shows on the home page and at the top of the sidebar.
- It all goes live at once.

## Run the preview

Needs Git, Ruby 3.2 (3.2.0 was used here), and Bundler 2.5.6. From the repository folder:

    bundle install
    LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 bundle exec jekyll serve --port 4003 -d /tmp/nmtc-redesign

Then open http://localhost:4003. It rebuilds in a few seconds after each change, and wipes anything else put in the output folder.

## Where things are

| What | Files |
|---|---|
| All styles | `assets/site.css` |
| Page frame | `_layouts/default.html`, `_includes/head.html`, `sidebar.html`, `page-head.html`, `_data/menu.yml` |
| Tiles and elevation | `_includes/tile.html`, `ridge.html`, `_data/shapes/*.yml`, `_data/cover-colors.yml` |
| Next race and dates | `assets/js/calendar.js` (sets `window.NEXT_RACE`) |
| Series pages | `_layouts/series.html`, `assets/js/series.js` |
| Curnow and Voyageur | `_layouts/event.html`, `assets/js/race.js` |
| Course pages | `pages/courses/`, `pages/courses.md`, `_layouts/course.html`, `courses.html`, `assets/js/course.js`, `_includes/course-buttons.html` |
| Changed courses | `_data/course-changes.yml` (Spirit Mountain's times start in 2026) |
| Every map | `assets/js/route-map.js` (USGS photos, enlarged past zoom 16) |
| Results and standings | `_layouts/results.html`, `assets/js/results.js` |
| Original large photos | `img/_originals/` (not published) |

Plain CSS and plain JavaScript only. Jekyll runs on GitHub Pages, so custom plugins don't work.

An `exclude:` list in `_config.yml` replaces the defaults and publishes `node_modules`. Use a folder name with an underscore instead.

## Helper scripts in this folder

- `shapes.py` writes `_data/shapes/*.yml`. `elevations/` saves it from looking elevations up again.
- `compare.py` compares an old and a new build: missing words, links, section addresses, and broken links. Build `main` into `<folder>/old` and `redesign` into `<folder>/new`, then run it on `<folder>`.
- `expect.py` works out fastest times and past races independently, to check course pages.
- `favicon-source.svg` and `touch-icon-source.svg` are the drawings behind the browser and phone icons.

## Already checked

- All 73 old pages, old files, and 39 redirects are present, with no broken links.
- All 77 years of results (11,009 finishes) match the old site in row count and winner.
- Fastest times and past races on all 17 course pages match `expect.py`.
- No sideways scrolling at 320, 390, 768, 1024, 1360, and 1920 pixels wide.
- Not tested: sending the Contact form, because it sends a real message.

## Known and already told to the owner

- Billings Drive's route measures 4.06 km, but the course is listed as 7.
- Series results go back only to 2025.
- Satellite photos get blurry up close, and their colors differ between strips.

## Before going live

1. Ask permission to download the Rubik 600 font (19 KB, open license) into `assets/fonts/`. Until then `_includes/head.html` loads it from jsDelivr.
2. Update Racertron, the owner's private app that publishes this site, so that it writes `_data/shapes/{id}.yml` for new or changed routes, and creates `pages/courses/{id}.md` for new courses. That work belongs in the Racertron repository.
3. Merge the latest `main`, since Racertron may have published to it, and check again.
4. With the owner told, remove the old files nothing uses: `_sass/`, `assets/main.scss`, `_includes/header.html`, `footer.html`, `results-menu.html`, `results-seriesSchedule.html`, `_layouts/sandbox-logos.html`, `results-event.html`, `series-results.html`, `series-standings.html`, `default-wide.html`, `_data/menu-items.yml`, `footer-items.yml`, and `sandbox-logos.yml`. Confirm each is unused first.
5. Delete this folder.
6. Go live only when the owner says so.
