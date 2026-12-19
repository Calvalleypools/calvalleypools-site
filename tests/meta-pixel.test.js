const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const pixelId = "1160198210196994";

function walk(dir, out) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach(function (entry) {
    if (entry.name === ".git" || entry.name === "node_modules") return;
    var full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.endsWith(".html")) out.push(full);
  });
  return out;
}

const htmlFiles = walk(root, []);

test("every html page has the Meta Pixel base code and noscript image", function () {
  assert.ok(htmlFiles.length > 40);
  var google = "<head><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}(function(){var h=location.hostname,p=h==='calvalleypools.com'||h==='www.calvalleypools.com',s=document.createElement('script');if(!p)window['ga-disable-G-PW0J1YCV66']=true;s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+(p?'GTM-PVFHC29N':'AW-18485766053');(document.head||document.documentElement).appendChild(s);gtag('js',new Date());if(p)gtag('config','GTM-PVFHC29N');gtag('config','AW-18485766053');})();</script>";
  htmlFiles.forEach(function (file) {
    var html = fs.readFileSync(file, "utf8");
    var rel = path.relative(root, file);
    assert.equal(html.includes(google), true, rel);
    assert.equal(html.split("fbq('init','" + pixelId + "')").length - 1, 1, rel);
    assert.equal(html.split("fbq('track','PageView')").length - 1, 1, rel);
    assert.equal(html.includes("https://connect.facebook.net/en_US/fbevents.js"), true, rel);
    assert.equal(html.split("https://www.facebook.com/tr?id=" + pixelId + "&ev=PageView&noscript=1").length - 1, 1, rel);
    assert.equal(/<noscript><img [^>]*src="https:\/\/www\.facebook\.com\/tr\?id=1160198210196994&ev=PageView&noscript=1"/.test(html), true, rel);
    assert.equal(html.split("gtag('config','AW-18485766053')").length - 1, 1, rel);
  });
});

test("tel and sms clicks track Contact and other links do not", function () {
  var src = fs.readFileSync(path.join(root, "app.js"), "utf8");
  var start = src.indexOf("/* meta-contact-start");
  assert.ok(start !== -1);
  var sandbox = {};
  vm.createContext(sandbox);
  vm.runInContext(src.slice(start), sandbox);

  var calls = [];
  var listeners = {};
  var doc = {
    addEventListener: function (type, fn) { listeners[type] = fn; }
  };
  var win = { fbq: function () { calls.push(Array.prototype.slice.call(arguments)); } };
  assert.equal(sandbox.trackContactClicks(doc, win), true);

  function anchor(href) {
    return { tagName: "A", parentNode: doc, getAttribute: function (name) { return name === "href" ? href : null; } };
  }
  function child(href) {
    return { tagName: "SPAN", parentNode: anchor(href) };
  }

  listeners.click({ target: child("tel:+16617479184") });
  listeners.click({ target: anchor("sms:+16617479184") });
  listeners.click({ target: anchor("mailto:brandon@calvalleypools.com") });
  listeners.click({ target: anchor("/quote/") });
  listeners.click({ target: { tagName: "BUTTON", parentNode: doc } });

  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0], ["track", "Contact"]);
  assert.deepEqual(calls[1], ["track", "Contact"]);
  assert.equal(sandbox.isContactLink("tel:+16617479184"), true);
  assert.equal(sandbox.isContactLink("sms:+16617479184"), true);
  assert.equal(sandbox.isContactLink("https://example.com"), false);
});
