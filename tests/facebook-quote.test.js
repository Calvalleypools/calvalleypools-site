const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const FORM_ID = "01M99WA32K35PQ16GR2NV26D5E";
const PUBLIC_FORM_ID = "01M8WP9PKK9AMSWSZM0FX6R4RM";
const EMBED = "https://view.poolportal.co/embed-forms/" + FORM_ID + "?embed=1";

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

function resizeScript(html) {
  var marker = 'window.addEventListener("message", function (event) { var frame = document.getElementById("splash-lead-form-' + FORM_ID + '")';
  var start = html.indexOf(marker);
  assert.ok(start !== -1, "resize script");
  var end = html.indexOf("</script>", start);
  assert.ok(end !== -1);
  return html.slice(start, end);
}

test("facebook quote page copies /quote/ and swaps only the Triton form", function () {
  var page = read("quote/facebook/index.html");
  var quote = read("quote/index.html");
  var contact = read("contact/index.html");

  assert.match(page, /<meta name="robots" content="noindex, nofollow">/);
  assert.equal(page.split('name="robots"').length - 1, 1);
  assert.equal(page.includes("index,follow"), false);
  assert.match(page, /<link rel="canonical" href="https:\/\/calvalleypools\.com\/quote\/">/);
  assert.equal(page.split('rel="canonical"').length - 1, 1);
  assert.match(page, /<meta property="og:url" content="https:\/\/calvalleypools\.com\/quote\/">/);

  assert.match(page, /fbq\('init','1160198210196994'\)/);
  assert.match(page, /fbq\('track','PageView'\)/);
  assert.match(page, /gtag\('config','GTM-PVFHC29N'\)/);
  assert.match(page, /gtag\('config','AW-18485766053'\)/);
  assert.match(page, /src="\/app\.js\?v=pixel-20261207"/);
  assert.match(page, /href="tel:\+16617479184"/);
  assert.match(page, /<h1>Get your free quote<\/h1>/);
  assert.match(page, /href="\/quote\/">Get a Quote<\/a>/);
  assert.equal(page.includes('href="/quote/facebook'), false);
  assert.equal(/licensed/i.test(page), false);
  assert.equal(/\$\d/.test(page), false);

  var iframe = '<iframe id="splash-lead-form-' + FORM_ID + '" src="' + EMBED + '" title="Contact Us - Facebook Ads" width="100%" height="646" style="border: none;" scrolling="no"></iframe>';
  assert.equal(page.includes(iframe), true);
  assert.equal(page.split(FORM_ID).length - 1 >= 4, true);
  assert.equal(page.includes(PUBLIC_FORM_ID), false);
  assert.equal(page.includes("/lead-form.js"), false);
  assert.match(page, /Open the quote form/);
  assert.match(page, /open it in a new tab/);
  assert.equal(page.split(EMBED).length - 1, 3);

  assert.match(quote, new RegExp(PUBLIC_FORM_ID));
  assert.equal(quote.includes(FORM_ID), false);
  assert.match(quote, /<meta name="robots" content="index,follow">/);
  assert.match(quote, /<script src="\/lead-form\.js\?v=lead-20261203"><\/script>/);
  assert.equal(contact.includes(FORM_ID), false);
  assert.match(contact, new RegExp(PUBLIC_FORM_ID));

  var htmlFiles = walk(root, []).filter(function (file) { return file.endsWith(".html"); });
  htmlFiles.forEach(function (file) {
    var rel = path.relative(root, file);
    var html = fs.readFileSync(file, "utf8");
    if (rel !== path.join("quote", "facebook", "index.html")) {
      assert.equal(html.includes(FORM_ID), false, rel);
      assert.equal(/href="\/quote\/facebook/.test(html), false, rel);
    }
  });

  var sitemap = read("sitemap.xml");
  assert.equal(sitemap.includes("/quote/facebook"), false);
  assert.match(sitemap, /https:\/\/calvalleypools\.com\/quote\//);
  assert.equal(read("robots.txt").includes("/quote/facebook"), false);
  assert.equal(read("robots.txt").includes("Disallow: /quote/"), false);
});

test("facebook quote redirects keep the slash and the query string", function () {
  var redirects = read("_redirects");
  var headers = read("_headers");
  var catchAll = redirects.lastIndexOf("\n/* /404/index.html 404");
  ["/quote/facebook /quote/facebook/index.html 200", "/quote/facebook/ /quote/facebook/index.html 200"].forEach(function (rule) {
    var at = redirects.indexOf(rule);
    assert.ok(at !== -1, rule);
    assert.ok(at < catchAll, rule);
    assert.equal(rule.includes("?"), false);
  });
  assert.equal(/\/quote\/\s+\/quote\/facebook/.test(redirects), false);
  assert.match(headers, /\/quote\/facebook\*\s+X-Robots-Tag: noindex, nofollow/);
});

test("facebook form resize ignores other origins, forms, and heights", function () {
  var page = read("quote/facebook/index.html");
  var listeners = [];
  var frame = {
    contentWindow: {},
    style: { height: "" }
  };
  var sandbox = {
    window: {
      addEventListener: function (type, fn) { listeners.push({ type: type, fn: fn }); }
    },
    document: {
      getElementById: function (id) {
        return id === "splash-lead-form-" + FORM_ID ? frame : null;
      }
    }
  };
  vm.createContext(sandbox);
  vm.runInContext(resizeScript(page), sandbox);
  assert.equal(listeners.length, 1);
  assert.equal(listeners[0].type, "message");

  function send(event) { listeners[0].fn(event); }

  send({
    source: frame.contentWindow,
    origin: "https://view.poolportal.co",
    data: { type: "splash-form-resize", formId: FORM_ID, height: 812 }
  });
  assert.equal(frame.style.height, "812px");

  send({
    source: frame.contentWindow,
    origin: "https://evil.example",
    data: { type: "splash-form-resize", formId: FORM_ID, height: 900 }
  });
  assert.equal(frame.style.height, "812px");

  send({
    source: {},
    origin: "https://view.poolportal.co",
    data: { type: "splash-form-resize", formId: FORM_ID, height: 900 }
  });
  assert.equal(frame.style.height, "812px");

  send({
    source: frame.contentWindow,
    origin: "https://view.poolportal.co",
    data: { type: "splash-form-resize", formId: PUBLIC_FORM_ID, height: 900 }
  });
  assert.equal(frame.style.height, "812px");

  [0, -1, 10000, 10001, "nope", null].forEach(function (height) {
    send({
      source: frame.contentWindow,
      origin: "https://view.poolportal.co",
      data: { type: "splash-form-resize", formId: FORM_ID, height: height }
    });
    assert.equal(frame.style.height, "812px", String(height));
  });

  send({
    source: frame.contentWindow,
    origin: "https://view.poolportal.co",
    data: { type: "other", formId: FORM_ID, height: 700 }
  });
  assert.equal(frame.style.height, "812px");
});
