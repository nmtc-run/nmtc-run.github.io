---
---
{%- comment -%} Every race this year, in order, from the schedules in _data {%- endcomment -%}
/* The next race.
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
  {race: {{ event.series | jsonify }}, season: {{ event.series | jsonify }}, series: {{ event.slug | jsonify }}, name: {{ name | jsonify }},
   page: {% if course_page %}{{ course_page.url | jsonify }}{% else %}{{ event.page | jsonify }}{% endif %}, date: '{{ race.date | date: "%Y-%m-%d" }}', time: {{ race.time | append: "" | jsonify }},
   distance: {{ kilometers | jsonify }}, rain: {{ race.course | jsonify }} === 'rain-date', cancelled: {{ race.cancelled | default: false | jsonify }}, reason: {{ race.cancel_reason | jsonify }}},
    {%- endfor -%}
  {%- else -%}
    {%- include race-facts.html race=event.race %}
  {race: {{ event.race | jsonify }}, season: {{ event.race | jsonify }}, series: '', name: {{ event.slug | jsonify }},
   page: {{ event.page | jsonify }}, date: '{{ race_page.date | date: "%Y-%m-%d" }}', time: {{ race_first.first_runner | append: "" | jsonify }},
   distance: {{ race_page.distance | jsonify }}, rain: false, cancelled: {% if race_off %}true{% else %}false{% endif %}, reason: {{ race_off.reason | jsonify }}},
  {%- endif -%}
{%- endfor %}
];

var TODAY = new Intl.DateTimeFormat('en-CA', {
  timeZone: RACE_ZONE, year: 'numeric', month: '2-digit', day: '2-digit'
}).format(new Date());

/* "2027-09-08" as "Wed, Sept 8", or however options say. */
function dayOf(date, options) {
  options = Object.assign({timeZone: 'UTC'}, options || {
    weekday: 'short', month: 'short', day: 'numeric'
  });
  return new Intl.DateTimeFormat('en-US', options)
    .format(new Date(date + 'T12:00:00Z')).replace(/\bSep\b/, 'Sept');
}

/* "Cancelled: wildfire smoke", or only "Cancelled" when no reason is given. */
function cancelledText(reason) {
  return 'Cancelled' + (reason ? ': ' + reason : '');
}

/* Whether a day on the schedule has a race: a rain date does only once
   another race in its series has been cancelled. */
function isOn(day) {
  return !day.cancelled && (!day.rain || CALENDAR.some(function (other) {
    return other.race === day.race && other.cancelled;
  }));
}

/* Whether one of a season's races, from season.html, is the next race of all. */
function isNext(race) {
  var next = window.NEXT_RACE;
  return Boolean(next) && next.date === race.date && next.name === race.name;
}

(function () {
  var race = CALENDAR.find(function (day) { return day.date >= TODAY && isOn(day); });
  if (!race) return;  // The year is over, and the next isn't scheduled
  var start = minutesOf(race.time);
  race.clock = start === null ? '' : asClock(start);
  window.NEXT_RACE = race;
})();

/* A name too long for its table ends in "...". Pointing at it shows all of it. */
document.addEventListener('mouseover', function (event) {
  var cell = event.target.closest && event.target.closest('td.name, .who, .calendar th[scope=row]');
  if (!cell) return;
  if (cell.scrollWidth > cell.clientWidth) {
    cell.title = (cell.querySelector('.open') || cell.firstChild).textContent;
  } else cell.removeAttribute('title');
});
