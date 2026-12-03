# Restore the original quote quiz

The Triton lead form went live on December 3, 2026 (America/Los_Angeles). The original quiz is still in the repo; it is only hidden.

## Fastest restore (one change)

1. In `quote-form-config.js`, change:

   ```js
   window.CVPS_LEAD_FORM = "triton";
   ```

   to:

   ```js
   window.CVPS_LEAD_FORM = "quiz";
   ```

2. Commit and push to `main`. Netlify will redeploy.

   That hides the Triton form and shows the original quiz on `/quote/`. The contact page quote panel goes back to its “Get your quote” button, which links to `/quote/`. Quiz scripts load only in this mode.

## Other restore options

- Revert the lead-form commit on `main` and push.
- Reset `main` to the backup tag (this discards every commit after the tag):

  ```sh
  git checkout main
  git reset --hard quiz-backup-2026-12-03
  git push --force-with-lease origin main
  ```

  Only do a force-push if you are sure nothing else has landed on `main` since the backup.

The `quiz-version` branch also points at the same pre-change commit as the tag.

## What was left in place

- `quote/index.html` still contains the full quiz markup (`#quiz-legacy`, `pool-quiz`).
- `quote/quiz.js`, `quote-logic.js`, `quote.css`, and the Netlify quiz notification function are unchanged.
- Thank-you pages for quiz submissions are unchanged.
