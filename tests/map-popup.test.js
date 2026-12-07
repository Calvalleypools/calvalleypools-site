const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");

test("zip map popup is capped, scrollable, and keeps the ZIP description", function () {
  var js = fs.readFileSync(path.join(root, "assets/map/service-map.js"), "utf8");
  var css = fs.readFileSync(path.join(root, "theme-v15.css"), "utf8");
  var geo = fs.readFileSync(path.join(root, "assets/map/weekly-service-zips.geojson"), "utf8");
  assert.match(js, /maxWidth/);
  assert.match(js, /maxHeight:\s*160/);
  assert.match(js, /autoPan:\s*true/);
  assert.match(js, /keepInView:\s*true/);
  assert.match(js, /0\.85/);
  assert.match(css, /\.cv-map \.leaflet-popup-content\{[^}]*font-size:14px/);
  assert.match(css, /\.cv-map \.leaflet-popup-scrolled\{[^}]*max-height:160px/);
  assert.match(css, /\.cv-map \.leaflet-popup-scrolled\{[^}]*overflow-y:auto/);
  assert.match(css, /white-space:normal/);
  assert.match(css, /85vw/);
  assert.match(css, /#0A2646/);
  assert.match(css, /#00729C/);
  assert.match(geo, /East end of 93306, past Morning Dr and Hwy 178 toward Rio Bravo and Lake Ming/);
  assert.equal(/licensed/i.test(js + css), false);
  assert.equal(/\$\d/.test(js + css + geo), false);

  ["index.html", "service-areas/index.html"].forEach(function (rel) {
    var html = fs.readFileSync(path.join(root, rel), "utf8");
    assert.match(html, /class="cv-map"/);
    assert.match(html, /\/assets\/map\/service-map\.js/);
    assert.match(html, /weekly-service-zips\.geojson/);
  });
});
