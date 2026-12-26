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
  // Aerial photos have no names on them, so a button shows the streets
  var satellite = L.tileLayer('https://basemap.nationalmap.gov/arcgis/rest/'
    + 'services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19, maxNativeZoom: 16,  // Closer in, it enlarges the photos
    attribution: 'Photos: <a href="https://www.usgs.gov/programs/'
      + 'national-geospatial-program/national-map" target="_blank"'
      + ' rel="noopener">USGS, USDA</a>'
  });
  var streets = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright"'
      + ' target="_blank" rel="noopener">OpenStreetMap</a> contributors'
  });
  satellite.addTo(map);
  var control = L.control({position: 'bottomleft'});
  control.onAdd = function () {
    var button = L.DomUtil.create('button', 'map-all');
    button.type = 'button';
    button.textContent = 'Show streets';
    L.DomEvent.disableClickPropagation(button);
    button.addEventListener('click', function () {
      var photos = map.hasLayer(satellite);
      map.removeLayer(photos ? satellite : streets);
      map.addLayer(photos ? streets : satellite);
      button.textContent = photos ? 'Show satellite' : 'Show streets';
    });
    return button;
  };
  control.addTo(map);
  map.attributionControl.setPrefix(false);
  return map;
}
