# Amber Circuit

Drive a two-lap time trial in a compact coupé. Learn a corner at speed in sector practice, compare your line with the coach and put all six sectors together for a verified run.

[Open the demo](https://ivan-beneda.vezen.chatgpt.site/?p=amber-circuit&lang=en) · [Slovenská verzia](https://ivan-beneda.vezen.chatgpt.site/?p=amber-circuit) · [Portfolio source](https://github.com/Ivan-Beneda/portfolio)

![A coach ghost and throttle chevrons in the first lap of Amber Valley](docs/preview.webp)

## Try it

- Pick a course and choose **Race**. The clock stays at zero until you press the throttle. Hold W or ↑ to accelerate, tap S or ↓ to slow down and use A/D or ←/→ to steer. Touch controls appear on smaller screens.
- In **Practice**, choose any of six entries on each circuit. The first is a standing start. The next five begin at the exact speed, steering angle and lateral position of the coach at that timing gate. Press the throttle to release the clock. **R** restores the entry. Retry, move to the next sector or return to the sector list.
- In this mode, turquoise arrows indicate acceleration, a yellow diamond indicates lift and a pair of orange bars marks braking. The upper readout shows the coach’s next pedal and speed. The lower dial shows your actual speed, pedal input and steering.
- Take the gold arrows on the correct side to gain speed. The yellow and blue pace cars can be driven through. Stay off the gravel shoulders and take tighter bends at a lower entry speed.
- P or Escape pauses and R restarts. Open **Controls and settings** to remap the four driving keys. Enable the steady camera to remove shake, roll and speed zoom. A demo driver can complete every course. A demonstration never changes your personal record.
- Finish a run to export its inputs as JSON. Load a friend's run to race a translucent ghost. Your own best is kept separately for each course in local storage.

[Controls and playtest notes in Slovak and English](docs/controls.md) · [Night course](docs/night.webp) · [Touch layout](docs/phone.webp)

[Starting grid](docs/title.webp) · [Practice picker](docs/academy.webp) · [Salt Harbour](docs/port.webp) · [Top-down practice](docs/overhead.webp)

## Top-down driving

The chase camera starts in 3D when WebGL 2 is available. Choose **Controls and settings → Top-down view · 2D** to drive from overhead, or append `&view=2d` to a link that already sets the language. This direct mode skips the GPU probe. Your car is orange. The yellow and blue cars set the pace, while a translucent cyan ghost follows a practice or replay trace.

If the 3D context is lost, the current race continues on Canvas 2D. Switch back in settings when the GPU is available. The switch leaves the track, timestamps and replay inputs intact. Opening settings during a run pauses the clock as usual.

![Sector practice from above on Night Pass with the orange player car and cyan coach](docs/overhead.webp)

## Reading the clock

A negative gap means you are ahead. In full races the reference is the imported run, your personal best or the coach if neither is available. The map highlights the current third of the circuit. The final sheet compares each individual sector with the same sector of the reference. Its gold times mark your quicker lap for that sector. A lap total uses the exact start and end ticks.

A practice session always uses the same coach for fair retries. Its best times last until the page closes. Practice cannot replace a personal record, produce a race file or submit a score.

## How it works

- [Handling and track model](src/race.ts) samples closed Catmull–Rom curves at near-uniform distances and integrates speed, heading error and lateral offset at 60 ticks per second. The three pairs of sector times come from distance crossings.
- Both pace cars follow a lane target and limit speed using the curvature of upcoming bends. The demo driver uses the same four inputs as the player.
- [Timing](src/timing.ts) indexes the reference by travelled distance. A binary search finds the first matching tick even if a car stood still. Sector checkpoints contain the complete state so repeated entries preserve speed, slip and steering. The coach line samples the digital inputs along the ribbon.
- [Landmarks](src/landmarks.js) add a pair of harbour cranes on the skyline, faceted balloon envelopes in the valley and lattice towers on the night course. Each course uses at most three extra geometry batches. Brake lenses, boost exhausts, split markers and a directional map marker provide immediate feedback.
- [Mesh construction](src/models.js) builds the cars, gantry and seating from coloured faces. [Circuit scenery](src/scene.js) builds road ribbons from the physics centreline and batches repeated objects with instancing. No external model files are needed.
- [View switching](src/display.js) replays the last draw on a fresh canvas. The [overhead camera](src/overhead.js) follows a chord of the same sampled route. The [2D scenery](src/overhead-art.js) uses locally drawn vehicle and landmark sprites. The two views share the input loop, racing line, boost lanes and timing service.
- Tests cover geometry, closure of the route, boost activation, rebounds, invalid input and reproducible runs on all three circuits.

## Run locally

Use Node.js 24 or newer. From the repository root run

```sh
npm ci
npm run check
npm test
npm start
```

Open [English](http://127.0.0.1:4173/) or [Slovak](http://127.0.0.1:4173/?lang=sk). Set `PORT` to choose another local port. Run `npm run build` for the static client in `dist/`. The 3D camera uses WebGL 2. A browser with Canvas 2D can also play all three courses from above. The bundle includes the [Three.js](https://threejs.org/) license and [Barlow Condensed](assets/fonts/barlow-condensed-OFL.txt) by the Barlow Project Authors, bundled locally under SIL OFL 1.1.

To run the browser scenarios, install Chromium with `npx playwright install chromium` and run `npm run test:browser`. Set `CHANNEL=msedge` to use an installed Edge browser. The suite also accepts a `QA_BASE` portfolio origin for testing the hosted game.

## Design references and tests

The [iRacing Active Reset guide](https://support.iracing.com/support/solutions/articles/31000168816-how-to-use-active-reset) describes comparable repeat attempts after restoring a car state. This game uses six fixed sector starts on each course, making a self-contained practice session possible without changing the race verifier. The [Gran Turismo driving assistance manual](https://www.gran-turismo.com/gb/gt7/manual/drivingoption/03) explains track markings for distance and braking. The practice line here derives from simulated driver inputs and uses different shapes for each pedal state. References consulted on 18 December 2026.

The Node suite checks all 18 practice entries against uninterrupted driving, a full second of delay at the start, route geometry, course scenery clearance and replay rejection. The Edge tests include a complete manual race with local HTTP verification, a full practice run with zero result submissions and touch controls in portrait and landscape. The longer tests advance the simulation clock and skip some WebGL draws. The normal renderer is used to inspect visual layouts.

The fallback tests run all three demos without WebGL, compare every recorded input against the original pilot, import a ghost and verify a player run through the local service. A separate scenario uses a live WebGL context, forces context loss during practice, checks held input and switches views again in pause. It skips that one scenario if the driver does not expose the test extension.

Implementation references consulted on 19 December 2026 include [canvas context selection](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/getContext), [the WebGL context loss event](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/webglcontextlost_event), [the context-loss test extension](https://developer.mozilla.org/en-US/docs/Web/API/WEBGL_lose_context/loseContext) and [offscreen sprite rendering](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas).

## Verification service

The local server accepts JSON at `POST /api/lab`. The portfolio mounts the same handler at `POST /api/amber`. The handler receives a track number and one hexadecimal input per tick and recomputes elapsed ticks, six split crossings and barrier impacts. Requests over 32 KiB are rejected. The handler keeps no account, database or replay archive. Static-only hosting leaves the client functional without server confirmation.

## Scope

An arcade model on a track ribbon. Pace cars have no collision volume. Timing uses simulation steps, so a very slow browser may run behind real time. Replay verification checks consistency, with no identity check, anti-cheat claim or shared leaderboard.

Part of Ivan Beneda’s December 2026 portfolio, developed with AI assistance.
