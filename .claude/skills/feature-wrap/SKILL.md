---
name: feature-wrap
description: End a work session on this document editor by recording what is done, what is next and what is undecided. Use when stopping work or switching tasks, e.g. "/feature-wrap 12".
---

# Wrap up a session

1. Check the real state with `git status`, `git log --oneline origin/dev..HEAD` (`origin/main..HEAD` on a `hotfix/` branch) and any open pull request.
2. Draft a short note: **Done**, **Next**, **Open questions**, **Try by hand**. Say plainly if tests fail or work is uncommitted.
3. Show the note, then post it on the issue once the person agrees. Never include the contents of someone's documents or personal details.
4. If a rule was missing or wrong, propose the change to `AGENTS.md`.
5. Suggest a new session for the next task.
