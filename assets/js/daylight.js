/* Sunset on race day, and the pace that beats it.
 *
 * The method is NOAA's, and the same as Racertron's (app/services/daylight.py):
 * https://gml.noaa.gov/grad/solcalc/solareqns.PDF
 */
var RACE_ZONE = 'America/Chicago';

/* When the sun sets, to the minute, or null where it doesn't.
 * day is "2027-09-08". */
function sunset(day, latitude, longitude) {
  var midnight = Date.parse(day + 'T00:00:00Z');
  var newYear = Date.parse(day.slice(0, 4) + '-01-01T00:00:00Z');
  var angle = 2 * Math.PI / 365 * ((midnight - newYear) / 864e5 + 0.75);
  // Minutes that solar noon runs ahead of or behind the clock
  var equationOfTime = 229.18 * (
    0.000075 + 0.001868 * Math.cos(angle) - 0.032077 * Math.sin(angle)
    - 0.014615 * Math.cos(2 * angle) - 0.040849 * Math.sin(2 * angle)
  );
  var declination = 0.006918
    - 0.399912 * Math.cos(angle) + 0.070257 * Math.sin(angle)
    - 0.006758 * Math.cos(2 * angle) + 0.000907 * Math.sin(2 * angle)
    - 0.002697 * Math.cos(3 * angle) + 0.00148 * Math.sin(3 * angle);
  var lat = latitude * Math.PI / 180;
  // 90.833: the sun's edge at the horizon, bent into view by the air
  var cosine = Math.cos(90.833 * Math.PI / 180)
    / (Math.cos(lat) * Math.cos(declination))
    - Math.tan(lat) * Math.tan(declination);
  if (!(cosine >= -1 && cosine <= 1)) return null;
  var hourAngle = Math.acos(cosine) * 180 / Math.PI;
  var minutes = 720 - 4 * (longitude - hourAngle) - equationOfTime;
  return new Date(midnight + Math.round(minutes) * 6e4);
}

/* A start time, in minutes after midnight, from "6:00 PM", "6 pm", or
 * "18:00". Without quotes in the file, 18:00 arrives as 1080 or 1080.0. */
function minutesOf(time) {
  if (/^\d{3,4}(\.0)?$/.test(time)) return Number(time);
  var parts = /^(\d{1,2})(?::(\d\d))?([AP]M)?$/.exec(
    String(time).toUpperCase().replace(/[\s.]/g, '')
  );
  if (!parts) return null;
  var hours = Number(parts[1]);
  if (parts[3]) hours = hours % 12 + (parts[3] === 'PM' ? 12 : 0);
  return hours * 60 + Number(parts[2] || 0);
}

/* A clock time in Duluth, in minutes after midnight. */
function localMinutes(when) {
  var parts = new Intl.DateTimeFormat('en-US', {
    timeZone: RACE_ZONE, hour: 'numeric', minute: 'numeric', hourCycle: 'h23'
  }).formatToParts(when);
  function part(type) {
    return Number(parts.find(function (p) { return p.type === type; }).value);
  }
  return part('hour') * 60 + part('minute');
}

function asClock(minutes) {
  var hours = Math.floor(minutes / 60);
  return (hours % 12 || 12) + ':' + String(minutes % 60).padStart(2, '0')
    + (hours < 12 ? ' AM' : ' PM');
}

/* 140 minutes is "2:20", and 1851 seconds is "30:51". */
function asLength(amount) {
  return Math.floor(amount / 60) + ':' + String(amount % 60).padStart(2, '0');
}

/* A race's daylight, ready to show, or null if there's too little to go on.
 * start is in minutes after midnight. */
function daylight(day, start, latitude, longitude, km) {
  var sets = sunset(day, latitude, longitude);
  if (!sets || start === null) return null;
  var light = localMinutes(sets) - start;
  return {
    sunset: asClock(localMinutes(sets)),
    timeToDark: light > 0 ? asLength(light) : null,
    minPace: light > 0 && km
      ? asLength(Math.round(light * 60 / (km / 1.609344))) : null
  };
}
