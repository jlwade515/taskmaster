# Report: taskmaster-v1

## Status
| Item | State | Notes |
|---|---|---|
| Mockups (Library, New game, Game, Task sheet, Hidden, Envelope) | Approved | Parchment + red, square corners |
| Mockups for the 8 added features (screens 7–15) | Approved | Building next |
| Repo scaffold, iOS workflow (Dominion pattern) | Done | Unsigned build until secrets are added |
| Saved data store (favorites, hidden, played, games) | Done | 5 unit tests pass |
| Task import | Done | 4,495 tasks from the TaskMaster.Info dump (snapshot 2026-09-22, episodes to Mar 2026). Wiki blocks bulk download, so not used. Dump saved in data/source/ |
| Library screen | Done | Search (exact phrase first), All/★/Prize/Live/More filters, favorite, hide + undo, Hidden view, task sheet, dark mode, Copy debug info. Tested at 402×874 and 375×667, no errors |
| Thinner type + theme | Done | Lighter weights (300–500) and 1.5px lines; theme Auto (follows iPhone) / Light / Dark in the menu; status bar follows the theme |
| TestFlight | Waiting | Needs App Store Connect app + 4 repo secrets |

## Commits
- Scaffold: see git log.

## Tests
- Unit: 15 pass (store, SQL reader, library filters on real data).
- Click-through: tests/e2e-library.py (Playwright, 402×874 + iPhone SE). Last run: no console errors, no sideways scroll, hide/undo/reload persistence verified.

## Decided (override if needed)
- Bundle ID `com.wadeindustries.taskmaster`.
- Saved data lives in localStorage and Capacitor Preferences; the newest copy wins.
- Hiding a task also removes it from favorites.
- Home-friendly = the source's own 'hometasking' flag (706 tasks).
- 8 grouping-only rows from the source are left out of the Library (4,487 shown).
- Show codes: UK, AU, NZ, US, CA (Le Maître du Jeu), SE, NO, DK, FI, BE, NL, ES, PT, HR, IS, EE, FRINGE (2010–11 stage show), UK JR, FI JR.
- Fixed a font bug: the earlier weight change had pointed several weights at the heaviest font file.
- Library rows show the whole brief (3 lines), not just its first line.

## Open questions for Justin
- Approve screens 7–15 of the mockups.
- TestFlight: create the app in App Store Connect (bundle ID com.wadeindustries.taskmaster) and add the 4 secrets to this repo.
