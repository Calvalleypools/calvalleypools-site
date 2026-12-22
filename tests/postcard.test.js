const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const FORM_ID = "01M9M71CZKFADXCAQ2AAVHZMWM";
const FACEBOOK_FORM_ID = "01M99WA32K35PQ16GR2NV26D5E";
const PUBLIC_FORM_ID = "01M8WP9PKK9AMSWSZM0FX6R4RM";
const EMBED = "https://view.poolportal.co/embed-forms/" + FORM_ID + "?embed=1";
const pageRel = path.join("postcard", "index.html");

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
  var marker = 'window.addEventListener("message", function (event) {';
  var start = html.indexOf(marker);
  assert.ok(start !== -1, "resize script");
  var end = html.indexOf("</script>", start);
  assert.ok(end !== -1);
  return html.slice(start, end);
}

test("postcard page is a noindex direct-mail quote with the Triton form", function () {
  var page = read(pageRel);
  var quote = read("quote/index.html");
  var facebook = read("quote/facebook/index.html");
  var contact = read("contact/index.html");

  assert.match(page, /<meta name="robots" content="noindex, nofollow">/);
  assert.equal(page.split('name="robots"').length - 1, 1);
  assert.equal(page.includes("index,follow"), false);
  assert.match(page, /<link rel="canonical" href="https:\/\/calvalleypools\.com\/postcard\/">/);
  assert.equal(page.split('rel="canonical"').length - 1, 1);
  assert.match(page, /<meta property="og:url" content="https:\/\/calvalleypools\.com\/postcard\/">/);
  assert.equal(page.includes("https://calvalleypools.com/quote/facebook"), false);

  assert.match(page, /fbq\('init','1160198210196994'\)/);
  assert.match(page, /fbq\('track','PageView'\)/);
  assert.equal(page.includes("fbq('track', 'Lead')"), false);
  assert.match(page, /gtag\('config','GTM-PVFHC29N'\)/);
  assert.match(page, /gtag\('config','AW-18485766053'\)/);
  assert.match(page, /src="\/app\.js\?v=pixel-20261207"/);
  assert.match(page, /href="tel:\+16617479184"/);
  assert.match(page, /class="hdr-phone" href="tel:\+16617479184"/);
  assert.match(page, /href="\/quote\/">Get a Quote<\/a>/);
  assert.equal(/href="\/quote\/facebook/.test(page), false);
  assert.equal(/href="\/postcard/.test(page), false);
  assert.equal(/Get a free quote/.test(page), false);
  assert.equal(/licensed/i.test(page), false);
  assert.equal(/\$/.test(page), false);

  assert.match(page, /<h1>Welcome, new homeowners<\/h1>/);
  assert.match(page, /Cal Valley Pool &amp; Spa postcard/);
  assert.match(page, /First Month Free on weekly pool service/);
  assert.match(page, /5\.0 Rated on Google/);
  assert.match(page, /CPO Certified &amp; Insured/);
  assert.match(page, /Call or text 661-747-9184/);
  assert.match(page, /<title>Postcard Free Quote \| Cal Valley Pool &amp; Spa<\/title>/);
  assert.equal(/<title>[^<]*LLC/.test(page), false);
  var main = page.slice(page.indexOf("<main"), page.indexOf("</main>"));
  assert.equal(/LLC/.test(main), false);
  assert.match(page, /<div class="footer-brand">Cal Valley Pool &amp; Spa LLC<p>/);

  var iframe = '<iframe id="splash-lead-form-' + FORM_ID + '"';
  assert.equal(page.includes(iframe), true);
  assert.match(page, new RegExp('src="' + EMBED.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + '"'));
  assert.match(page, /title="Direct Mail Postcard"/);
  assert.match(page, /height="518"/);
  assert.match(page, /style="border: none;"/);
  assert.match(page, /scrolling="no"/);
  assert.equal(page.split(FORM_ID).length - 1 >= 4, true);
  assert.equal(page.includes(FACEBOOK_FORM_ID), false);
  assert.equal(page.includes(PUBLIC_FORM_ID), false);
  assert.equal(page.includes("/lead-form.js"), false);
  assert.match(page, /Open the quote form/);
  assert.match(page, /open it in a new tab/);
  assert.equal(page.split(EMBED).length - 1, 3);
  assert.equal(page.split('data.formId !== "' + FORM_ID + '"').length - 1, 1);

  assert.match(quote, new RegExp(PUBLIC_FORM_ID));
  assert.equal(quote.includes(FORM_ID), false);
  assert.match(quote, /<meta name="robots" content="index,follow">/);
  assert.match(quote, /<script src="\/lead-form\.js\?v=lead-20261203"><\/script>/);
  assert.equal(contact.includes(FORM_ID), false);
  assert.match(contact, new RegExp(PUBLIC_FORM_ID));
  assert.match(facebook, new RegExp(FACEBOOK_FORM_ID));
  assert.equal(facebook.includes(FORM_ID), false);
  assert.match(facebook, /<meta name="robots" content="noindex, nofollow">/);

  var htmlFiles = walk(root, []).filter(function (file) { return file.endsWith(".html"); });
  htmlFiles.forEach(function (file) {
    var rel = path.relative(root, file);
    var html = fs.readFileSync(file, "utf8");
    if (rel !== pageRel) {
      assert.equal(html.includes(FORM_ID), false, rel);
      assert.equal(html.includes("/postcard"), false, rel);
    }
  });

  var sitemap = read("sitemap.xml");
  assert.equal(sitemap.includes("/postcard"), false);
  assert.match(sitemap, /https:\/\/calvalleypools\.com\/quote\//);
  assert.equal(sitemap.includes("/quote/facebook"), false);
  assert.equal(read("robots.txt").includes("/postcard"), false);
  assert.equal(read("robots.txt").includes("Disallow: /quote/"), false);
});

test("postcard redirects keep the slash and the query string", function () {
  var redirects = read("_redirects");
  var headers = read("_headers");
  var catchAll = redirects.lastIndexOf("\n/* /404/index.html 404");
  ["/postcard /postcard/index.html 200", "/postcard/ /postcard/index.html 200"].forEach(function (rule) {
    var at = redirects.indexOf(rule);
    assert.ok(at !== -1, rule);
    assert.ok(at < catchAll, rule);
    assert.equal(rule.includes("?"), false);
  });
  assert.equal(/\/quote\/\s+\/postcard/.test(redirects), false);
  assert.match(headers, /\/postcard\*\s+X-Robots-Tag: noindex, nofollow/);
  assert.match(headers, /\/quote\/facebook\*\s+X-Robots-Tag: noindex, nofollow/);
});

test("postcard form resize ignores other origins, forms, and heights", function () {
  var page = read(pageRel);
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

  send({
    source: frame.contentWindow,
    origin: "https://view.poolportal.co",
    data: { type: "splash-form-resize", formId: FACEBOOK_FORM_ID, height: 900 }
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

  send({
    source: frame.contentWindow,
    origin: "https://view.poolportal.co",
    data: { type: "splash-form-resize", formId: FORM_ID, height: 9999 }
  });
  assert.equal(frame.style.height, "9999px");
});
