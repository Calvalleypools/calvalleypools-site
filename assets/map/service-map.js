/* Cal Valley Pool & Spa: weekly-service ZIP map.
 * Lazy: Leaflet (local copy) and the local ZIP GeoJSON load only when a map
 * scrolls near the viewport. OpenStreetMap tiles, no API key. Touch screens
 * keep normal page scrolling until the visitor taps "Tap to move the map".
 * Clicking a ZIP opens a compact popup that stays inside the map. */
(function () {
  var maps = document.querySelectorAll(".cv-map");
  if (!maps.length) return;
  var BASE = "/assets/map/";
  var loading = null;

  function loadLeaflet() {
    if (window.L) return Promise.resolve();
    if (loading) return loading;
    loading = new Promise(function (resolve, reject) {
      var css = document.createElement("link");
      css.rel = "stylesheet";
      css.href = BASE + "leaflet.css";
      document.head.appendChild(css);
      var js = document.createElement("script");
      js.src = BASE + "leaflet.js";
      js.onload = resolve;
      js.onerror = reject;
      document.head.appendChild(js);
    });
    return loading;
  }

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function summaryHtml(props) {
    var title = esc(props.zip) + " · " + esc(props.area);
    var extra = props.note ? "<br>" + esc(props.note) : "";
    return "<strong>" + title + "</strong><br>Weekly pool service" + extra;
  }

  /* Content width, not the whole bubble. Desktop stays near 300px.
   * Narrow viewports and the homepage card stay under 85vw and inside the map. */
  function popupMaxWidth(box) {
    var mapW = box.clientWidth || 320;
    var vw = window.innerWidth || mapW;
    var cap = vw <= 760 ? Math.floor(vw * 0.85) - 48 : 280;
    var fit = mapW - 64;
    var width = Math.min(cap, fit);
    if (width < 150) width = Math.max(130, mapW - 28);
    return width;
  }

  function nudgePopup(map, popup, box) {
    var el = popup.getElement && popup.getElement();
    if (!el) return;
    var pr = el.getBoundingClientRect();
    var mr = box.getBoundingClientRect();
    var roomX = mr.width - pr.width;
    var roomY = mr.height - pr.height;
    var padL = roomX > 60 ? 48 : 8;
    var padT = roomY > 90 ? 74 : 8;
    var dx = 0;
    var dy = 0;
    if (pr.left < mr.left + padL) dx = pr.left - (mr.left + padL);
    else if (pr.right > mr.right - 8) dx = pr.right - (mr.right - 8);
    if (pr.top < mr.top + padT) dy = pr.top - (mr.top + padT);
    else if (pr.bottom > mr.bottom - 8) dy = pr.bottom - (mr.bottom - 8);
    if (dx || dy) map.panBy([dx, dy], { animate: false });
  }

  function init(box) {
    var canvas = box.querySelector(".cv-map-canvas");
    var toggle = box.querySelector(".cv-map-toggle");
    var touch = window.matchMedia("(pointer: coarse)").matches;
    Promise.all([
      loadLeaflet(),
      fetch(box.getAttribute("data-geojson")).then(function (r) { return r.json(); })
    ]).then(function (res) {
      var data = res[1];
      var map = L.map(canvas, {
        scrollWheelZoom: false,
        dragging: !touch,
        touchZoom: !touch,
        doubleClickZoom: !touch,
        tap: false,
        minZoom: 8,
        maxZoom: 14,
        zoomSnap: 0.5,
        attributionControl: true
      });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      }).addTo(map);
      var style = { color: "#00729C", weight: 2, fillColor: "#00BAD4", fillOpacity: 0.38 };
      var hover = { fillOpacity: 0.6, weight: 3 };
      var maxWidth = popupMaxWidth(box);
      var layer = L.geoJSON(data, {
        style: function () { return style; },
        onEachFeature: function (feature, shape) {
          var props = feature.properties;
          var summary = summaryHtml(props);
          shape.bindTooltip(summary, {
            sticky: false,
            direction: "auto",
            className: "cv-map-tip",
            opacity: 1
          });
          shape.bindPopup(summary + '<br><a href="/service-areas/' + encodeURIComponent(props.zip) + '/">Pool service in ' + esc(props.zip) + " &rarr;</a>", {
            maxWidth: maxWidth,
            minWidth: 140,
            maxHeight: 160,
            autoPan: true,
            keepInView: true,
            autoPanPaddingTopLeft: [8, 74],
            autoPanPaddingBottomRight: [12, 16],
            className: "cv-map-popup"
          });
          shape.on("popupopen", function (event) {
            shape.closeTooltip();
            requestAnimationFrame(function () {
              nudgePopup(map, event.popup, box);
              shape.closeTooltip();
            });
          });
          shape.on("tooltipopen", function () {
            if (shape.isPopupOpen && shape.isPopupOpen()) shape.closeTooltip();
          });
          shape.on("mouseover", function () { shape.setStyle(hover); });
          shape.on("mouseout", function () { shape.setStyle(style); });
          L.marker(props.label, {
            interactive: false,
            keyboard: false,
            icon: L.divIcon({ className: "cv-map-zip", html: "<span>" + esc(props.zip) + "</span>", iconSize: [0, 0] })
          }).addTo(map);
        }
      }).addTo(map);
      var fit = L.latLngBounds([[35.30, -119.20], [35.46, -118.84]]);
      map.fitBounds(fit, { padding: [20, 20] });
      map.setMaxBounds(L.latLngBounds([[34.7, -119.9], [35.9, -118.0]]));
      box.classList.add("is-ready");

      if (touch && toggle) {
        toggle.hidden = false;
        var on = false;
        toggle.addEventListener("click", function () {
          on = !on;
          ["dragging", "touchZoom", "doubleClickZoom"].forEach(function (handler) {
            map[handler][on ? "enable" : "disable"]();
          });
          toggle.textContent = on ? "Lock map (scroll the page)" : "Tap to move the map";
          toggle.classList.toggle("is-on", on);
        });
      }
      window.addEventListener("resize", function () {
        map.invalidateSize();
        var next = popupMaxWidth(box);
        layer.eachLayer(function (shape) {
          var popup = shape.getPopup && shape.getPopup();
          if (!popup) return;
          popup.options.maxWidth = next;
          if (popup.isOpen && popup.isOpen()) popup.update();
        });
      });
    }).catch(function () {
      box.classList.add("is-error");
    });
  }

  if (!("IntersectionObserver" in window)) {
    Array.prototype.forEach.call(maps, init);
    return;
  }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        io.unobserve(entry.target);
        init(entry.target);
      }
    });
  }, { rootMargin: "300px 0px" });
  Array.prototype.forEach.call(maps, function (map) { io.observe(map); });
})();
