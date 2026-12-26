/* The map on the series pages, and on Curnow's and Voyageur's. */

function pinIcon(color) {
  return L.divIcon({
    className: 'map-pin', iconSize: [24, 32], iconAnchor: [12, 32],
    tooltipAnchor: [0, -30],
    html: '<svg viewBox="0 0 384 512" aria-hidden="true"><path fill="'
      + color + '" stroke="#fff" stroke-width="24" d="M384 192c0 87.4-117 '
      + '243-168.3 307.2c-12.3 15.3-35.1 15.3-47.4 0C117 435 0 279.4 0 '
      + '192C0 86 86 0 192 0S384 86 384 192z"/>'
      + '<circle cx="192" cy="192" r="64" fill="#fff"/></svg>'
  });
}

/* A route's lines and named places, from its GPX file. */
function readRoute(text) {
  var gpx = new DOMParser().parseFromString(text, 'application/xml');
  function at(point) {
    var place = [Number(point.getAttribute('lat')),
                 Number(point.getAttribute('lon'))];
    var height = point.getElementsByTagName('ele')[0];
    if (height) place.push(Number(height.textContent));  // In meters
    return place;
  }
  return {
    lines: Array.from(gpx.getElementsByTagName('trkseg')).map(
      function (line) {
        return Array.from(line.getElementsByTagName('trkpt')).map(at);
      }
    ),
    places: Array.from(gpx.getElementsByTagName('wpt')).map(
      function (place) {
        return {name: place.textContent.trim(), at: at(place)};
      }
    )
  };
}

/* A map without anything on it yet. */
function routeMap(box) {
  var phone = window.matchMedia('(pointer: coarse)').matches;
  var map = L.map(box, {
    // One finger, or the wheel, scrolls the page past the map
    dragging: !phone, scrollWheelZoom: false, zoomSnap: 0.5
  });
  // The streets are gray, so that the routes' colors stand out
  var satellite = L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/'
    + 'services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19, maxNativeZoom: 16,  // Closer in, it enlarges the photos
    attribution: 'Photos: <a href="https://www.usgs.gov/programs/'
      + 'national-geospatial-program/national-map" target="_blank"'
      + ' rel="noopener">USGS, USDA</a>'
  });
  var streets = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, className: 'gray-map',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright"'
      + ' target="_blank" rel="noopener">OpenStreetMap</a> contributors'
  });
  var views = [
    {layer: satellite, short: 'Sat.', name: 'Satellite view'},
    {layer: streets, short: 'St.', name: 'Street view'}
  ];
  // Each square overlaps the next by a pixel, so no lines show between them
  views.forEach(function (view) {
    view.layer.on('tileloadstart', function (event) {
      var size = view.layer.getTileSize().x + 1 + 'px';
      event.tile.style.width = event.tile.style.height = size;
    });
  });
  function show(chosen) {
    views.forEach(function (view) {
      var on = view === chosen;
      if (on) map.addLayer(view.layer); else map.removeLayer(view.layer);
      view.button.textContent = view.short + (on ? ' view' : '');
      view.button.classList.toggle('on', on);
      view.button.setAttribute('aria-pressed', on);
    });
    box.classList.toggle('photos', chosen.layer === satellite);
  }
  var control = L.control({position: 'bottomleft'});
  control.onAdd = function () {
    var group = L.DomUtil.create('div', 'seg map-view');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Map view');
    L.DomEvent.disableClickPropagation(group);
    views.forEach(function (view) {
      view.button = L.DomUtil.create('button', '', group);
      view.button.type = 'button';
      view.button.title = view.name;
      view.button.setAttribute('aria-label', view.name);
      view.button.addEventListener('click', function () { show(view); });
    });
    return group;
  };
  control.addTo(map);
  show(views[1]);
  map.attributionControl.setPrefix(false);
  return map;
}
