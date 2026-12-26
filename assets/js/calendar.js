---
---
{%- comment -%} Every race this year, in order, from the schedules in _data {%- endcomment -%}
/* The next race, and each race's next date.
 *
 * It's worked out in the visitor's browser, because GitHub rebuilds the site
 * only when a file changes, and "next" can't wait for that.
 */
var CALENDAR = [
{%- for event in site.data.event-data -%}
  {%- if event.series -%}
    {%- assign file = "series-" | append: event.series -%}
    {%- assign races = site.data[file].races | sort: "date" -%}
    {%- for race in races -%}
      {%- assign course = site.data.courses | where: "id", race.course | first -%}
      {%- assign course_page = nil -%}
      {%- if course -%}{%- assign course_page = site.pages | where: "course", course.id | first -%}{%- endif -%}
      {%- capture kilometers -%}{% if course.distance_km %}{% include km.html km=course.distance_km %} km{% endif %}{%- endcapture -%}
      {%- assign name = course.name | default: "TBD" -%}
      {%- if race.course == "rain-date" -%}{%- assign name = "Rain date" -%}{%- endif %}
  {race: {{ event.series | jsonify }}, series: {{ event.slug | jsonify }}, name: {{ name | jsonify }},
   page: {% if course_page %}{{ course_page.url | jsonify }}{% else %}{{ event.page | jsonify }}{% endif %}, date: '{{ race.date | date: "%Y-%m-%d" }}', time: {{ race.time | append: "" | jsonify }},
   distance: {{ kilometers | jsonify }}, rain: {{ race.course | jsonify }} === 'rain-date', cancelled: {{ race.cancelled | default: false | jsonify }},
   color: {{ course.map_color | default: "#646464" | jsonify }}, tile: {{ site.data.shapes[course.id].tile | default: "" | jsonify }}},
    {%- endfor -%}
  {%- else -%}
    {%- include race-facts.html race=event.race %}
  {race: {{ event.race | jsonify }}, series: '', name: {{ event.slug | jsonify }},
   page: {{ event.page | jsonify }}, date: '{{ race_page.date | date: "%Y-%m-%d" }}', time: {{ race_first.first_runner | append: "" | jsonify }},
   distance: {{ race_page.distance | jsonify }}, rain: false, cancelled: false,
   color: {{ event.color | jsonify }}, tile: {{ site.data.shapes[event.tile].tile | jsonify }}},
  {%- endif -%}
{%- endfor %}
];

(function () {
  var today = new Intl.DateTimeFormat('en-CA', {
    timeZone: RACE_ZONE, year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(new Date());

  /* A race's next date. A rain date counts once a race in its series has been
     cancelled. Without a race, the next of them all. */
  function next(race) {
    return CALENDAR.find(function (day) {
      return (!race || day.race === race) && day.date >= today
        && !day.cancelled && (!day.rain || CALENDAR.some(function (other) {
          return other.race === day.race && other.cancelled;
        }));
    });
  }

  function dayOf(race, options) {
    options.timeZone = 'UTC';
    var parts = {};
    new Intl.DateTimeFormat('en-US', options).formatToParts(
      new Date(race.date + 'T12:00:00Z')
    ).forEach(function (part) { parts[part.type] = part.value; });
    return [parts.weekday, parts.day, parts.month].filter(Boolean).join(' ');
  }

  function drawTile(race) {
    var draw = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(draw, 'svg');
    svg.setAttribute('class', 'tile');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('aria-hidden', 'true');
    var back = document.createElementNS(draw, 'rect');
    back.setAttribute('width', 100);
    back.setAttribute('height', 100);
    back.setAttribute('rx', 6);
    back.setAttribute('fill', race.color);
    var route = document.createElementNS(draw, 'path');
    route.setAttribute('d', race.tile);
    svg.append(back, route);
    return svg;
  }

  document.querySelectorAll('[data-when]').forEach(function (item) {
    var race = next(item.dataset.when);
    if (race) item.textContent = dayOf(race, {day: 'numeric', month: 'short'});
  });

  var race = next();
  if (!race) return;  // The year is over, and the next isn't scheduled
  window.NEXT_RACE = race;
  var start = minutesOf(race.time);
  var day = race.date === today
    ? 'Today' : dayOf(race, {weekday: 'short', day: 'numeric', month: 'short'});
  var time = start === null ? '' : asClock(start);

  var button = document.querySelector('.next-button');
  var label = document.createElement('span');
  var when = document.createElement('small');
  var name = document.createElement('b');
  when.textContent = 'Next race: ' + day;
  name.textContent = race.name;
  label.append(when, name);
  button.replaceChildren(drawTile(race), label);
  button.href = race.page;

  var link = document.querySelector('.next-link');
  link.textContent = 'Next race';
  link.href = race.page;

  // The home page has more room
  window.showNextRace = function (box) {
    box.prepend(drawTile(race));
    box.querySelector('h2').textContent = race.name;
    box.querySelector('p').textContent = [
      day, time, race.distance, race.series ? race.series + ', free' : ''
    ].filter(Boolean).join(' • ');
    var more = box.querySelector('a');
    more.href = race.page;
    more.textContent = race.series ? 'See this race' : 'See the race';
    box.hidden = false;
  };
})();
