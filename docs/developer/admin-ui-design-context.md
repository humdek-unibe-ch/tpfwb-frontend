# Admin UI design context (impeccable, PRODUCT.md, DESIGN.md)

Audience: frontend developers and anyone who asks an AI coding agent to build or review an admin screen.
Status: active.
Applies to: frontend 0.2.1 and later.
Last verified: 2026-12-31.
Source of truth: `.agents/skills/impeccable/`, `PRODUCT.md`, `DESIGN.md` and the "Admin UI Consistency Rules" in `AGENTS.md`.

Admin screens are built and reviewed with one design skill and two short context files in the repository root. The skill brings the design method; the two files bring what is specific to TPF Workbench, so any agent produces screens that look and behave like the rest of the admin.

## The three parts

| Part | What it is | What it answers |
|---|---|---|
| `.agents/skills/impeccable/` | A design skill in the open Agent Skills format: a `SKILL.md` with the method (plan, build, critique, audit, polish) and a `reference/` folder it reads as needed. | *How* to design well. |
| `PRODUCT.md` | Who uses the admin, on what devices, and the product principles. | *For whom* and *why*. |
| `DESIGN.md` | The admin look: the three accents, sizes, text and states of the theme file, the shared parts to build from, layout rules, and the do's and don'ts. `.impeccable/design.json` is its companion file for the skill's tools. | *What it must look like* here. |

`AGENTS.md` tells every agent to use the skill for admin and plugin admin screens. Where the skill and `AGENTS.md` disagree, `AGENTS.md` wins.

## Using it with your agent

The skill is plain Markdown, so every agent can use it:

- **Agents that read `AGENTS.md`** (Codex, Cursor, GitHub Copilot, Gemini CLI, OpenCode and others) are told there to read `.agents/skills/impeccable/SKILL.md` before admin UI work.
- **Agents that load skills from `.agents/skills/`** (such as Codex) also find it as a skill on their own.
- **Claude Code** reads `AGENTS.md` through `CLAUDE.md`; `.claude/skills/impeccable/SKILL.md` is a short pointer to the same folder so it is also available as `/impeccable`.
- **Any other agent:** tell it to read `.agents/skills/impeccable/SKILL.md`, `PRODUCT.md` and `DESIGN.md` first.

Ask with a command and a target, for example:

- "impeccable critique the scheduled jobs screen": a UX review with scores.
- "impeccable audit the groups list": accessibility, responsive and performance checks.
- "impeccable polish the participant timeline": a final pass before shipping.
- "impeccable shape a screen for ...": plan a new screen before writing code.

The full command list is in `.agents/skills/impeccable/SKILL.md`.

## What is installed and what is not

The skill comes from the npm package `impeccable` at a fixed version (see `.agents/skills/impeccable/NOTICE.md`), installed as one copy for all agents. It includes the launcher (`.agents/skills/impeccable/scripts/impeccable`, and `impeccable.cmd` beside it), which downloads a checked engine program once into the user folder and runs it without a sandbox. The launcher gives the skill its context loading, the anti-pattern detector and live mode.

Live mode: start the dev server, then ask the agent for "impeccable live". Open the page it names, click an element, say what to change and press Go; the agent hot-swaps a few variants into the page to flip between, and you accept or discard one. Its working files stay under `.impeccable/`, which git ignores (except `design.json`).

The skill's editor hooks are left off on purpose. Do not turn them on without reading `reference/hooks.md` and agreeing it in review.

## Where the look is set

The admin no longer uses Mantine's defaults. One theme file sets every colour, font size, corner and state: `src/app/components/cms/admin-shell/theme/adminTheme.ts`. A screen sets none of its own, and a test refuses it in redesigned files (see [Styling system](./styling-system.md), "The gate"). `DESIGN.md` describes the result; when both disagree, the theme file is right and `DESIGN.md` is fixed.

There is no demo page of the look. The clickable demo and the page of shared parts helped while the theme and the menus were built and are deleted (D403); a demo of a later screen goes the same way, in the task that builds the real screen. `e2e/admin/admin-look.spec.ts` and `admin-frame.spec.ts` picture and measure the real screens.

## Keeping the files true

- Change `DESIGN.md` and `.impeccable/design.json` in the same change as the theme file.
- Change `DESIGN.md` in the same change as a shared part (a new prop, a new shared component, a changed default), so the next screen uses it. Its list "Which component for what" names one component per job; a new shared component gets its row after the user's OK on the demo it comes from.
- When a review finds the same mistake twice, add it to "Do's and Don'ts" in `DESIGN.md`.
- Keep both files general: rules that only fit one screen belong in that screen's code or docs, not here.
- Change `PRODUCT.md` only when the users, devices or principles change.
- Keep one copy of the skill: update `.agents/skills/impeccable/`, never a second copy in an agent's own folder.
