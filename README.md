# Yazeed Hammad - Portfolio

Mechanical Design & BIM Engineer, Dubai UAE.

Live site: https://yazeedjamil.github.io

## What is here
- `index.html` - the portfolio (one file, images inline). Only its Tools section is generated (between the
  `TOOLS:BEGIN / TOOLS:END` markers, plus its CSS and script blocks); everything else is hand-made.
- `tools/<tool>.html` - one page per tool: `ssi`, `exporter`, `parameter-autofill`, `view-sheet-managers`.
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
