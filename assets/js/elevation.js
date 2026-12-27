/* Races' elevations as one line with a dot for each race, or for each aid
 * station. The home page and Our Races both draw it.
 */

/* A course's elevation in feet, evenly spaced from start to finish. */
function feetOf(course) {
  if (!course || !course.line || !course.low) return null;
  var tops = course.line.split(' ').slice(1, -1).map(function (point) {
    return Number(point.split(',')[1]);
  });
  var high = Math.min.apply(null, tops), low = Math.max.apply(null, tops);
  return tops.map(function (top) {
    return course.low + (low - top) / ((low - high) || 1) * (course.high - course.low);
  });
}

/* Joins courses, each {name, at, km, feet}, end to end. The gap between two of
 * them is a share of the whole line. It returns the feet at any spot on the
 * line, and its dots. A race's dot is at its start, and its `to` is its finish.
 * Spots go from 0, the first start, to 1, the last finish.
 */
function joinCourses(courses, stops, gap) {
  var room = 1 - gap * (courses.length - 1), from = 0;
  var km = courses.reduce(function (sum, one) { return sum + one.km; }, 0);
  var parts = courses.map(function (one) {
    var part = {from: from, to: from + room * one.km / km, feet: one.feet};
    from = part.to + gap;
    return part;
  });
  var last = parts[parts.length - 1];

  function feetAt(along) {
    var i = parts.findIndex(function (part) { return along <= part.to; });
    if (i < 0) return last.feet[last.feet.length - 1];
    var part = parts[i];
    if (along >= part.from) {
      var place = (along - part.from) / (part.to - part.from) * (part.feet.length - 1);
      var n = Math.min(Math.floor(place), part.feet.length - 2);
      return part.feet[n] + (part.feet[n + 1] - part.feet[n]) * (place - n);
    }
    if (!i) return part.feet[0];
    // An easy slope from one race's finish to the next one's start
    var before = parts[i - 1], ease = (along - before.to) / (part.from - before.to);
    ease = (1 - Math.cos(Math.PI * ease)) / 2;
    var finish = before.feet[before.feet.length - 1];
    return finish + (part.feet[0] - finish) * ease;
  }

  var finish = stops.length && stops[stops.length - 1].miles;
  return {
    feetAt: feetAt,
    dots: stops.length ? stops.map(function (stop) {
      return {along: stop.miles / finish, name: stop.name, at: stop.miles + ' mi'};
    }) : courses.map(function (one, i) {
      return {along: parts[i].from, to: parts[i].to, before: one.before, name: one.name, at: one.at,
              course: one};
    })
  };
}

/* Rounds off a line's corners. */
function smooth(heights) {
  for (var round = 0; round < 3; round++) {
    heights = heights.map(function (height, i) {
      return ((i ? heights[i - 1] : height) + height * 2
        + (i < heights.length - 1 ? heights[i + 1] : height)) / 4;
    });
  }
  return heights;
}

function addSvg(parent, name, set) {
  var item = document.createElementNS('http://www.w3.org/2000/svg', name);
  Object.keys(set).forEach(function (key) { item.setAttribute(key, set[key]); });
  return parent.appendChild(item);
}

/* What a dot is, while the mouse is near it or after a tap on it. frame holds
 * the tooltip. A plan is {drawing, dots, inset}, and each dot is {x, y, circle,
 * before, name, at}, where only the name is bold. The inset is how near the tooltip can be to the drawing's sides.
 */
var DOT_REACH = 20;  // In pixels
function dotTips(frame) {
  var tip = document.createElement('div'), shown = null;
  tip.className = 'races-tip';
  tip.hidden = true;
  frame.append(tip);

  function dotAt(plan, event) {
    var box = plan.drawing.getBoundingClientRect();
    function away(dot) {
      return Math.hypot(box.left + dot.x - event.clientX, box.top + dot.y - event.clientY);
    }
    var near = plan.dots.slice().sort(function (a, b) { return away(a) - away(b); })[0];
    return near && away(near) <= DOT_REACH ? near : null;
  }

  function tell(plan, dot) {
    if (dot === shown) return;
    if (shown) shown.circle.classList.remove('on');
    shown = dot;
    tip.hidden = !dot;
    if (!dot) return;
    dot.circle.classList.add('on');
    var name = document.createElement('b');
    name.textContent = dot.name;
    tip.replaceChildren(dot.before || '', name, dot.at);
    var box = plan.drawing.getBoundingClientRect(), around = frame.getBoundingClientRect();
    var inset = plan.inset || 0;
    var left = Math.max(inset, Math.min(dot.x - tip.offsetWidth / 2,
                                        box.width - inset - tip.offsetWidth));
    tip.style.left = box.left - around.left + left + 'px';
    tip.style.top = box.top - around.top + dot.y - tip.offsetHeight - 13 + 'px';
  }

  return {dotAt: dotAt, tell: tell};
}
