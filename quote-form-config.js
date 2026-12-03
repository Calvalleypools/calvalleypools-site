/* Single switch for the website quote form.
 * "triton" = Triton lead form (live as of 2026-12-03)
 * "quiz"   = original on-site quiz
 * See ROLLBACK-QUIZ.md for the one-step restore.
 */
window.CVPS_LEAD_FORM = "triton";
(function () {
  var mode = window.CVPS_LEAD_FORM === "quiz" ? "quiz" : "triton";
  document.documentElement.setAttribute("data-lead-form", mode);
})();
