# Amber Circuit

Try to beat a two-lap time in a compact rear-drive coupé. The valley, shipping terminal and night pass each have their own route, conditions and set of boost strips.

[Open the demo](https://ivan-beneda.vezen.chatgpt.site/?p=amber-circuit&lang=en) · [Slovenská verzia](https://ivan-beneda.vezen.chatgpt.site/?p=amber-circuit) · [Portfolio source](https://github.com/Ivan-Beneda/portfolio)

![A 3D time trial with rally handling, rivals and a replay ghost](docs/preview.webp)

## Try it

- Pick a course and choose **Race**. Hold W or ↑ to accelerate, tap S or ↓ to slow down and use A/D or ←/→ to steer. Touch controls appear on smaller screens.
- Take the gold arrows on the correct side to gain speed. The yellow and blue pace cars can be driven through. Stay off the gravel shoulders and take tighter bends at a lower entry speed.
- P pauses and R restarts. A demo driver can complete every course. A demonstration never changes your personal record.
- Finish a run to export its inputs as JSON. Load a friend's run to race a translucent ghost. Your own best is kept separately for each course in local storage.

## How it works

- [Handling and track model](src/race.ts) samples closed Catmull–Rom curves at near-uniform distances and integrates speed, heading error and lateral offset at 60 ticks per second. The three pairs of sector times come from distance crossings.
- Both pace cars follow a lane target and limit speed using the curvature of upcoming bends. The demo driver uses the same four inputs as the player.
- [Mesh construction](src/models.js) builds the cars, gantry and seating from coloured faces. [Circuit scenery](src/scene.js) builds road ribbons from the physics centreline and batches repeated objects with instancing. No external model files are needed.
- Tests cover geometry, closure of the route, boost activation, rebounds, invalid input and reproducible runs on all three circuits.

## Run locally

Use Node.js 24 or newer. From the repository root run

```sh
npm ci
npm run check
npm test
npm start
```

Open [English](http://127.0.0.1:4173/) or [Slovak](http://127.0.0.1:4173/?lang=sk). Set `PORT` to choose another local port. Run `npm run build` for the static client in `dist/`. A browser with WebGL 2 support is required. The bundle includes the [Three.js](https://threejs.org/) license.

## Verification service

The local server accepts JSON at `POST /api/lab`. The portfolio mounts the same handler at `POST /api/amber`. The handler receives a track number and one hexadecimal input per tick and recomputes elapsed ticks, six split crossings and barrier impacts. Requests over 32 KiB are rejected. The handler keeps no account, database or replay archive. Static-only hosting leaves the client functional without server confirmation.

## Scope

An arcade model on a track ribbon. Pace cars have no collision volume. Timing uses simulation steps, so a very slow browser may run behind real time. Replay verification checks consistency, with no identity check, anti-cheat claim or shared leaderboard.

Part of Ivan Beneda’s December 2026 portfolio, developed with AI assistance.
