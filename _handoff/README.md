# Redesign of nmtc.run: handoff notes

Written December 26, 2026, for a new Claude session on another computer. Read all of it before changing anything. This folder starts with an underscore so Jekyll never publishes it. Delete it before going live. The repository is public, so keep private details out of these notes.

## Where things stand

- There are two designs. The first, with a gray sidebar, is on the branch `redesign`. The owner then asked for a fresh start, and chose this one: a map at the top of every race page, a bar of three menus, and the "Birch" land and water. It's on `redesign-map`, which started from `redesign`.
- The live site is built from `main` only, so nothing on either branch is live.
- All pages are built: home, Spring, Fall, Curnow, Voyageur, 17 course pages and their list, results, standings, every text page, and a new page for the Crew menu, `/crew`.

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
- Three corner sizes, named at the top of `site.css`. `--round-big` (10px) is for anything that holds other things: the bar, the home page's race buttons, the Next race and Latest results buttons, menus, cards, and photos. `--round` (7px) is for anything pressed or typed in. `--round-small` (4px) is for little things in a line of text. The home page's buttons also share the bar's faint edge. Light buttons are white with that edge on gray, and gray with no edge on white. The owner chose this over a dark gray outline, which is only for boxes to type in, joined choices, and small icon buttons.
- Birch: pale land and pale water, so that the routes, the dark headings, and the next race stand out. The colors are at the top of `site.css`.
- Each race has one color, for its cards and its routes, set in `_data/event-data.yml`: turquoise for Spring, orange for Curnow, wine for Voyageur, and aster purple for Fall. The first three come from a woodcut of a sunset over the lake. July's two races are warm, and the two series are cool. Courses without a race are gray.
- Black is for the most important buttons, and other buttons are gray or white. A race's facts are plain words in two columns (`.facts`), so that only buttons look like buttons. The next race is a pale tint of its race's color.
- Every map opens on the topo view, which this site draws itself. A Layers button opens a menu of Topo view, Satellite view, and Street view, and the photos and streets load only when chosen. The home page has only the topo view, to keep it simple.
- Drawn race icons were tried and rejected. Don't bring them up again unless the owner does.
- On the series pages and All courses, a click anywhere in a table's row opens the course's page, and each row ends with a small Google Maps button. Every course has a page, even with no race scheduled.
- A course's main button is Driving directions until its latest race has results, or when none is scheduled. Then `course.js` replaces it with Results. On Curnow's and Voyageur's pages, registration and Volunteer give way to Results once the year's results are in `_data`, or if the race is cancelled.
- The owner chose the menus: Races (the four races, with dates), Results (race results, series standings, Fennessey Awards, and photos), and Crew (volunteer, donate, sponsors, and legends). The footer has the same, plus All courses, an NMTC group (about, contact, registration policy, and race rules), and a small button for each of the two Facebook pages. The owner dislikes "club" and "take part" as menu names.
- All courses is like the home page: every course on one map, with a table below it that includes each one's last race.
- The page you're on has a thick line under its name in the menus, not a background color. The home page has none selected. Race opens `/race`.
- On `/race`, the top of each race's box is its elevation, drawn by `races.js` from `cover` or `ridge` in `_data/shapes`, all to one scale. Racertron's own shape files leave out Curnow's and Voyageur's elevation, so if either route changes, its box gets a plain line until that's added.
- On a course's page, `course.js` draws its elevation over the bottom of the map in the race's color. The race ends to the left of the map's buttons, so the buttons keep the same spot on every course, and the line runs level from there. The satellite and street views have a credit in the corner. If the line would cross it, all of it moves up. The topo view has no credit: its elevations are from the USGS, which asks for one, but doesn't require it. The street view's is required.
- Curnow's and Voyageur's pages do the same, but `race.js` takes the elevation from the race's `.gpx` file and adds a dot for each aid station. Point at a dot, or tap it on a phone, for the station's name. Clicking or tapping it zooms the map to the station. Point at, tap, or swipe along the rest of the line for its elevation and mile. The separate elevation chart is gone, and old links to `#elevation-profile` open the map. `drawRidge()` in `route-map.js` does the drawing for both.
- The Spring and Fall pages' top panels, and their cards on `/race`, show the series' introduction from Racertron (`intro` in `_data/series-*.yml`). `{races}` in it becomes the number of races. It should stay to two sentences or so. What's new goes above the schedule, and each other fact has one section, in `_includes/series-details.md`.
- The home page's four cards are in `_data/home-cards.yml`, which Racertron edits under Home page cards. `{series_races}` in a card's text becomes the number of Spring and Fall races, in words. The whole card goes to the link at the end of its text. The photos are in `_layouts/home.html`, chosen by each card's `id`, so an `id` can't change. `_includes/count-in-words.html` fills in the number, for the cards and for the series' introductions.
- The year in `/race`'s title is the year of the races in its tables. The website adds it, so it isn't in `pages/race.md`.
- `_data/july-dates.yml` has the days Curnow and Voyageur were run, for the table of race results. Racertron keeps it, and adds each new year when its results are imported.
- Racertron writes `_data/july-cancelled.yml` only when a year of Curnow or Voyageur has been cancelled, so everything works without it. A series race has `cancelled: true` and `cancel_reason` in its schedule. Both show as "Cancelled: wildfire smoke", or only "Cancelled". `cancelled.html` and `cancelledText()` in `calendar.js` write that.
- The two tables on `/race` read as one year's schedule, earliest race first: the races with results, and then the ones to come. Once the next year's schedule is out, the results table is hidden.
- Results are one page for each race and series. A series' results without a race named open on its latest race. `/results` and `/standings` only send people on to the newest ones (`_layouts/latest.html`), and the menu, the search box, and the home page link straight there. `_includes/latest.html` works out the newest from the published files on every build, so nothing needs updating by hand. The text of `pages/results.md` no longer shows, and Racertron no longer keeps that page. The top matches the home page: the four race buttons in their colors, and on a phone, a panel in the race's color with the title, year, date, and number of runners. The bar under it has a series' standings and races, or Curnow's and Voyageur's sections. When they don't all fit, a button with an arrow takes their place, named for the race or section that's open, and opens a menu of them all (`fold()` in `find.js`). A series' Standings stay beside it, and the button is "Races" while they're open. Of those two, the one that's open has its name underlined in the race's color, which the owner chose over filling it. A button on its own has no underline. The filter button in that bar shows the search box and the gender choice. It's filled with the race's color while either leaves someone out. The year list has only the chosen race's years. It's beside the race buttons and as tall as them, or in the panel when the page is 620px wide or less. Download, Copy, and Print are under the table, as quiet links.
- Every results table is 700px wide, like the text on the site, and shows at least 97 of 100 names in full from 621px up. Standings need the whole page. Gender and place among that gender are one GP column, such as W3 for the third woman. Download and Copy keep them apart, for sorting in a spreadsheet.
- In All races, the race is in small print under each runner's name, on any screen. Download and Copy have it as a column.
- The digits in tables are Libre Franklin's own, each given the same width, since the font has no such digits. `_handoff/figures.py` makes them (`assets/fonts/franklin-figures-*.woff2`). If this folder is deleted, keep that script.
- On a phone, Spring's and Fall's results and standings have no small print under the names, apart from which race or year it is when several are mixed. Curnow's and Voyageur's have the age, or the year when every year is mixed, and the number of finishes there, instead of in columns. On any screen, every year of either opens with the fastest time first. A row of the standings opens to show the points from each race, and course records and past champions show one gender at a time. Past champions are newest first. They and the mileage clubs show 10 at first.
- Every dot on a map is the same size, and matches the elevation's dots. Once a map with routes is zoomed, a button with a route on it shows all of them again, and the title's card, 60% white until then, turns solid white and stays that way. `routeMap()` in `route-map.js` does both.
- The series pages have the home page's elevation, too. On a phone, every page's elevation is on the map, as on a computer. `mapRidge()` in `elevation.js` draws it for both, from `_includes/season.html` and `_includes/hills.html`.
- The home page's map shows Spring, Curnow, Voyageur, or Fall, one at a time, and opens on whichever has the next race. The four buttons are under the headline, and `home.js` makes them as wide as it. Along the bottom is the elevation of the races shown, with a dot for each race or aid station, as on `/race`. Both pages draw it with `elevation.js`. Point anywhere on a series race's part, or just above it, for its name and date, which stay at its first dot, or near an aid station's dot for its name. Elsewhere on Curnow or Voyageur, nothing shows, unlike on their own pages: the owner wanted it less busy. Swiping along it does the same on a phone. The map marks the same spot. A click opens the race's page. At first, a series has the next race's tooltip open, or its first race's, and Curnow and Voyageur have none. A tooltip then stays until another one opens.
- The topo maps name the cities and Lake Superior, except on a phone, where they crowd the races' own names. Upright tablets keep them. All Courses has no names at all on a phone until it's zoomed.
- The menu under a race's or series' title underlines the section at the top of the window. `markPart()` in `find.js` does it. When the menu doesn't fit, one button takes its place, with an arrow and the name of that section, or of the first one at the top of the page. It opens a list of them all, and the current one is gray. The arrow, rather than three lines, keeps it apart from the site's own menu. About, Contact, Registration policy, and Race rules have the same button, with the page's name. `strip-menu.html` has the button, and `fold()` in `find.js` shows it. It looks like the year list, on a bar that's always gray then. Curnow's and Voyageur's menus start with Overview, so that the button names what comes right under it.
- On an iPhone, the space behind the clock is the land's color, like the maps under it. Safari takes it from the body, so on a phone the body is `--land` and `.frame` is white. A page's own menu is `--land` on a phone, too, because Safari takes its color instead while it's held at the top.
- On a phone, the bar has Spring's, Curnow's, Voyageur's, or Fall's own logo in place of NMTC's, on a pale tint of its race's color, on the race and series pages and the courses in a series this year (`_includes/page-name.html`). The logos are drawn in `_includes/race-logo.html`. Spring's and Fall's say SPRING SERIES and FALL SERIES. They're sized by height (`--logo`), so that their letters are all the same size, whatever their length. A logo goes to the home page, except that on a course's page, its word goes to its series. Results have a Results logo, and the Spring and Fall standings have a Standings logo, both on gray. Other pages have NMTC's, on white. Every logo is black.
- On a phone, the button in the bar opens a menu that covers the page: the search box, and then the same links as the foot of the page, without All courses. Both lists come from `_includes/menu-links.html`. `find.js` opens and closes it. The page under it is hidden while it's open, so that an iPhone's edges take the menu's color. There's no bar along the bottom anymore. Partway down a page, the bar slides back in with any scrolling up, and a page's own menu moves down under it. That's `moveBar()` in `find.js`. The bar's color is `--land` then, with the white card drawn over it, because Safari colors the clock's space from it.
- The home page starts with the Next race and Latest results buttons, over the headline. They're stacked, or side by side on a wide phone or an upright tablet, and are two lines each: the date beside the label, and then the race's name. The owner wanted them no taller than that. For a series race, each has a right part, which goes to its series or its series' standings. The owner had the list of races under it removed. A link under the four buttons opens the page of the races shown. On a phone, it's a full-width panel in their color under the elevation instead. A phone's order is the four buttons, floating on the map right under the bar, then the elevation, the panel, the headline, and the Next race and Latest results buttons. The latest results and standings are at the bottom of the page, over its foot.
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
| Crew menu's page | `pages/crew.md`, `_layouts/group.html` |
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
- Not tested: sending the Contact form, because it sends a real message. Android phones, and Safari on a Mac. Safari was tried only in Xcode's iPhone simulator.

## Known and already told to the owner

- Billings Drive's route measures 4.06 km, but the course is listed as 5.
- Series results go back only to 2025.
- Satellite photos get blurry up close, and their colors differ between strips.

## Before going live

1. Release the Racertron version that writes `_data/shapes/{id}.yml` for new or changed routes and `pages/courses/{id}.md` for new or renamed courses. It does so only once `_layouts/course.html` is on `main`, so keep that file's name. The first publish after going live catches up on earlier changes. A course with no file in `assets/topo` still gets the area's topo map, just less detailed.
2. Merge the latest `main`, since Racertron may have published to it, and check again.
3. With the owner told, remove the old files nothing uses: `_sass/`, `assets/main.scss`, the three Inter files in `assets/fonts/`, `_includes/header.html`, `footer.html`, `results-menu.html`, `results-seriesSchedule.html`, `_layouts/sandbox-logos.html`, `results-event.html`, `series-results.html`, `series-standings.html`, `default-wide.html`, `_data/menu-items.yml`, `footer-items.yml`, and `sandbox-logos.yml`. Confirm each is unused first.
4. Delete this folder.
5. Go live only when the owner says so.
