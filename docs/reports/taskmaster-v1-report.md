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

## Round 5 (20 Dec)
| Item | State | Notes |
|---|---|---|
| Tasks numbered by air date | Done | #1 is the first task aired; the Library is in that order; number shows on rows and the task |
| Tags behind + TAGS | Done | Collapsed by default |
| Red YOUR TIME **STARTS** NOW button | Done | Replaces the brief's closing line (still read out in the game envelope) and runs that one task |
| Smart timers | Done | Countdown 1,704 (can't pause, only Cancel task) · stopwatch per player 1,335 (fastest/longest wins fill in points; 102 stop at a time limit) · knock-out 216 · no timer 1,421 (+ STOPWATCH) |
| Players and scores | Done | One player list shared by Play and quick runs; the same 1–5 / +1 / DQ rows everywhere, now with a camera button |
| Photos and videos | Done | Tagged to player, task and run or game, with date; rotate, crop, change player, save to phone, delete. Kept on the phone that took them |
| Host setup | Done | Where it was on the show, how the brief was presented, Get ready checklist (EST), show notes (may spoil) |
| Setup and length for every task | Done | All 4,460 tasks with a brief rated by helper agents; marked EST. Your own timings replace the length as you play |
| Setup and Length filters | Done | Library filter panel and Play setup |
| Data | Done | Tasks played list; each opens its history: quick runs and games, scores, photos, videos |
| Tests | 39 unit pass; Library, game, no-jump and round 5 click-throughs pass at 402×874 and 375×667, light and dark, no console errors |

Decided (override if needed): countdowns can't end early; quick runs are saved to Data next to games; a stopwatch that hits the time limit scores no auto points.

## Round 5b (20 Dec)
| Item | State | Notes |
|---|---|---|
| Library filters: tap to include, again to leave out, again to clear | Done | Format, Type, Setup, Length, Show and Tags, same as Play. Left-out shows as "NO X" in dark. Kept after reload |
| Tests | 40 unit pass; leave-out click-through passes, no console errors |

## Round 6 (20 Dec)
| Item | State | Notes |
|---|---|---|
| Pencil next to star and eye | Done | Edits the task text; used everywhere (Library, search, task, timers, game envelope). EDITED tag on the task |
| Host setup: task at the top | Done | Shows your edited text when there is one |
| Host setup pencil | Done | Every box editable: task text, where, how it was presented, Get ready items (add/remove), show notes (add/remove) |
| Show notes hidden | Done | SHOW N NOTES / HIDE NOTES; open or closed is remembered |
| Edit history and revert | Done | Every save listed with what changed; REVERT asks first; reverting adds a version, so you can switch back |
| Tests | 41 unit pass; edits, round 5, leave-out, Library, game and no-jump click-throughs pass, no console errors |

## Round 7 (20 Dec)
| Item | State | Notes |
|---|---|---|
| Source credit lines removed | Done | Task sheet and menu |
| Alex → the Host | Done | All task text, titles, host setup, notes and Get ready items (702 lines); 0 "Alex" left. Done at import, so future data updates follow it |
| Bottom bar stuck mid-screen | Fixed | App now pins to the full screen, so the tab bar stays at the bottom when Safari's toolbar shrinks or grows |
| Pull a sheet down to close | Done | Every sheet; a short pull springs back, a longer one closes |
| Tests | 42 unit pass; all click-throughs pass, no console errors |

## Round 8 (20 Dec)
| Item | State | Notes |
|---|---|---|
| Filter button (option B) | Done | Small 3-line icon at the screen edge; red circle badge with the number of filters on, hidden when none |
| YouTube links | Not started | Data has a task clip for 667 tasks and a full episode for 1,670 (2,009 total); no start times |

## Round 9 (20 Dec)
| Item | State | Notes |
|---|---|---|
| WATCH button (option A) | Done | 4th button on the task; opens the task's own clip (667) or the full episode from where the task starts |
| Start times from episode chapters | Done | Read in the cloud browser for all 301 episodes: 978 task start times; UK and Junior nearly complete (UK: 648 with a start, 301 clips, 97 without) |
| Your own start time | Done | Host setup pencil → "Video starts at", kept in edit history |
| Transcript pass | Done | NZ, AU and leftover UK episodes read from YouTube's own transcripts in the cloud browser. Total now 1,505 task start times |
| Data fix | Done | Episode 220's listed video was a different episode; its link is dropped |

## Round 9b (21 Dec)
| Show | Opens at the task | Own clip | Episode start only |
|---|---|---|---|
| UK | 740 | 301 | 5 |
| UK Junior | 41 | 2 | 0 |
| New Zealand | 260 | 0 | 7 |
| Australia | 141 | 21 | 0 |
| Sweden, Denmark, Norway | 0 | 314 | 144 (not attempted: transcripts are not in English) |
| Canada | 0 | 29 | 0 |

Raw findings kept in data/videos/raw; corrections in trout_zfix.jsonl.

## Round 9c (21 Dec)
| Item | State | Notes |
|---|---|---|
| Sweden / Norway start times | Done | Read from YouTube transcripts (English or local language); see counts in the reply |
| Denmark | Not possible | The Danish uploads have no transcript or chapters (subtitles burned into the picture); they open at the episode start |
| Free transcription sites | Tried, stopped | Riverside errored; NoteGPT and WayinVideo need an account for videos with no captions. Dropped at your call |

## Round 10 (21 Dec) — mockups: https://claude.ai/artifact/A2KeaZqnRYpVnjHqUZTNhn
| Item | State | Notes |
|---|---|---|
| Player colors | Done | 20 plain named colors (red, blue, green, yellow, orange, purple, pink, brown, black, gray, teal, navy, lime, maroon, sky, tan, olive, magenta, coral, mint), given in that order. Old colors in saved games, runs, photos and setup switched to the nearest plain one |
| Up to 20 players | Done | Two columns of name boxes; picker shows each color's name |
| No zoom | Done | Pinch and double-tap zoom off on every page |
| Taskmaster → the Host | Done | Task text ("the Taskmaster" → "the Host"), options ("Rotate host"), judge badge "HOST". The show's name stays (e.g. "Taskmaster theme tune", episode titles) |
| EST labels | Removed | Everywhere |
| Played count | Done | Right edge of each library row; PLAYED chip gone |
| Pencil | Done | Edits text, time limit (m:ss, blank = none), length and setup; timers, filters and game picks use them; kept in edit history with revert |
| Played → runs | Done | Played 3× › lists every quick run and game round of the task; tap one for its score screen, read only, with times, points, +1/DQ and its photos |
| Media | Done | Photos and videos only, grouped by run with OPEN RUN › |
| Data | Done | CHARTS (games won, points per game, tasks by type, games and quick runs per month) and TASKS / GAMES / PLAYERS lists with search, filter and sort; a game opens its scores and tasks |
| Tests | 44 unit pass; new click-through e2e/r6 at 402×874 and 375×667, light and dark; older click-throughs pass; no console errors |

## Round 10b (21 Dec)
| Item | State | Notes |
|---|---|---|
| Played count | Done | Boxed like the episode chip, at the right end of the chip row; task text now uses the full width |
| Task sheet Length / Setup / Played | Done | Left edge, center, right edge |
| Search clear × | Fixed | Stayed after the filter button while typing; now sits before it |

## Round 11 (21 Dec) — mockups: https://claude.ai/artifact/8GM5G6wWbbc4pwY7G9AmBv, https://claude.ai/artifact/NjNP9DKcJCLP8AM8rX2dHm
| Item | State | Notes |
|---|---|---|
| Colors (option A) | Done | Off-white #F7F7F4 cards, light gray #E9EBEE page, silver #C4CAD2 lines, navy-gray #33496A buttons and numbers, deep navy #1E2A3B text. Dark: charcoal #1D1F22 / #2A2D31, steel blue #5B7CAB buttons. The shade behind sheets is navy, not brown |
| Stopwatch | Done | Top-right button and hand in bright orange #F07613, in the header, browser tab icon and home-screen icons (regenerated) |
| Kept | — | Player colors; manila envelope and red wax seal in game play |
| Tests | 44 unit pass; click-throughs at 402×874 and 375×667, light and dark; no console errors |

## Round 11b (21 Dec)
| Item | State | Notes |
|---|---|---|
| Running screen helper text | Removed | Stopwatch and knock-out lines |
| Who is playing | Done | Cards fill the width; up to 4 across and 5 rows; rows kept even (5 → 3+2, 7 → 4+3, 13 → 4+3+3+3); smaller text with more columns |
| Saved player colors | Reset once | Your saved setup now runs red, blue, green, yellow, … in order; past games keep their colors |

## Round 12 (21 Dec) — opening screen and app icon (same steps as FOOD FEUD)
Mockups: https://claude.ai/artifact/Dk5CifWa2sJAb61KZqMv8W, https://claude.ai/artifact/GUkX6pQRyrGaXpA1Vef84m, https://claude.ai/artifact/5My2MfcGPkZVbonMem3QBN
| Item | State | Notes |
|---|---|---|
| Stopwatch hand | Done | Thin straight hand everywhere (header, tab icon, home-screen icons) |
| App icon | Kept | Light gray, navy stopwatch, orange button and hand |
| Opening screen | Done | Stopwatch over YOUR TIME **STARTS** NOW. White watch face (charcoal in dark mode). The hand ticks once, 20 sharp ticks in 1.6 s, and stops where the icon's hand points. 72 px grid a shade lighter than the background; silver clouds drift through the grid lines only, random each launch (same engine as FOOD FEUD); grain stays put and comes up where clouds pass. About 2 s, tap to skip, scales to iPad. Still when the phone asks for reduced motion; skipped in automated tests |
| Tests | 45 unit pass; opening screen checked at 402×874, 375×667 and iPad in light and dark (about 65 fps); all click-throughs pass; no console errors |

## Round 12b (21 Dec) — mockup: https://claude.ai/artifact/AsKUfhxX9tSx88cSZVQGhh
| Item | State | Notes |
|---|---|---|
| App icon | Done | Navy background, off-white stopwatch, orange button and hand. The light gray icon nearly vanished on dark Home Screens. Re-add the app to the Home Screen to pick it up |
| Texture on buttons | Dropped | Your call |
| Envelope | Mockup out | Options A–D: https://claude.ai/artifact/4dRwM7f6GTzejYLzisGmcz |

## Round 13 (22 Dec) — folded letter and wax seal. Mockup: https://claude.ai/artifact/NcJc7h3QMM1QR4EeG5k1h7
| Item | State | Notes |
|---|---|---|
| Envelope | Replaced | Letter folded in thirds, like the show: silver outside, pale silver inside. Top flap comes 80% of the way down, with a soft shadow at its edge |
| Wax seal | Done | Small, smooth navy circle, sitting half over the flap's edge, with the stopwatch pressed in darker navy. Tap: it sticks for a moment, then the top-left edge lifts and rolls back over itself and it peels off to the bottom right. No mark left behind |
| Opening | Done | Top flap unfolds up, then the bottom third unfolds down. Fold lines are faint creases |
| Letter text | Done | Info in the same boxes as the start screen (#, show, types). All task text one size and weight. Small black fork and knife at the bottom center |
| Long tasks | Done | The letter grows to fit the text; type shrinks to 14 px if needed. If it still won't fit, the opened letter becomes one sheet that scrolls |
| Tests | 45 unit pass; click-throughs pass at 402×874 and 375×667, light and dark; no console errors |

## Round 14 (22 Dec)
| Item | State | Notes |
|---|---|---|
| Your tasks (before Lock & Start) | Done | Rows look and work exactly like the Library. Tap one: the same popup with every button; YOUR TIME STARTS NOW becomes KEEP and SWAP (swap replaces that slot only). WATCH shows when the task has a video |
| Task screen | Done | Line between the scrolling text and the timer. Tap the task card for the same popup as the Library; its YOUR TIME STARTS NOW closes it |
| Task text | Done | One size and weight everywhere (no bigger or bolder first line) |
| Edits during a game | Done | Saved to that game only; the Library keeps the original. Edit sheet says EDITING FOR THIS GAME ONLY; the card shows EDITED. In a game the sheet has text and time limit only |
| Letter area | Done | Same 72 px grid with drifting silver clouds as the opening screen, light and dark |
| Tests | 45 unit pass; all click-throughs pass at 402×874 and 375×667, light and dark; no console errors |

## Round 15 (22 Dec)
| Item | State | Notes |
|---|---|---|
| Search by task number | Done | 3391 or #3391 finds that task, whatever the filters |
| Number index (like iPhone Contacts) | Done | Numbers down the right edge (1, 200 … 4400), always there. Tap or slide to jump straight to a block, with a haptic tick per block on iOS 18+. Sticky block headers (#2800). Hidden during word searches; with filters, an empty block goes to the next one with tasks |
| Tests | 46 unit pass; click-throughs pass at 402×874 and 375×667, light and dark; no console errors |

## Round 15b (22 Dec)
| Item | State | Notes |
|---|---|---|
| Number index | Changed | Hidden until you scroll about a screen and a half, then it sits over the list on a solid panel; fades 1.5 s after the list stops or your finger lifts. Rows use the full width again |
| Tests | Click-throughs pass at 402×874 and 375×667, light and dark; no console errors |

## Round 15c (22 Dec) — number index fixes
| Item | State | Notes |
|---|---|---|
| Sliding back up | Fixed | Jumps measured from the block's first task (stuck headers gave the wrong spot) |
| Jitter | Fixed | A finger on the index stops the list's glide first |
| Slow jumps | Fixed | The rest of the list loads in the background once the index shows |
| Opening a task with the whole list loaded | Fixed | Redraws keep the loaded rows in place (about 5× faster) |
| Tests | Touch-drag down and back up lands on every block; all click-throughs pass; no console errors. Glide fix needs a real iPhone to confirm |

## Round 16 (22 Dec)
| Item | State | Notes |
|---|---|---|
| Taskmaster → Host in task text | Done | Where it means the judge (e.g. #2834 "portrait of the Host", #1402 "Mr Host"). The show, its theme, movie and show names stay. #16 now "win the game" |
| Greg → Host | Done | 32 task texts (e.g. "Deliver a cocktail to the Host", "'Host says'"). Show notes about what happened on the show keep the names |
| Tags | Done | Read Hosts / Host's assistants on screen; tag search unchanged |
| Texture | Done | Grid and drifting clouds in the timer strip, player score cards, champion card and empty screens. Each keeps its clouds across score taps. Text sits on a halo so lines never cross it. Time buttons are solid |
| Tests | 47 unit pass; click-throughs pass at 402×874 and 375×667, light and dark; no console errors |
