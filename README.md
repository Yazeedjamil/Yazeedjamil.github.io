# Yazeed Hammad - Portfolio

Mechanical Design & BIM Engineer, Dubai UAE.

Live site: https://yazeedjamil.github.io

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
