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
  {race: {{ event.series | jsonify }}, season: {{ event.series | jsonify }}, series: {{ event.slug | jsonify }}, name: {{ name | jsonify }},
   page: {% if course_page %}{{ course_page.url | jsonify }}{% else %}{{ event.page | jsonify }}{% endif %}, date: '{{ race.date | date: "%Y-%m-%d" }}', time: {{ race.time | append: "" | jsonify }},
   distance: {{ kilometers | jsonify }}, rain: {{ race.course | jsonify }} === 'rain-date', cancelled: {{ race.cancelled | default: false | jsonify }}},
    {%- endfor -%}
  {%- else -%}
    {%- include race-facts.html race=event.race %}
  {race: {{ event.race | jsonify }}, season: 'july', series: '', name: {{ event.slug | jsonify }},
   page: {{ event.page | jsonify }}, date: '{{ race_page.date | date: "%Y-%m-%d" }}', time: {{ race_first.first_runner | append: "" | jsonify }},
   distance: {{ race_page.distance | jsonify }}, rain: false, cancelled: false},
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

(function () {
  /* A race's next date. A rain date counts once a race in its series has been
     cancelled. Without a race, the next of them all. */
  function next(race) {
    return CALENDAR.find(function (day) {
      return (!race || day.race === race) && day.date >= TODAY
        && !day.cancelled && (!day.rain || CALENDAR.some(function (other) {
          return other.race === day.race && other.cancelled;
        }));
    });
  }

  document.querySelectorAll('[data-when]').forEach(function (item) {
    var race = next(item.dataset.when);
    if (race) {
      item.textContent = dayOf(race.date, {month: 'short', day: 'numeric'});
    }
  });

  var race = next();
  if (!race) return;  // The year is over, and the next isn't scheduled
  var start = minutesOf(race.time);
  race.clock = start === null ? '' : asClock(start);
  window.NEXT_RACE = race;
})();
