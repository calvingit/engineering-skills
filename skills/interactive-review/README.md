# Interactive Review

A GitHub-inspired, responsive HTML decision workspace. It complements the read-only code-review Skill instead of changing its verdict or starting a repair loop.

## Run

From the repository root with Node.js 22+:

```sh
node skills/interactive-review/render.mjs skills/interactive-review/example.json review.html
```

Open review.html in a browser. The example is fictional and all checks are NOT RUN. Use a real review JSON to create a real report.

Overview, before/after behavior, expandable code tour and evidence, blocking/undecided filters, per-finding disposition and rationale, overall decision, SHA-bound feedback JSON. Select feedback and copy manually. No network, account, backend, clipboard API, or storage is required. Refreshing the page loses unexported decisions.

## Report contract (v1)

See example.json for the complete shape. Required: schemaVersion (1), repository, title, baseSha and headSha (40 lowercase hex characters), summary, scope, verdict (APPROVE / REQUEST CHANGES / INCONCLUSIVE), changes, tour, evidence and findings arrays. demo is an optional boolean. Findings have stable unique IDs, severity (critical/high/medium/low), blocking boolean, location, impact, evidence and counterevidence. Evidence requires a title, type, status (PASS/FAIL/NOT RUN/INCONCLUSIVE), required boolean and details; optional output contains raw redacted text. A renderer rejects APPROVE with a blocker or non-passing required check. Validation is structural, not a proof of correctness. Explanations are not evidence. The page renders data as text and escapes embedded JSON. Do not put secrets in reports.

Human feedback is separate from AI verdict; approvalConflict is a warning, not a merge gate. A request to fix is not proof that a defect was fixed. Rejecting or accepting a finding requires re-evaluation before updating the verdict. Verify head SHA before acting. Never reuse example decisions.

## GitHub

See [PR Artifacts announcement](https://blog.github.com/changelog/2026-12-15-pull-request-artifacts-public-preview/). The renderer intentionally emits a single HTML file. Publishing and actual sandbox compatibility have not been tested; this release does not automate publishing or send review decisions to GitHub. Use official publishing instructions if authorized.

## Tests

The browser smoke test uses Python Playwright and /usr/bin/chromium in the Linux test environment. Run python skills/interactive-review/test.py there. It uses set_content with the exact rendered file because the test browser disallows file:// navigation. It checks filtering, dispositions, JSON, approval conflict, disclosure, narrow layout and JavaScript exceptions. Screenshots go to /mnt/data. Node rendering and Chromium smoke tests passed on the illustrative fixture on 2026-12-17. No live PR artifact, multi-browser compatibility, human usability study or model-driven generation was validated.

Future work: clickable commit-pinned source links, actual visual diff, interactive state machine, evidence attachments and GitHub sandbox verification. These are not v1 capabilities.
