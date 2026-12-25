<!--VITE PLUS START-->

# Using Vite+, the Unified Toolchain for the Web

This project is using Vite+, a unified toolchain built on top of Vite, Rolldown, Vitest, tsdown, Oxlint, Oxfmt, and Vite Task. Vite+ wraps runtime management, package management, and frontend tooling in a single global CLI called `vp`. Vite+ is distinct from Vite, and it invokes Vite through `vp dev` and `vp build`. Run `vp help` to print a list of commands and `vp <command> --help` for information about a specific command.

Docs are local at `node_modules/vite-plus/docs` or online at https://viteplus.dev/guide/.

## Built-in Commands vs Scripts

`vp <name>` runs a built-in command. `vp run <name>` runs a `package.json` script or a `vite.config.ts` task. Scripts cannot overwrite built-ins, so `vp dev` and `vp run dev` may do different things. Check `package.json` and `vite.config.ts` first, and run `vp run <name>` when the project defines a script or task with that name.

## Imports

Import `defineConfig` from `vite-plus` in `vite.config.ts`. Import test APIs from `vite-plus/test`, for example `import { describe, expect, it } from 'vite-plus/test'`, not from `vitest`. A single `vite-plus` install provides them.

## Running Scripts

Run TypeScript and JavaScript files with `vpx <file>`, for example `vpx ./scripts/seed.ts --dry-run`. It handles enums, decorators, JSX, and tsconfig `paths`, so do not add `tsx` or `ts-node` to run scripts. `vpx --watch <file>` reruns the file when a file it uses changes, in place of `tsx watch`. `vp node <file>` runs plain Node.js.

## Tool Versions

Run `vp toolchain` to show versions and relationships in the active Vite+
release. Add a tool name to select part of the graph. For example, run
`vp toolchain vite`. Use `--global` to ignore the local `vite-plus` package. Use
`vp why <package>` to show the package-manager dependency graph.

## Review Checklist

- [ ] Run `vp install` after pulling remote changes and before getting started.
- [ ] Run `vp check` and `vp test` to format, lint, type check and test changes.
- [ ] Check if there are `vite.config.ts` tasks or `package.json` scripts necessary for validation, run via `vp run <script>`.
- [ ] If setup, runtime, or package-manager behavior looks wrong, run `vp env doctor` and include its output when asking for help.

<!--VITE PLUS END-->

# Agent Workflow: plan, check, implement

Work in this order. It keeps changes right the first time and keeps context (tokens) small.

## 1. Plan (before touching code)

- Restate the task in one or two lines. If a requirement is genuinely ambiguous, ask one question before starting, not halfway through.
- For anything touching 3+ files, a new feature, or a new pattern: use plan mode (Shift+Tab in Claude Code) and get the plan approved first. Small, obvious fixes skip this step.
- A plan lists: files to change or create, the `ui/` components and tokens to use, the states to design (loading, empty, error), and how you'll verify. Keep it short.

## 2. Check (read only what you need)

- Search before reading: `rg` for the symbol or class, then read just the relevant lines, not whole files.
- Reuse before writing: check `src/components/ui/`, `src/components/`, `src/hooks/`, `src/lib/format.ts` and the nearest existing feature (e.g. `src/features/editor/`) for a pattern to copy.
- Don't re-read a file you just read or edited, and don't re-derive what this file already states.
- For broad searches across many files, delegate to a subagent (Explore) and keep only its conclusion.

## 3. Implement

- Change only what the plan names. No drive-by refactors; mention them instead.
- Follow the Design System below. The Claude Code hook lints each edited file. Fix what it reports right away.
- Verify narrow, then wide: `vp lint <file>` while iterating, then `vp check` and `vp test` once at the end.
- Report in a few lines: what changed, what you verified, anything skipped or left to decide.

## Keeping context small

- Run `/compact` after each finished milestone (plan approved, feature done), and `/clear` when switching to an unrelated task.
- Keep command output short: pipe through `tail`, `head` or `grep` rather than dumping full logs.
- When compacting, keep: the approved plan, files changed and why, decisions the user made, open TODOs and failing checks. Drop: file contents, full command output and exploration dead ends.

# Branches

- `main` is production and `dev` is development. Never commit or push to either; both change only by pull request.
- Normal work: branch from `dev` as `<type>/<issue>-<short-name>` and open the pull request into `dev`. Types: `feature`, `fix`, `chore`, `docs`, `refactor`, `perf`, `test`, `build`, `ci`, `style`.
- Only `release/<x.y.z>` (from `dev`) and `hotfix/<name>` (from `main`) merge into `main`. Afterwards, bring `main` back into `dev`.
- Use the `branch-workflow` skill for the exact steps. The rules live in `scripts/branch-rules.sh`; change them there, with the test next to it.

# Skills

Skills live in `.claude/skills/`. `feature-plan`, `feature-build`, `feature-wrap`, `branch-workflow` and `enforcing-solid-dry` are ours. The rest come from other people and are listed in `skills-lock.json`.

**This file wins.** When a skill disagrees with `AGENTS.md`, follow this project and ignore that part of the skill. In particular:

- **All UI is built with shadcn.** For any UI work, load the `shadcn` skill as well as any design skill. `ui-ux-pro-max` and `frontend-design` help decide what a screen needs; `shadcn` decides which component to use and how to write it. When they disagree, follow this file first, then `shadcn`, then the design skill.
- `shadcn`: run its commands from the repo root, where `components.json` is, with `vpx shadcn`, which uses the version locked in `pnpm-lock.yaml`. Never use `npx shadcn@latest`; it downloads unreviewed code. Start with `vpx shadcn info --json`, because we removed the skill's own automatic call. UI primitives are in `src/components/ui/`, imported as `@/components/ui/*`. Add components only from the official `@shadcn` registry unless a person approves another source, and read them with `--view` first. Never run `init`, `apply` or `add --overwrite` unless a person asks; they can replace our tokens and components.
- `frontend-design`: use it for layout, hierarchy and wording. Colors, fonts, radius and spacing come from the Design System below, not from the skill.
- `ui-ux-pro-max`: use it to look up UX, accessibility, form, table and chart advice, e.g. `python3 -B .claude/skills/ui-ux-pro-max/scripts/search.py "keyboard shortcuts" --domain ux` from the repo root (or `--stack shadcn`, `--stack react`). Its searches stay on this computer. Never use `--design-system`, `--persist`, `--tokens` or `--force`: we already have a design system. Ignore its palettes, fonts, icon sets, GSAP and landing-page advice. Its `--stack shadcn` results mix in advice for other setups, so translate it to ours:
  - Composition: the `render` prop, never `asChild`. `Accordion` takes `multiple`, not `type` or `collapsible`.
  - Commands: `vpx shadcn` as above, never the `npx shadcn@latest` it prints.
  - Chart colors: `var(--chart-1)` and the other tokens, never the hex values in its examples.
- `enforcing-solid-dry`: use it when writing, refactoring or reviewing code. Its "Rule of Three" gives way to our rule for UI: extract a pattern once it repeats in 2+ features. Its refactoring advice covers only code the plan names.
- `karpathy-guidelines`: use it with `enforcing-solid-dry` when writing, refactoring or reviewing code, to keep changes small and checked. Its "no abstractions for single-use code" does not override the Design System: Tauri wrappers, shared `format.ts` helpers and `ui/` components are still required. Ask questions and get plans approved as described in Agent Workflow above.
- Example code in a skill is not project code. Before writing an example or using one, check this repo for the real API and adapt it to the Design System. Today, toasts are `toast.add({ title, type })` from `@/components/ui/toast` (never Sonner or `toast.success()`), and `cn` is imported from `"cn"`.

**Skills cannot run commands by themselves.** `.claude/settings.json` turns off commands that run while a skill loads, blocks unpinned `shadcn` downloads, and asks a person before `shadcn` or `skills` commands. Do not loosen these settings or work around them.

Adding a skill, only when a person asks:

1. Run `pnpm dlx skills add <owner>/<repo> --skill <name> --agent claude-code` from the repo root. Don't copy the folder by hand: `vite.config.ts` reads `skills-lock.json` to leave installed skills out of lint and format.
2. Read its `SKILL.md` and scripts, and the installer's security results, before using it. Skills run with the agent's permissions. Tell the person about any alert.
3. If it disagrees with this file, add a line to the list above.
4. Run `vp check`. When a person approves the commit, commit the skill folder and `skills-lock.json` together.

Never edit an installed skill, because updates overwrite it. One exception, approved by a person: in `shadcn/SKILL.md` we removed the `allowed-tools` line and the automatic `npx shadcn@latest info` call, because they run unreviewed code. Remove them again after every `shadcn` skill update. Update with `pnpm dlx skills update <name>` and remove with `pnpm dlx skills remove <name>`, so `skills-lock.json` stays right.

# Design System

This is a desktop document editor (Tauri 2 + React 19, Tiptap/ProseMirror) with Word import/export. Every screen must look like part of one product. These rules apply to all UI code; most of them are enforced by `vp check` (see **Guardrails** below).

## Stack facts

- **shadcn/ui, `base-nova` style, built on Base UI (not Radix).** Primitives live in `src/components/ui/`. Composition uses the `render` prop, not `asChild`:
  `<TooltipTrigger render={<Button size="icon-sm" />} />`.
- **Tailwind CSS v4, CSS-first.** All tokens are CSS variables in `src/styles/App.css` (`:root` + `.dark`), mapped in `@theme inline`. There is no `tailwind.config.js`.
- **Icons:** `@tabler/icons-react` only.
- **Class merging:** `import { cn } from "cn"`.
- **Theme:** `useTheme()` from `@/components/theme-provider` (`light` | `dark` | `system`).

## 1. Use shadcn components first

- Before building any UI element, check `src/components/ui/`. If it exists there, use it.
- Missing component → add it with the CLI: `vpx shadcn add <name>`. Do not hand-write a look-alike.
- In feature code, never use raw `<button>`, `<input>`, `<select>`, `<textarea>`, `<dialog>`, `<table>` or custom popovers/menus. Use `Button`, `Input`, `InputGroup`, `Select`/`NativeSelect`/`Combobox`, `Textarea`, `Dialog`/`Sheet`/`Drawer`, `Table`, `Popover`, `DropdownMenu`, `ContextMenu`.
- Never import `@base-ui/react` or `@radix-ui/*` outside `src/components/ui/` (lint error).
- Edit files in `src/components/ui/` only for **app-wide** changes (e.g. a new `cva` variant used in several places). For one-off tweaks, pass `className` at the call site.
- If a pattern repeats in 2+ features, extract it to `src/components/<name>.tsx`, built from `ui/` primitives.

## 2. Use tokens, never raw values

- **Colors: semantic tokens only.** `bg-background`, `bg-card`, `bg-muted`, `bg-primary`, `text-foreground`, `text-muted-foreground`, `border-border`, `ring-ring`, `text-destructive`, `bg-sidebar`.
  - Status: `success` (saved, exported), `warning` (unsaved changes, pending), `info`, `destructive` (delete, error, discard). Use tinted surfaces like `bg-success/10 text-success`.
  - Not allowed: hex/rgb/oklch in classNames or styles, Tailwind palette colors (`bg-blue-500`, `text-gray-400`), `bg-white`/`bg-black`.
  - Need a new color? Add a variable to both `:root` and `.dark` in `App.css`, map it in `@theme inline`, then use it.
- **Brand and surfaces:** one brand hue drives `primary`, `ring`, `chart-*` and the faint tint in every neutral. Change it only via `--brand-hue` in `App.css`. Users can switch accent, corner radius, font and layout in the Appearance menu (`src/components/appearance/`). To add an option, add it to the preset lists in `appearance.ts`. Never hard-code a hue, radius or font family in a component. For shell decisions (sidebar or not, toggles, borders) use `useLayout()` and its traits from `LAYOUT_TRAITS`; never check layout ids in feature code. Navigation items live in `src/components/navigation.ts` and are shared by the sidebar and the top nav. Surfaces from back to front: `bg-sidebar` (app frame and title bar) → `bg-background` (inset content panel) → `bg-card` → `bg-popover`. Don't skip levels, e.g. no `bg-sidebar` inside a card.
- **Dark mode is automatic through tokens.** Don't add `dark:` color overrides in feature code. (`dark:` inside `ui/` is fine.)
- **Spacing and sizing:** the Tailwind scale (`p-4`, `gap-2`, `h-9`, `size-4`, `w-17`). Avoid arbitrary values (`p-[13px]`, `h-[18px]`). When the IDE suggests a canonical class, use it. Arbitrary values only for layout math, e.g. `w-[min(440px,38vw)]`.
- **Radius:** `rounded-sm|md|lg|xl` (driven by `--radius`). No `rounded-[7px]`.
- **Typography:** `text-xs` (meta, badges), `text-sm` (default UI text), `text-base`, `text-lg`/`text-xl` (section titles), `text-2xl`+ (page titles, big totals). Weights: `font-normal`, `font-medium`, `font-semibold`. Use `tabular-nums` for prices, quantities and totals.
- **Icons:** `size-4` by default, `size-3.5` in dense or small controls, `size-5` for emphasis. Icons in a `Button` size themselves automatically.
- **Elevation:** borders first (`border`, `border-b`), then `shadow-xs`/`shadow-sm`. No heavy shadows or gradients.
- **Border levels:** app-shell dividers (sidebar edge, title bar, top nav, inset panel) use `border-sidebar-border`/`ring-sidebar-border`. Content (cards, tables, inputs) uses `border-border`. Only floating overlays (menus, popovers, dialogs) get the stronger `ring-foreground/10`.

## 3. Layout and app shell

- `app.tsx` owns the shell: `TitleBar` on top, content below. The root is `h-screen overflow-hidden`, so **each page scrolls its own region** with shadcn `ScrollArea` (never a bare `overflow-auto` on a page or panel; native scrollbars are only fine inside small widgets like a `<select>`). The body never scrolls.
- Never put content or interactive elements on top of the title bar. Its drag behavior skips `button, a, input, [role=button], [data-no-drag]`.
- Design for the minimum window (900×600) up to full screen. Use `flex`/`grid` with `min-w-0` and `truncate`. Avoid fixed widths for content.
- Page structure: page header (title + primary action on the right), then content. Standard page padding is `p-6`, with `gap-4`/`gap-6` between sections.
- Navigation: use the `Sidebar` component. Use `ResizablePanelGroup` for split views like the document and its properties panel.

## 4. Editor usability

- **Ribbon and toolbars:** dense controls use `size="sm"`/`icon-sm` with `size-3.5` icons; keep related controls grouped and separated with `Separator`. Keep spacing between tap targets at `gap-1` or more.
- **Keyboard-first:** every frequent action has a shortcut. Show it with `Kbd` in tooltips and menus, and register it in the ⌘K command palette with `useRegisterCommands` (`src/hooks/use-command-registry.ts`). Use `⌘` on macOS and `Ctrl` elsewhere (`modKey` from `use-app-window.ts`).
- **Numbers:** never format by hand. Use the shared `Intl.NumberFormat` helpers in `src/lib/format.ts` (`formatNumber`, `formatPercent`; add new ones there). Show counts, page numbers and zoom with `tabular-nums`.
- **Dates:** `date-fns`.

## 5. Every state is designed

- **Loading:** `Skeleton` matching the final layout (`Spinner` only inside buttons or small inline spots).
- **Empty:** `Empty`, with an icon, a one-line explanation and a primary action.
- **Error:** `Alert variant="destructive"` with a retry option.
- **Feedback:** `toast` for completed actions. Never use `alert()`.
- **Destructive actions** (delete a document, discard unsaved changes) must be confirmed with `AlertDialog`, using a `destructive` button.
- **Disabled and pending:** disable the button and show a `Spinner` inside it. Don't hide the button.

## 6. Forms

- Build forms from `Field`, `Label`, `Input`/`InputGroup`, `Select`, `Checkbox`, `Switch`, `RadioGroup`, `Textarea`.
- Mark invalid fields with `aria-invalid` (the components style it). Show the error message under the field.
- The primary submit button goes last (bottom-right). Secondary actions use `variant="outline"` or `"ghost"`.

## 7. Accessibility

- Every icon-only button needs an `aria-label` and a `Tooltip`.
- **Cursors:** everything clickable shows a pointer and anything disabled shows not-allowed. Both come from global rules in `App.css` (`@layer base`), so don't add `cursor-pointer` per component. Never put `cursor-default` on an interactive element; it overrides the global rule. Custom clickable elements need a proper role (`role="button"`, etc.) to get the pointer.
- Never remove focus styles. Everything must work with the keyboard alone.
- Don't use color as the only signal: pair status colors with text or an icon (e.g. a `Badge` that says "Unsaved").
- Check contrast in **both** light and dark themes.

## 8. Code structure

- File names in kebab-case. Components in PascalCase, using named exports.
- `src/components/ui/`: shadcn primitives only.
- `src/components/`: shared app components (title bar, theme, app-wide patterns).
- `src/features/<feature>/`: feature screens and their local components and hooks (e.g. `features/editor/`).
- `src/hooks/use-*.ts`: shared hooks. `src/lib/`: pure helpers.
- Import with the `@/` alias, never long relative paths into `components/ui`.
- Talk to Tauri (`@tauri-apps/api`) through small wrappers or hooks, like `use-app-window.ts`. Keep the UI working in plain `vp run dev` (browser) by checking `isDesktop`.

## Guardrails (what enforces these rules)

| Where                           | What runs                                                                                                               |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Editor                          | Oxc format + fix on save (`.vscode/settings.json`)                                                                      |
| Claude Code                     | `.claude/hooks/lint-edited-file.sh` lints every file an agent edits; `guard-branch.sh` blocks edits on `main` and `dev` |
| `pre-commit`                    | Branch rules, then `vp staged`: format, fix, lint and type-check staged files                                           |
| `commit-msg`                    | Conventional Commits: `type(scope)?: summary`                                                                           |
| `pre-push`                      | Branch rules (no direct push to `main` or `dev`), then `vp check` + `vp test`                                           |
| CI (`.github/workflows/ci.yml`) | `vp check`, `vp test`, `vp build`; `cargo fmt --check`, `cargo clippy -D warnings`; branch rules on pull requests       |

- **Lint config** is the `lint` block in `vite.config.ts`: type-aware checks, React hooks, a11y, `no-floating-promises`, `switch-exhaustiveness-check`, kebab-case file names, named exports only, no import cycles, and the restricted imports (Base UI/Radix outside `ui/`, other icon/class/date libraries, `@tauri-apps/*` outside wrappers, deep `../../` imports).
- **Design rules** are a local Oxlint plugin, `lint/design-system.js` (tests next to it). The `design/*` rules: `no-raw-elements`, `no-raw-colors` (palette classes, hex/rgb/oklch in classes and `style`), `no-dark-variant` (color utilities), `no-arbitrary-values` (lengths, radius, fonts), `no-cursor-classes`, `no-native-scroll`, `no-heavy-elevation`, `icon-button-label`, `no-manual-number-format`. They read `className`, `cn()`/`cva()` arguments and `*_CLASS` constants. `src/components/ui/` is exempt.
- **TypeScript** is strict, plus `noUncheckedIndexedAccess`, `noImplicitReturns` and `noImplicitOverride`.
- **Runtime:** a page that throws renders `ErrorPage` inside the shell (`defaultErrorComponent` in `router.tsx`). The Tauri webview has a strict CSP (`tauri.conf.json`); loading anything from a new origin means adding it there.
- **Escape hatch:** when a rule is wrong for one spot, disable it on that line only and say why in a comment above it:
  ```tsx
  // Swatch previews the raw accent color.
  // oxlint-disable-next-line design/no-raw-colors
  ```
  Never disable a rule for a whole file, and never edit `vite.config.ts` to silence a rule for feature code. If a rule keeps getting in the way, fix the rule (and its tests).
- Adding a design rule: add it to `lint/design-system.js` with tests in `lint/design-system.test.ts`, enable it in `vite.config.ts`, and document it here.

## Done checklist for UI changes

- [ ] Only `ui/` components and semantic tokens; no raw colors or arbitrary sizes.
- [ ] Looks right in light **and** dark, at 900×600 **and** full screen.
- [ ] Loading, empty and error states handled; destructive actions confirmed.
- [ ] Icon buttons have labels and tooltips; works with the keyboard.
- [ ] `vp check` and `vp test` pass.
