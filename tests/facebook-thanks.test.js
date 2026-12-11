const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const pageRel = path.join("quote", "facebook", "thanks", "index.html");

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function walk(dir, out) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach(function (entry) {
    if (entry.name === ".git" || entry.name === "node_modules") return;
    var full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  });
  return out;
}

function embedScript(html) {
  var marker = 'try{if(window.top!==window.self)document.documentElement.classList.add("fb-thanks-embed")}';
  var start = html.indexOf(marker);
  assert.ok(start !== -1, "embed script");
  var end = html.indexOf("</script>", start);
  assert.ok(end !== -1);
  return html.slice(start, end);
}

test("facebook thanks page is noindex and fires the Meta Lead event", function () {
  var page = read(pageRel);
  var lead = "fbq('track','PageView');fbq('track', 'Lead');";
  assert.equal(page.includes(lead), true);
  assert.equal(page.split("fbq('init','1160198210196994')").length - 1, 1);
  assert.equal(page.split("fbq('track','PageView')").length - 1, 1);
  assert.equal(page.split("fbq('track', 'Lead')").length - 1, 1);
  assert.ok(page.indexOf("fbq('track','PageView')") < page.indexOf("fbq('track', 'Lead')"));
  assert.match(page, /https:\/\/connect\.facebook\.net\/en_US\/fbevents\.js/);
  assert.match(page, /gtag\('config','GTM-PVFHC29N'\)/);
  assert.match(page, /gtag\('config','AW-18485766053'\)/);

  assert.match(page, /<meta name="robots" content="noindex, nofollow">/);
  assert.equal(page.split('name="robots"').length - 1, 1);
  assert.equal(page.includes("index,follow"), false);
  assert.match(page, /<link rel="canonical" href="https:\/\/calvalleypools\.com\/quote\/facebook\/thanks\/">/);
  assert.equal(page.includes("data-quiz-conversion"), false);
  assert.equal(/LLC/.test(page), false);
  assert.equal(/licensed/i.test(page), false);
  assert.equal(/\$\d/.test(page), false);
  assert.equal(/\d+\s+[A-Za-z0-9.'-]+\s+(Street|St|Avenue|Ave|Road|Rd|Drive|Dr|Lane|Ln|Boulevard|Blvd)\b/.test(page), false);

  assert.match(page, /<h1>We got your request\.<\/h1>/);
  assert.match(page, /Cal Valley Pool &amp; Spa in Bakersfield will follow up shortly\./);
  assert.match(page, /<a class="button" href="tel:\+16617479184">Call \(661\) 747-9184<\/a>/);
  assert.match(page, /<a class="button secondary" href="sms:\+16617479184">Text \(661\) 747-9184<\/a>/);
  assert.match(page, /class="hdr-phone" href="tel:\+16617479184"/);
  assert.match(page, /href="\/quote\/">Get a Quote<\/a>/);
  assert.equal(/href="\/quote\/facebook/.test(page), false);
  assert.equal(page.includes("01M99WA32K35PQ16GR2NV26D5E"), false);
  assert.equal(page.includes("01M8WP9PKK9AMSWSZM0FX6R4RM"), false);

  var quote = read("quote/facebook/index.html");
  assert.equal(quote.includes("fbq('track', 'Lead')"), false);
  assert.equal(quote.includes("/quote/facebook/thanks"), false);
});

test("facebook thanks stays out of the sitemap and other pages", function () {
  var sitemap = read("sitemap.xml");
  assert.equal(sitemap.includes("/quote/facebook"), false);
  assert.equal(sitemap.includes("/thanks"), false);
  assert.equal(read("robots.txt").includes("/quote/facebook"), false);

  var headers = read("_headers");
  assert.match(headers, /\/quote\/facebook\*\s+X-Robots-Tag: noindex, nofollow/);
  ["/quote/facebook/thanks", "/quote/facebook/thanks/"].forEach(function (urlPath) {
    assert.equal(urlPath.indexOf("/quote/facebook") === 0, true, urlPath);
  });

  var redirects = read("_redirects");
  var catchAll = redirects.lastIndexOf("\n/* /404/index.html 404");
  [
    "/quote/facebook/thanks /quote/facebook/thanks/index.html 200",
    "/quote/facebook/thanks/ /quote/facebook/thanks/index.html 200",
    "/quote/facebook /quote/facebook/index.html 200",
    "/quote/facebook/ /quote/facebook/index.html 200"
  ].forEach(function (rule) {
    var at = redirects.indexOf(rule);
    assert.ok(at !== -1, rule);
    assert.ok(at < catchAll, rule);
  });

  walk(root, []).filter(function (file) { return file.endsWith(".html"); }).forEach(function (file) {
    var rel = path.relative(root, file);
    if (rel === pageRel) return;
    var html = fs.readFileSync(file, "utf8");
    assert.equal(html.includes("/quote/facebook/thanks"), false, rel);
    assert.equal(html.includes("fbq('track', 'Lead')"), false, rel);
  });
});

test("facebook thanks hides the site chrome only inside an iframe", function () {
  var listeners = { top: {}, self: {} };
  function run(pageWindow) {
    var sandbox = { window: pageWindow, document: pageWindow.document };
    sandbox.window.document = pageWindow.document;
    vm.createContext(sandbox);
    vm.runInContext(embedScript(read(pageRel)), sandbox);
    return pageWindow.document.documentElement.className;
  }

  var embedded = {
    top: {},
    self: {},
    document: { documentElement: { className: "", classList: { add: function (name) { this.className = name; } } } }
  };
  embedded.document.documentElement.classList.add = function (name) {
    embedded.document.documentElement.className = name;
  };
  assert.equal(run(embedded), "fb-thanks-embed");

  var standalone = {
    document: { documentElement: { className: "", classList: { add: function () { throw new Error("should not embed"); } } } }
  };
  standalone.top = standalone;
  standalone.self = standalone;
  assert.equal(run(standalone), "");

  var blocked = {
    document: { documentElement: { className: "" } }
  };
  Object.defineProperty(blocked, "top", { get: function () { throw new Error("blocked"); } });
  blocked.self = {};
  blocked.document.documentElement.classList = {
    add: function (name) { blocked.document.documentElement.className = name; }
  };
  assert.equal(run(blocked), "fb-thanks-embed");
});
