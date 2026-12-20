# Report: taskmaster-v1

## Status
| Item | State | Notes |
|---|---|---|
| Mockups (Library, New game, Game, Task sheet, Hidden, Envelope) | Approved | Parchment + red, square corners |
| Mockups for the 8 added features (screens 7–15) | Approved | Built |
| Play | Done | Players, task count, types, Home-friendly, Skip played, Rotate Taskmaster, Secret reading, custom tasks; pick/swap/shuffle; Lock & Start; sealed envelope; timer 1/2/5/10m; 1–5 points, +1, DQ; judge doesn't score; team tasks; tie-breaker from the show's 59 real ones; champion; resumes after reload |
| Data | Done | All-time champion, games, tasks, average length, wins by person, score trend, every game newest first |
| Custom tasks | Done | Library + → write, type, home-friendly; Mine filter; delete with confirm |
| Web app (Vercel) | Done | Project taskmaster on team Polaris Outdoor, deploys on every push to main; Add to Home Screen ready (manifest, icon) |
| Repo scaffold, iOS workflow (Dominion pattern) | Done | Unsigned build until secrets are added |
| Saved data store (favorites, hidden, played, games) | Done | 5 unit tests pass |
| Task import | Done | 4,495 tasks from the TaskMaster.Info dump (snapshot 2026-09-22, episodes to Mar 2026). Wiki blocks bulk download, so not used. Dump saved in data/source/ |
| Library screen | Done | Search (exact phrase first), All/★/Prize/Live/More filters, favorite, hide + undo, Hidden view, task sheet, dark mode, Copy debug info. Tested at 402×874 and 375×667, no errors |
| Thinner type + theme | Done | Lighter weights (300–500) and 1.5px lines; theme Auto (follows iPhone) / Light / Dark in the menu; status bar follows the theme |
| TestFlight | On hold | Using the Vercel web app for now (Justin, 19 Dec) |

## Commits
- Scaffold: see git log.

## Tests
- Unit: 23 pass (store, SQL reader, library filters, game rules on real data).
- Click-through: tests/e2e-play.py plays a full 3-player game with rotating Taskmaster, +1, DQ, a reload mid-game, a tie, the tie-breaker and champion, then Data and custom tasks. No console errors.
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
- Web app data lives in the browser. Add it to the Home Screen: Safari can clear website data after 7 days unused, but not for Home Screen apps.

## Decided this round
- Players are saved and reused; tap a player chip to leave them out of a game.
- Rotate Taskmaster: task 1 judged by player 1, task 2 by player 2, and so on; the judge sits out of scoring and team tasks.
- Tie-breaker: random unplayed one of the show's tie-breaker tasks; you tap who won; no points added.
- Secret reading skips the judge; after everyone reads, the task card stays hidden until you tap Show it.
- Tie-breaker tasks never appear as normal game tasks.

## Round 2 (19 Dec)
| Item | State | Notes |
|---|---|---|
| Library filters | Done | One filter button inside the search bar opens a dropdown with everything: Show me (All/★/Mine/Hidden), Format ⓘ, Type ⓘ, Show. Count line shows what's on, with Clear |
| ⓘ for Format and Type | Done | Plain-English meanings |
| Play options | Done | One ⓘ for all five options |
| Exclude types | Done | Tap once include, again leave out (NO …), again clear |
| Players | Done | − / + sets how many; one name box each with a random color, tap the square to change it; names remembered |
| Tests | 25 unit pass; Library and full-game click-throughs pass, no console errors, no sideways scroll |

Decided (override if needed): within Format or Type any picked one matches; Format, Type and Show must all match. Home sits in the Type list. Blank names play as "Player N"; records add up by name.

## Round 3 (19 Dec)
| Item | State | Notes |
|---|---|---|
| Filter button centered | Done | Measured 0.5px off center |
| Filter panel fits the screen | Done | From search bar to tab bar; Clear and Done pinned; Done shows match count |
| Count line removed | Done | Search bar shows the count, live with filters |
| Nothing jumps | Done | Every scroll area keeps its place through taps and redraws; tested on iPhone SE size |
| Tabs keep their state | Done | Library scroll, filters and search kept when switching tabs (and after reload) |
| Tags | Done | 6,727 source tags (things, actions, describing words). Library: pick any. Play: include or leave out. With nothing typed, things are suggested first |
| Data | Re-imported | Adds each tag's word kind; tasks unchanged (4,495) |
| Tests | 28 unit pass; Library, full game and no-jump click-throughs pass, no console errors |

Open: the keyboard closes after tapping a tag (offered to keep it open).

## Round 4 (19 Dec)
| Item | State | Notes |
|---|---|---|
| App renamed "Your Time Starts Now" | Done | Header, browser tab, Home Screen name, manifest |
| Stopwatch icon F3a | Done | Header, favicon (clear background), Home Screen icon (on parchment; iOS can't show clear), envelope wax seal |
| Star and eye on the task | Done | Top right of the task sheet; the two big buttons are gone; no star on list cards |
| Tags on a task are buttons | Done | Tap opens the Library filtered to that tag |
| Tags narrow down | Done | Each picked tag must match; panel shows N / total; tags that still share tasks stay lit with counts and go first, the rest dim |
| Search bar edge to edge, filter button 44 wide and centered | Done | |
| Task text one size and weight | Done | 19px regular |
| Tests | 28 unit pass; Library, full game and no-jump click-throughs pass, no console errors |

Kept as is (ask to change): the "Rotate Taskmaster" option name and the TM badge on the judge.
