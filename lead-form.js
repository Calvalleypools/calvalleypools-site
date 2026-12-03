/* Resize the Triton embed to the form's full height and surface a fallback if it fails. */
(function () {
  var ORIGIN = "https://view.poolportal.co";
  var FORM_ID = "01M8WP9PKK9AMSWSZM0FX6R4RM";
  var MIN_HEIGHT = 640;

  function frameEl(id) {
    return document.getElementById(id);
  }

  window.addEventListener("message", function (event) {
    if (event.origin !== ORIGIN) return;
    var data = event.data;
    if (!data || data.type !== "splash-form-resize" || data.formId !== FORM_ID) return;
    var height = Number(data.height);
    if (!(height > 0 && height < 10000)) return;
    var frames = document.querySelectorAll('iframe[id^="splash-lead-form-' + FORM_ID + '"]');
    for (var i = 0; i < frames.length; i++) {
      var frame = frames[i];
      if (event.source !== frame.contentWindow) continue;
      frame.style.height = Math.max(height, MIN_HEIGHT) + "px";
      frame.setAttribute("data-resized", "true");
    }
  });

  function watch(frame, fallback) {
    if (!frame) return;
    var ok = false;
    function markOk() { ok = true; if (fallback) fallback.classList.remove("is-error"); }
    function markError() { if (fallback) fallback.classList.add("is-error"); }
    frame.addEventListener("load", markOk);
    frame.addEventListener("error", markError);
    setTimeout(function () {
      if (!ok && frame.getAttribute("data-resized") !== "true") markError();
    }, 10000);
  }

  document.querySelectorAll(".triton-lead").forEach(function (root) {
    var frame = root.querySelector("iframe");
    var fallback = root.querySelector(".lead-form-fallback");
    watch(frame, fallback);
  });
})();
