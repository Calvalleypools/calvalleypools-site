const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");

function walk(dir, out) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach(function (entry) {
    if (entry.name === ".git" || entry.name === "node_modules") return;
    var full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  });
  return out;
}

const files = walk(root, []);
const htmlFiles = files.filter(function (file) { return file.endsWith(".html"); });
const quizPages = [
  "quote/index.html",
  "thanks-in-green/index.html",
  "thanks-in-cloudy/index.html",
  "thanks-in-clear/index.html",
  "thanks-out/index.html",
  "thanks-services/index.html"
].map(function (rel) { return path.join(root, rel); });

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

test("quiz pages are noindex and not linked from the site", function () {
  quizPages.forEach(function (file) {
    var html = fs.readFileSync(file, "utf8");
    var rel = path.relative(root, file);
    if (rel === "quote/index.html") {
      assert.match(html, /<meta name="robots" content="index,follow">/);
      assert.equal(html.includes("noindex"), false);
    } else {
      assert.match(html, /<meta name="robots" content="noindex,nofollow">/);
    }
    assert.match(html, /661-747-9184/);
    assert.equal(/661-748|748-0859|16617480859/.test(html), false, file);
    assert.equal(/licensed/i.test(html), false, file);
    assert.equal(/no contract|no minimum/i.test(html), false, file);
    assert.equal(/\$\d/.test(html), false, file);
    assert.equal(/leave a review/i.test(html), false, file);
    assert.equal(/href="\/thanks-in-|href="\/thanks-out(\/|")|href="\/thanks-services(\/|")/.test(html), false, file);
    assert.equal(/within a minute|right now|Check your phone|on the way/i.test(html), false, file);
  });

  htmlFiles.forEach(function (file) {
    var html = fs.readFileSync(file, "utf8");
    assert.match(html, /<a class="button small" href="\/quote\/">Get a quote<\/a>/);
    assert.match(html, /<a class="button small" href="tel:\+16617479184">661-747-9184<\/a>/);
    assert.equal(/href="\/thanks-in-|href="\/thanks-out(\/|")|href="\/thanks-services(\/|")/.test(html), false, file);
  });

  var sitemap = read("sitemap.xml");
  assert.match(sitemap, /https:\/\/calvalleypools\.com\/quote\//);
  assert.equal(sitemap.includes("/thanks-"), false);
  assert.equal(read("robots.txt").includes("Disallow: /quote/"), false);
  assert.match(read("quote/index.html"), /name="pool-quiz"/);
  assert.match(read("quote/index.html"), /netlify-honeypot="bot"/);
  assert.match(read("quote/index.html"), /Text me about my quote\. Msg &amp; data rates may apply\. Reply STOP to opt out\./);
  assert.match(read("quote/index.html"), /value="weekly" checked/);
  var emailTag = read("quote/index.html").match(/<input id="quiz-email"[^>]*>/);
  assert.ok(emailTag, "email field");
  assert.match(emailTag[0], /name="email"/);
  assert.match(emailTag[0], /type="email"/);
  assert.equal(/required/.test(emailTag[0]), false);
  assert.match(read("quote/index.html"), /Email \(optional\)/);
  ["name", "phone", "email", "address", "consent", "zip", "water_condition", "service_area", "services", "subject"].forEach(function (field) {
    assert.match(read("quote/index.html"), new RegExp("name=\"" + field + "\""));
  });
  ["water", "area", "east_of_morning", "verify_93306", "service_list"].forEach(function (field) {
    assert.equal(read("quote/index.html").includes("name=\"" + field + "\""), false, field);
  });
  assert.equal(read("quote/index.html").match(/name="services"/g).length, 1);
  assert.match(read("robots.txt"), /Disallow: \/thanks-services\//);
  ["in-green", "in-cloudy", "in-clear", "out", "services"].forEach(function (kind) {
    var matches = htmlFiles.filter(function (file) {
      return fs.readFileSync(file, "utf8").includes('data-thanks="' + kind + '"');
    });
    assert.equal(matches.length, 1, kind);
  });
  assert.equal(read("quote/index.html").includes("data-quiz-conversion"), false);
  assert.match(read("thanks-in-green/index.html"), /data-quiz-conversion="true"/);
  var conversionPages = {
    "thanks-in-green/index.html": true,
    "thanks-in-cloudy/index.html": true,
    "thanks-in-clear/index.html": true,
    "thanks-services/index.html": true,
    "thanks-out/index.html": true
  };
  htmlFiles.forEach(function (file) {
    var rel = path.relative(root, file);
    var has = fs.readFileSync(file, "utf8").includes('data-quiz-conversion="true"');
    assert.equal(has, !!conversionPages[rel], rel);
  });
});

test("homepage hero has a quiz button and a text button", function () {
  var home = read("index.html");
  assert.match(home, /<div class="actions"><a class="button" href="\/quote\/">Get a quote<\/a><a class="button secondary" href="sms:\+16617479184">Text us<\/a><\/div>/);
  assert.equal(/Get a free quote/.test(home), false);
  assert.equal(/<a class="plain" href="sms:\+16617479184">Text us<\/a>/.test(home), false);
  assert.match(home, /661-747-9184/);
  assert.match(home, /Pool Service in Bakersfield/);
  assert.equal(home.includes("google-ads"), false);
  assert.equal(/661-748|748-0859|16617480859/.test(home), false);
  assert.equal(/licensed/i.test(home), false);
});

test("contact page shows the Triton lead form and keeps a quiz rollback CTA", function () {
  var contact = read("contact/index.html");
  assert.equal(contact.includes("pool-quote"), false);
  assert.equal(/<form\b/i.test(contact), false);
  assert.equal(/Request your quote|Send quote request/i.test(contact), false);
  assert.match(contact, /view\.poolportal\.co\/embed-forms\/01M8WP9PKK9AMSWSZM0FX6R4RM/);
  assert.match(contact, /<h2>Get your free quote<\/h2>/);
  assert.match(contact, /<a class="button" href="tel:\+16617479184">661-747-9184<\/a>/);
  assert.match(contact, /open it in a new tab/);
  assert.match(contact, /<h2>Get your quote<\/h2><p>Tell us about your pool\. It takes about a minute\.<\/p><a class="button" href="\/quote\/">Get your quote ↗<\/a>/);
  assert.match(contact, /href="tel:\+16617479184"/);
  assert.match(contact, /href="sms:\+16617479184"/);
  assert.match(contact, /href="mailto:brandon@calvalleypools.com"/);
  assert.match(contact, /661-747-9184/);
  assert.equal(/licensed/i.test(contact), false);
  assert.equal(/661-748|748-0859|16617480859/.test(contact), false);
  var quiz = read("quote/index.html");
  assert.match(quiz, /<input type="hidden" name="subject" data-remove-prefix value="New quiz lead - Cal Valley Pool and Spa">/);
  assert.match(quiz, /name="water_condition"/);
  assert.match(quiz, /name="service_area"/);
  assert.equal(quiz.includes("name=\"east_of_morning\""), false);
  assert.equal(quiz.includes("name=\"verify_93306\""), false);
  assert.equal(quiz.includes("name=\"service_list\""), false);
  htmlFiles.forEach(function (file) {
    var html = fs.readFileSync(file, "utf8");
    assert.equal(/name="pool-quote"|value="pool-quote"/.test(html), false, path.relative(root, file));
  });
});

test("quote calls to action point at the quiz", function () {
  htmlFiles.forEach(function (file) {
    var html = fs.readFileSync(file, "utf8");
    var rel = path.relative(root, file);
    assert.equal(/Get a free quote/.test(html), false, rel);
    assert.equal(/href="\/contact\/[^"]*"[^>]*>[^<]*quote/i.test(html), false, rel);
    assert.equal(/661-748|748-0859|16617480859/.test(html), false, rel);
    assert.match(html, /<div class="mobile-cta"><a href="tel:\+16617479184">Call now<\/a><a href="\/quote\/">Get a quote (?:↗|&#8599;)<\/a><\/div>/, rel);
    assert.match(html, /<a class="button small" href="\/quote\/">Get a quote<\/a>/);
  });
});

test("quote page shows the Triton form and keeps the quiz behind a switch", function () {
  var quiz = read("quote/index.html");
  var config = read("quote-form-config.js");
  assert.match(config, /window\.CVPS_LEAD_FORM = "triton"/);
  assert.match(quiz, /quote-form-config\.js/);
  assert.match(quiz, /view\.poolportal\.co\/embed-forms\/01M8WP9PKK9AMSWSZM0FX6R4RM/);
  assert.match(quiz, /<h1>Get your free quote<\/h1>/);
  assert.match(quiz, /<a class="button" href="tel:\+16617479184">661-747-9184<\/a>/);
  assert.match(quiz, /id="quiz-legacy"/);
  assert.match(quiz, /name="pool-quiz"/);
  assert.match(quiz, /open it in a new tab/);
  assert.equal(/licensed/i.test(quiz), false);
  assert.equal(/\$\d/.test(quiz), false);
});
