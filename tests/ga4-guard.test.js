const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const snippet = "<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}(function(){var h=location.hostname,p=h==='calvalleypools.com'||h==='www.calvalleypools.com',s=document.createElement('script');if(!p)window['ga-disable-G-PW0J1YCV66']=true;s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+(p?'GTM-PVFHC29N':'AW-18485766053');(document.head||document.documentElement).appendChild(s);gtag('js',new Date());if(p)gtag('config','GTM-PVFHC29N');gtag('config','AW-18485766053');})();</script>";
const scriptBody = snippet.slice("<script>".length, -"</script>".length);

function walk(dir, out) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach(function (entry) {
    if (entry.name === ".git" || entry.name === "node_modules") return;
    var full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.endsWith(".html")) out.push(full);
  });
  return out;
}

function runSnippet(hostname) {
  var appended = [];
  var win = {
    dataLayer: undefined,
    location: { hostname: hostname },
    document: {
      head: {
        appendChild: function (node) { appended.push(node); }
      },
      documentElement: {
        appendChild: function (node) { appended.push(node); }
      },
      createElement: function () { return { async: false, src: "" }; }
    }
  };
  win.window = win;
  vm.createContext(win);
  vm.runInContext(scriptBody, win);
  return { win: win, appended: appended };
}

const htmlFiles = walk(root, []);

test("every html page loads the production-only GA4 guard and no unguarded Google tag", function () {
  assert.ok(htmlFiles.length > 40);
  htmlFiles.forEach(function (file) {
    var html = fs.readFileSync(file, "utf8");
    var rel = path.relative(root, file);
    assert.equal(html.includes(snippet), true, rel);
    assert.equal(html.includes("<script async src=\"https://www.googletagmanager.com/gtag/js?id=GTM-PVFHC29N\">"), false, rel);
    assert.equal(html.includes("G-PW0J1YCV66"), true, rel);
    assert.equal(html.split("googletagmanager.com/gtag/js").length - 1, 1, rel);
    assert.equal(html.split("fbq('init','1160198210196994')").length - 1, 1, rel);
  });
});

test("GA4 initializes only on the production hostnames", function () {
  ["calvalleypools.com", "www.calvalleypools.com"].forEach(function (hostname) {
    var result = runSnippet(hostname);
    assert.equal(result.appended.length, 1, hostname);
    assert.equal(result.appended[0].src, "https://www.googletagmanager.com/gtag/js?id=GTM-PVFHC29N", hostname);
    assert.equal(result.win["ga-disable-G-PW0J1YCV66"], undefined, hostname);
    var configs = result.win.dataLayer.map(function (entry) { return Array.prototype.slice.call(entry); });
    assert.equal(configs.some(function (entry) { return entry[0] === "config" && entry[1] === "GTM-PVFHC29N"; }), true, hostname);
    assert.equal(configs.some(function (entry) { return entry[0] === "config" && entry[1] === "AW-18485766053"; }), true, hostname);
  });
});

test("GA4 does not initialize on local, preview, or other non-production hostnames", function () {
  [
    "localhost",
    "127.0.0.1",
    "calvalleypools.netlify.app",
    "deploy-preview-12--calvalleypools.netlify.app",
    "preview-branch--calvalleypools.netlify.app",
    "example.com",
    "calvalleypools.com.evil.example"
  ].forEach(function (hostname) {
    var result = runSnippet(hostname);
    assert.equal(result.appended.length, 1, hostname);
    assert.equal(result.appended[0].src, "https://www.googletagmanager.com/gtag/js?id=AW-18485766053", hostname);
    assert.equal(result.win["ga-disable-G-PW0J1YCV66"], true, hostname);
    var configs = result.win.dataLayer.map(function (entry) { return Array.prototype.slice.call(entry); });
    assert.equal(configs.some(function (entry) { return entry[0] === "config" && entry[1] === "GTM-PVFHC29N"; }), false, hostname);
    assert.equal(configs.some(function (entry) { return entry[0] === "config" && entry[1] === "G-PW0J1YCV66"; }), false, hostname);
    assert.equal(configs.some(function (entry) { return entry[0] === "config" && entry[1] === "AW-18485766053"; }), true, hostname);
    assert.equal(result.appended[0].src.includes("GTM-PVFHC29N"), false, hostname);
    assert.equal(result.appended[0].src.includes("G-PW0J1YCV66"), false, hostname);
  });
});

test("Triton embeds stay on the quote and contact pages", function () {
  ["quote/index.html", "quote/facebook/index.html", "contact/index.html"].forEach(function (rel) {
    var html = fs.readFileSync(path.join(root, rel), "utf8");
    assert.match(html, /view\.poolportal\.co\/embed-forms\//, rel);
    assert.match(html, /triton-lead/, rel);
  });
});
