---
name: feature-plan
description: Plan a change to this document editor from a GitHub issue or a short description, then stop for approval. Use before building any feature or fix, e.g. "/feature-plan 12".
---

# Plan a change

Do not edit code in this step.

1. Read the request. For an issue number, run `gh issue view <n>`, then `gh issue view <n> --comments`. If there is no clear "done when", propose one and ask.
2. Read only the code this touches, and find an existing pattern to copy.
3. Write a short plan in simple words:
   - what the user will see, including loading, empty and error states;
   - files to add or change;
   - tests, including one failure case;
   - risks and anything not included.
4. Cover each of these in the plan, or say it does not apply:
   - **Unsaved work:** can closing, opening another file, a crash or a failed save lose changes?
   - **Undo/redo:** is the change one sensible undo step, and does redo bring it back?
   - **Existing files:** do files people already have still open, and does saving keep content the editor does not understand?
   - **Import/export:** what happens to this in Word import and export, and what is lost on a round trip?
   - **Keyboard shortcuts:** which shortcut, does it clash with another, and is it in the tooltip and the ⌘K palette?
   - **Large documents:** does typing, scrolling and saving stay fast with hundreds of pages?
5. Ask for an OK and stop. Post the plan on the issue only if asked.
