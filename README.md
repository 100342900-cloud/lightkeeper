# 🔦 Lightkeeper — a daily harbor-lighting puzzle for Reddit

**Bend the lighthouse beam with mirrors. Light every lantern in the harbor.**
A new harbor appears every day at 00:01 UTC, the same for everyone. Each solver lights a window in the little town above the harbor, so the whole community watches its harbor come alive through the night.

Built on **Devvit Web** (Reddit Developer Platform) for Reddit's *Game of the Day* hackathon.

## How to play
1. Open today's **Lightkeeper #N** post and tap **Light the harbor**.
2. The lighthouse shines a beam into the harbor. **Tap any water tile to drop a mirror** (`/`), tap again to turn it (`\`), tap a third time to remove it.
3. **Light every lantern** 🏮. Rocks block the beam. Fixed mirrors can't be moved. Prisms 💎 split the beam in two.
4. You have a small mirror budget. Use as few mirrors as possible: **par** is the true minimum, checked by the solver.
   - ★★★ = par · ★★ = par + 1 · ★ = any solution
5. When the last lantern lights, you get your result card. It shows your stars, time, your keeper number tonight, how many mirrors the community needed, your streak and the top keepers.

### Daily rhythm
| Day | Harbor | New idea |
|---|---|---|
| Mon | Calm (6×6) | 2-mirror warm-up |
| Tue | Breezy (6×6) | fixed mirrors |
| Wed | Choppy (7×7) | longer routes |
| Thu | Prism (7×7) | beam splitters |
| Fri | Squall (7×7) | 5 lanterns |
| Sat | Storm (8×8) | 5 mirrors, very few routes |
| Sun | Community Sunday | the most-played keeper-made harbor of the week (generated if the Workshop is empty) |

Puzzles are generated from the date with a seeded generator and verified by an exact solver. The generator rejects any harbor that is solvable without mirrors, too easy for its day, or open to too many alternative par routes, so each day's difficulty matches its slot.

## Community, the Reddit way
- **Harbor progress:** every solver lights the town. The splash screen in the feed shows how many keepers lit tonight's harbor.
- **Streak flair:** solving today's harbor sets your subreddit flair to `🔦 Keeper · N-day streak`.
- **Share as a comment:** one tap, and only if you choose it, posts a spoiler-free result to the thread:
  ```
  Lightkeeper #11 ★★★
  🪞 4 mirrors (par 4) · ⏱ 1:12 · 🔥 3-day streak
  Keeper #42 to light the harbor tonight.
  ```
- **Community histogram:** see how many mirrors everyone else needed. That gives the comments something to talk about ("how did you do it in 3?!").
- **Workshop (UGC):** build your own harbor with lanterns, rocks, prisms, fixed mirrors and up to two lighthouses, set a mirror budget, and test it. The server's solver checks that it's solvable and computes the par. Then publish it as a new post under your name, with its own leaderboard.

## Replay and polish
- **Logbook:** every finished harbor can be replayed from *Past harbors*. Replays count as "played" but never touch your streak, so nobody feels pushed to grind.
- **Sound is off by default** and remembered once you turn it on. It's a tiny WebAudio synth (pentatonic, so the lantern chimes are always friendly). There are no audio files.
- **Juice:** lanterns bounce and chime as they light, embers rise when the harbor is lit, and there's haptic feedback on supported phones. All of it is switched off by `prefers-reduced-motion`.

## Moderator setup
Install the app on a subreddit. The install creates the **Workshop** post and **today's** puzzle. After that, a scheduled job posts a new harbor every day at 00:01 UTC and stickies it.
The subreddit menu has two items: *Lightkeeper: post today's puzzle* and *Lightkeeper: post the Workshop*.

## Tech
- **Client:** React 19 + SVG, rendered entirely in vector with no image assets. Original art drawn in code, self-hosted OFL fonts (Fraunces, Inter). Built mobile-first, keyboard-accessible, and it respects `prefers-reduced-motion`.
- **Server:** Hono on Devvit Web. Uses Redis (sorted-set leaderboards, histograms, streaks), the scheduler (daily post), triggers (install), menu actions, user flair, snoovatars, and user actions (comment or post as the user, only on an explicit tap).
- **Shared engine:** `src/shared/puzzle.ts` holds the beam tracer, the exact minimum-mirror solver, a solution counter and the seeded generator. The server re-checks every claimed solution, so clients can't fake a score.

```
npm install
npm run test:unit   # generator/solver tests (60 days deterministic, par is exact)
npm run dev         # devvit playtest
npm run deploy      # type-check + lint + devvit upload
```

## Files
- `src/shared/puzzle.ts` — puzzle engine
- `src/server/core/game.ts` — scoring, streaks, leaderboards, UGC
- `src/server/routes/*` — API, menu, triggers, scheduler
- `src/client/*` — splash (feed view), Play, Result and Workshop screens
- `preview/` — local preview with an in-memory mock API and synthetic players (dev only)

License: BSD-3-Clause.
