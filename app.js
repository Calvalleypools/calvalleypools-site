document.querySelector('.menu').addEventListener('click',function(){let open=this.getAttribute('aria-expanded')==='true';this.setAttribute('aria-expanded',!open);document.querySelector('nav').classList.toggle('open',!open)});
const currentPath=location.pathname;document.querySelectorAll('header nav a').forEach(a=>{const h=a.getAttribute('href');if(h===currentPath||(h.length>1&&h.startsWith('/')&&currentPath.startsWith(h)))a.setAttribute('aria-current','page')});

/* google-ads-start
 * The Google tag is in each page head. GA4 (G-PW0J1YCV66 via GTM-PVFHC29N) loads
 * only on calvalleypools.com and www.calvalleypools.com. Ads AW-18485766053 still loads.
 * This only records the quiz conversion. The page head loads the Google tag once.
 * send_to is GOOGLE_ADS_ID + "/" + QUIZ_CONVERSION_LABEL.
 * The conversion fires only on quiz thank-you pages, once per browser session.
 */
var GOOGLE_ADS_ID = "AW-18485766053";
var QUIZ_CONVERSION_LABEL = "ch54CI7HnLkdEKXP2e5E";

function isGoogleAdsConfigured(id, label) {
  if (typeof id !== "string" || !/^AW-\d{6,15}$/.test(id)) return false;
  if (typeof label !== "string" || !/^[A-Za-z0-9_-]{4,80}$/.test(label)) return false;
  if (/PASTE|PLACEHOLDER|XXXX|TODO/i.test(label)) return false;
  return true;
}

function quizConversionSeen(win) {
  try {
    return !!(win.sessionStorage && win.sessionStorage.getItem("cvps-quiz-conversion") === "1");
  } catch (err) {
    return false;
  }
}

function markQuizConversion(win) {
  try {
    if (win.sessionStorage) win.sessionStorage.setItem("cvps-quiz-conversion", "1");
  } catch (err) {}
}

function installGoogleAds(win, id, label) {
  if (!win || !win.document || !win.document.body) return false;
  if (!isGoogleAdsConfigured(id, label)) return false;
  if (win.__cvpsAds) return false;
  win.__cvpsAds = true;
  if (win.document.body.getAttribute("data-quiz-conversion") !== "true") return true;
  if (quizConversionSeen(win)) return true;
  if (typeof win.gtag !== "function") return false;
  win.gtag("event", "conversion", { send_to: id + "/" + label });
  markQuizConversion(win);
  return true;
}

/* meta-contact-start
 * fbq is created by the Meta Pixel snippet in each page head.
 * A click queues Contact even if fbevents.js is still loading.
 */
function isContactLink(href) {
  return typeof href === "string" && (href.indexOf("tel:") === 0 || href.indexOf("sms:") === 0);
}

function trackContactClicks(doc, win) {
  if (!doc || typeof doc.addEventListener !== "function") return false;
  doc.addEventListener("click", function (event) {
    var node = event && event.target;
    var link = null;
    while (node && node !== doc) {
      if (node.tagName === "A") { link = node; break; }
      node = node.parentNode;
    }
    if (!link || typeof link.getAttribute !== "function") return;
    if (!isContactLink(link.getAttribute("href") || "")) return;
    if (win && typeof win.fbq === "function") win.fbq("track", "Contact");
  });
  return true;
}

if (typeof window !== "undefined" && window.document) {
  installGoogleAds(window, GOOGLE_ADS_ID, QUIZ_CONVERSION_LABEL);
  trackContactClicks(window.document, window);
}
