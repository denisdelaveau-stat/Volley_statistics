---
name: before-after
description: Before/after screenshots of a visual change of Volley Horizon (main against the working branch) on iPhone 13, iPad and computer, compared pixel by pixel, shown side by side in one private page for the product owner to validate. Use before committing any change of CSS, layout or visible text, or when the user asks for « avant/après ».
argument-hint: "[--only home,coach,capture,spectator] [title]"
---

# Before / after (SYS-FACTORY-14)

Rule of the product owner: no visual change is committed before he has seen it. Report in French.

## 1. Two sides
- After: the working tree of the branch (with the change, not committed yet is fine).
- Before: a worktree of `main` in the scratchpad:
  `git worktree add <scratchpad>/wt_before origin/main` (remove it at the end with `git worktree remove`, never `rm`).

## 2. Screenshots
Choose `--only` from the screens the change touches: `home`, `coach`, `capture`, `spectator`, `console` (all of them
when a shared stylesheet changes). `console` takes every page of the club console, the sheet of a match and the
invitation window, in light and dark, on the data of `CONSOLE_STUBS`: no capture script to write by hand.
```
python .claude/skills/before-after/shots.py <scratchpad>/wt_before <scratchpad>/ba/before --only <areas>
python .claude/skills/before-after/shots.py .                      <scratchpad>/ba/after  --only <areas>
```
Run the two sides at the same time (two background shells, SYS-FACTORY-44) and, while they run, the targeted tests of
the change. Each side uses its own `tests/support` helpers, so the fixtures are the same. Devices: iPhone 13 (390 × 844),
iPad landscape and portrait, computer; Coach View on iPad only. Theme Nuit by default (`--theme`).
Two runs of the same code give identical pixels: any difference is a real change.

## 3. Compare and show
```
python .claude/skills/before-after/compare.py <scratchpad>/ba/before <scratchpad>/ba/after <scratchpad>/ba/cmp --title "<lot> : <change>" --note "<what changed, in one sentence>"
```
Then publish `<scratchpad>/ba/cmp` (index.html and the PNG files) as one private artifact with `publish_files`
(title = the `--title`), look at the images yourself first, and give the user:
- the link;
- the changed screens grouped by area, and what to look at first (the riskiest screen);
- what you saw: broken layouts, overflows, text cut, or none.

## 4. Wait
Ask for validation in one sentence, alone in its paragraph. Do not commit before the answer. Options to offer when
something looks wrong: adjust, or keep the exception for that screen.
