# Redesign of nmtc.run: handoff notes

Written December 26, 2026, for a new Claude session on another computer. Read all of it before changing anything. This folder starts with an underscore so Jekyll never publishes it. Delete it before going live. The repository is public, so keep private details out of these notes.

## Where things stand

- There are two designs. The first, with a gray sidebar, is on the branch `redesign`. The owner then asked for a fresh start, and chose this one: a map at the top of every race page, a bar of three menus, and the "Birch" colors. It's on `redesign-map`, which started from `redesign`.
- The live site is built from `main` only, so nothing on either branch is live.
- All pages are built: home, Spring, Fall, Curnow, Voyageur, 17 course pages and their list, results, standings, every text page, and a new menu page for phones, `/crew`.

## Rules from the owner

- Commit, push, and go live only when the owner explicitly says so, each time.
- Never delete large sections of code unless asked. Make the smallest reasonable change.
- Use the Oxford comma in lists of three or more, everywhere. Use plain language.
- Buttons and settings must say clearly what they do. The deciding button goes in the lower right corner.
- Nearly all of the old site's text must carry over. No web address may change, including section links such as `/voyageur#aid-stations`.
- This site is public. Never publish emails, phone numbers, private notes, or runners who did not finish or start. GPX files never keep times or heart rates.
- Ask before downloading files.

## Design decisions already made

- Flat color, no gradients, no runner silhouettes, no western themes, and no state outlines. Rubik for the headings, always in capitals, and Libre Franklin for the rest. (Bowlby One was too cute, and National Park had rounded ends.)
- Birch: pale land and pale water, so that the routes, the dark headings, and the next race stand out. The colors are at the top of `site.css`.
- Each season has one color, for its cards and its routes: green for Spring, blue for Curnow, red for Voyageur, and amber for Fall. Courses without a race are gray.
- Every map opens on the topo view, which this site draws itself. A Layers button opens a menu of Topo view, Satellite view, and Street view, and the photos and streets load only when chosen. The home page has only the topo view, to keep it simple.
- Drawn race icons were tried and rejected. Don't bring them up again unless the owner does.
- Series pages have a table where each row ends with two buttons: Google Maps and Details. Details opens the course page. Every course has a page, even with no race scheduled.
- The owner chose the menus: Races (the four races, with dates), Results (race results, series standings, Fennessey Awards, and photos), and Crew (volunteer, donate, sponsors, and legends). The footer has the same, plus All courses, an NMTC group (about, contact, registration policy, and race rules), and a small button for each of the two Facebook pages. The owner dislikes "club" and "take part" as menu names.
- All courses is like the home page: every course on one map, with a table below it that includes each one's last race.
- The page you're on has a thick line under its name in the menus, not a background color. The home page has none selected. Race opens `/race`.
- On `/race`, the top of each race's box is its elevation, drawn by `races.js` from `cover` or `ridge` in `_data/shapes`, all to one scale. Racertron's own shape files leave out Curnow's and Voyageur's elevation, so if either route changes, its box gets a plain line until that's added.
- On a course's page, `course.js` draws its elevation over the bottom of the map in the race's color. The race ends to the left of the map's buttons, so the buttons keep the same spot on every course, and the line runs level from there. If it would cross the map's credit, all of it moves up.
- `_data/july-dates.yml` has the days Curnow and Voyageur were run, for the table of race results. Their results have only years, so add each year's date once it's over.
- Results are one page: year, then race, then gender. `/results` opens on the latest race.
- On a phone, the menus are three tabs at the bottom, and the home page goes map, races, and then headline.
- It all goes live at once.

## Run the preview

Needs Git, Ruby 3.2 (3.2.0 was used here), and Bundler 2.5.6. From the repository folder:

    bundle install
    LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8 bundle exec jekyll serve --port 4004 -d /tmp/nmtc-map

Then open http://localhost:4004. It rebuilds in a few seconds after each change, and wipes anything else put in the output folder.

## Where things are

| What | Files |
|---|---|
| All styles | `assets/site.css` |
| Page frame | `_layouts/default.html`, `_includes/head.html`, `nav.html`, `strip.html`, `page-head.html`, `foot.html`, `race-links.html`, `_data/menu.yml` |
| Search | `pages/find.json` (the list), `assets/js/find.js` |
| Home | `_layouts/home.html`, `assets/js/home.js` |
| Our races | `pages/race.md`, `_includes/races.html`, `assets/js/races.js`, `_data/july-dates.yml` |
| Menu page for phones | `pages/crew.md`, `_layouts/group.html` |
| Topo maps | `assets/topo/*.json`, and `band.svg` behind the plain titles |
| Elevation and routes | `_data/shapes/*.yml` (`line` is the route on the home and list maps) |
| Next race and dates | `assets/js/calendar.js` (sets `window.NEXT_RACE`) |
| Series pages | `_layouts/series.html`, `assets/js/series.js` |
| Curnow and Voyageur | `_layouts/event.html`, `assets/js/race.js` |
| Course pages | `pages/courses/`, `pages/courses.md`, `_layouts/course.html`, `courses.html`, `assets/js/course.js`, `assets/js/courses.js` (each course's last race, from the results), `_includes/course-buttons.html` |
| Changed courses | `_data/course-changes.yml` (Spirit Mountain's times start in 2026) |
| Every map | `assets/js/route-map.js` (the views, fitting a route, and placing names) |
| Results and standings | `_layouts/results.html`, `assets/js/results.js` |
| Original large photos | `img/_originals/` (not published) |

Plain CSS and plain JavaScript only. Jekyll runs on GitHub Pages, so custom plugins don't work.

An `exclude:` list in `_config.yml` replaces the defaults and publishes `node_modules`. Use a folder name with an underscore instead.

## Helper scripts in this folder

- `shapes.py` writes `_data/shapes/*.yml`. `elevations/` saves it from looking elevations up again.
- `elevations.py <folder>` gets the elevations for the topo maps from the USGS, and `topo.py <folder>` draws them into `assets/topo`. Run both after a course's route changes. The USGS service often fails, so run the first one again until it has every map.
- `compare.py` compares an old and a new build: missing words, links, section addresses, and broken links. Build `main` into `<folder>/old` and this branch into `<folder>/new`, then run it on `<folder>`.
- `expect.py` works out fastest times and past races independently, to check course pages.
- `favicon-source.svg` and `touch-icon-source.svg` are the drawings behind the browser and phone icons.

## Already checked

- Compared with the `redesign` branch, no page, section link, or paragraph is missing, and there are no broken links. Only labels such as "Distance" went, where the fact now stands alone.
- Fastest times and past races on all 17 course pages match `expect.py`. Results row counts match for the years sampled: 2026, 2025, and 2019.
- No sideways scrolling at 320, 375, 390, 768, 861, 1024, 1360, and 1920 pixels wide.
- Not tested: sending the Contact form, because it sends a real message. Real phones, and Safari.

## Known and already told to the owner

- Billings Drive's route measures 4.06 km, but the course is listed as 7.
- Series results go back only to 2025.
- Satellite photos get blurry up close, and their colors differ between strips.

## Before going live

1. Release the Racertron version that writes `_data/shapes/{id}.yml` for new or changed routes and `pages/courses/{id}.md` for new or renamed courses. It does so only once `_layouts/course.html` is on `main`, so keep that file's name. The first publish after going live catches up on earlier changes. A course with no file in `assets/topo` still gets the area's topo map, just less detailed.
2. Merge the latest `main`, since Racertron may have published to it, and check again.
3. With the owner told, remove the old files nothing uses: `_sass/`, `assets/main.scss`, the three Inter files in `assets/fonts/`, `_includes/header.html`, `footer.html`, `results-menu.html`, `results-seriesSchedule.html`, `_layouts/sandbox-logos.html`, `results-event.html`, `series-results.html`, `series-standings.html`, `default-wide.html`, `_data/menu-items.yml`, `footer-items.yml`, and `sandbox-logos.yml`. Confirm each is unused first.
4. Delete this folder.
5. Go live only when the owner says so.
