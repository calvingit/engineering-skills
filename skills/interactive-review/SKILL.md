---
name: interactive-review
description: Generate a self-contained interactive HTML review for humans from a scoped code review, behavior changes and real verification evidence. Use for visual PR review, review artifacts and human finding decisions.
---

# Interactive review

Present the review for human understanding and decision-making. Do not replace the source diff, invent evidence or change reviewed code. Do not approve, merge or publish unless explicitly authorized.

1. Establish repository, full base/head SHAs, scope, requirements and reviewed revision. If no committed revision represents the worktree, do not mislabel it as a committed report; ask for a suitable revision.
2. Use the existing code-review Skill (if available) or an existing scoped review. Preserve its verdict and stable finding IDs. Explain before/after behavior, relevant architecture and important paths in a short code tour. Do not invent findings to populate the report.
3. Record acceptance checks and actual evidence separately from explanations. Include source locations, trigger, consequence and counterevidence for each admitted finding. Only mark PASS/FAIL for observed checks; use NOT RUN or INCONCLUSIVE otherwise. Do not include secrets or sensitive logs. Explicitly mark synthetic examples with demo: true.
4. Follow example.json for the v1 data format. Use arrays even when empty. Save the input JSON outside the reviewed source tree unless requested otherwise. Render using the script in this Skill: node render.mjs REPORT.json review.html. Open the rendered output and exercise the relevant interactions when browser tooling is available.
5. Give the user the HTML and its reviewed SHA. The user's feedback is a draft JSON, not a GitHub review or an authorization to fix everything. Validate the repository and SHAs against the current target before consuming feedback. Treat approvalConflict, unresolved required evidence and requests to accept risk as requiring explicit human judgment. Never promote a contradictory draft to APPROVE.
6. If explicitly asked to publish, consult current GitHub PR Artifacts documentation and use a supported publisher. Confirm the PR, SHA and artifact name, and verify rendered interaction. Otherwise keep the report local.

Use the user's language for report data; the v1 UI labels are English. No external runtime dependencies or network requests are needed for rendering. See README.md in this directory for the format and limitations.
