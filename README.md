# Yazeed Hammad - Portfolio

Mechanical Design & BIM Engineer, Dubai UAE.

Live site: https://yazeedjamil.github.io

## What is here
- `index.html` - the portfolio (one file, images inline). Only its Tools section is generated (between the
  `TOOLS:BEGIN / TOOLS:END` markers, plus its CSS and script blocks); everything else is hand-made.
- `tools/<tool>.html` - one page per tool: `ssi`, `exporter`, `parameter-autofill`, `view-sheet-managers`, `floor-sync`, `level-sync`.
- `assets/tools.css`, `assets/tools.js` - shared by the tool pages (no library).
- `images/tools/<tool>/` - the tool pictures (written by the build, do not edit by hand).

The build scripts live outside this repo, in `CV and Portfolio\_build_site\`.

## Add a tool screenshot
1. Put the picture in `CV and Portfolio\images\tools\<tool>\` (`exporter`, `view-sheet-managers`, `ssi`,
   `parameter-autofill`; a folder named with "export", "sheet", "view", "aldar", "dhre" ... also works).
   Pictures are shown in file-name order; the caption is the file name (`02 Sheet list - renamed.png` reads
   "Sheet list: renamed"), or write `file name | caption` lines in a `captions.txt` in the same folder.
   For the Exporter and the View & Sheet Managers your pictures replace the drawn placeholders.
2. From `CV and Portfolio\` run `py -3.14 _build_site\build.py` (recompresses to max 1600 px JPEG, writes the
   pages and the Tools section).

Keep project, client and drawing names out of every picture (crop or blur them first).

## Check
`py -3.14 _build_site\check.py` - headless Edge: renders at 375 / 768 / 1440 into `_build_site\_renders\`,
console errors, overflow, broken images, links, motion end states, the home page outside Tools unchanged,
JS disabled, privacy words, sizes. It must end with `RESULT: PASS`.

## Publish (after review)
The work is on the branch `tools-b`. To publish: `git checkout main`, `git merge tools-b`, `git push`.
GitHub Pages serves `main` from the root (`.nojekyll`).

## quicktools/ - Quick Tools remote (the phone page)

A static page that starts one of a PC's saved Quick Tools export sets from a phone. The PC runs the set exactly as a
scheduled run of it, in a background Revit; the phone sends nothing else (no model, sheet, profile, folder or setting).

- Sign in with an email and a 6-digit code.
- PCs: one row per PC (online, busy, or offline with the time it was last seen) and how many export sets it lists.
- A PC's export sets: a table of set, models, formats and folder; a set that cannot run from the phone is listed with
  its reason and has no Export.
- One set before Export: how many of its models will be exported, and the models the PC said it would leave out
  (for example SAMPLE-ME-00001 in SAMPLE-SET-A on SAMPLE-PC), with the PC's reason. Export, and an email of the result.
- The run and the finish: the totals, then one row per model with the PC's own words and its files; the time taken,
  the folder, the report's file name and the OneDrive link when there is one.
- History, sign out, sign out everywhere.

The server address is set in `quicktools/config.js` (`exec`, blank until release). The contract the page follows is in
the Quick Tools repo, `backend/client-contract.md`, "Remote export from a phone".
