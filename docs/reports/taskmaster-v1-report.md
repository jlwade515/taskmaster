# Report: taskmaster-v1

## Status
| Item | State | Notes |
|---|---|---|
| Mockups (Library, New game, Game, Task sheet, Hidden, Envelope) | Approved | Parchment + red, square corners |
| Mockups for the 8 added features | Not started | Next |
| Repo scaffold, iOS workflow (Dominion pattern) | Done | Unsigned build until secrets are added |
| Saved data store (favorites, hidden, played, games) | Done | 5 unit tests pass |
| Task import from taskmaster.wiki | In progress | Sample run first, then full import |
| Library screen | Not started | |
| TestFlight | Waiting | Needs App Store Connect app + 4 repo secrets |

## Commits
- Scaffold: see git log.

## Decided (override if needed)
- Bundle ID `com.wadeindustries.taskmaster`.
- Saved data lives in localStorage and Capacitor Preferences; the newest copy wins.
- Hiding a task also removes it from favorites.

## Open questions for Justin
- Which tasks count as "Home-friendly" (needs a rule you sign off).
