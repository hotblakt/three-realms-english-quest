# Three Realms · First Playable Integration Lab 1.0

9C-1 · 2026-11-30 · December technical presentation evidence

| Input | Pinned head | What changed hands |
| --- | --- | --- |
| [PR #51](https://github.com/hotblakt/three-realms-english-quest/pull/51) | `5885df0ec16939e3c23198185453efdcc6385cd9` | Cinematic C parameters, foliage and ground design, environmental light staging and quality tiers. Premium Manga C is inherited from PR #50. |
| [PR #52](https://github.com/hotblakt/three-realms-english-quest/pull/52) | `75c372492cf5ee6ff231f51b1c094f96b5f6c743` | Three-minute Canvas trial, touch/keyboard controls, Forest 3.0 encounter/attack/reward logic, score/audio and optional local-only English prompts. Its Canvas lab does not load Phaser. |

## Architecture decision

Use the PR #52 game loop and Forest 3.0 domain as the single authority for movement, timing, attacks, collision, dialogue, rewards and audio. Give the presentation a read-only view of encounter state and combat events. The standalone preview runs Three.js and the existing DOM controls on one requestAnimationFrame schedule. Stable Phaser continues to use its current scenes and renderers.

| Approach | Benefits | Cost and decision |
| --- | --- | --- |
| Shared combat, input and lesson logic with one alternate view | Reuses the whole playable loop. Three presents the same attacks, health, winds, phases and progression. One rendering canvas and no Phaser runtime in the preview bundle. | **Selected.** Camera-aligned projection, visual attack shapes and authored clearings need explicit checks. |
| Phaser Canvas and Three in two stacked canvases | Keeps existing Phaser UI and world view easily available. | Two renderers/compositing, duplicated transforms, and input ownership complexity. Reserve for a case where a legacy overlay cannot reasonably be replaced. |
| Shared WebGL context through a Phaser External object | Possible with registered WebGL interop and explicit state restores. | Current Canvas path cannot share a WebGL context on the same canvas. Switching production to Phaser WebGL plus Three would introduce state and lifecycle work before device evidence. |
| Rewrite combat and learning in Three | Full scene control. | Would duplicate the working combat, audio and learning rules and make parity harder to prove. |

Technical references. [Phaser 3.90 renderer creation](https://phaser.io/oss/docs/api-documentation/3.90.0/function/core), [Three.js WebGLRenderer context state](https://threejs.org/docs/pages/WebGLRenderer.html), [Canvas getContext](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/getContext), [MDN WebGL practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices), [touch-action](https://developer.mozilla.org/en-US/docs/Web/CSS/touch-action), [on-device speech support](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/processLocally).

## Implemented

- Fixed Cinematic C from the accepted standalone lab. Camera-right and ground-forward map the 9B combat coordinates to the forest. The prototype reserves a flat bank-side clearing by hiding intersecting stone/lantern decoration and omitting new undergrowth and bamboo roots inside it. Terrain silhouettes and combat collision remain separate; this is a small arena with 9B rectangle bounds.
- Premium Manga C High is the default. Low reduces DPR and selected environmental effects and skips mapped shadows. High uses one cached static shadow map, with no moving actor shadow casters. The hero and first opponent have contact shadows, the scene has raised health bars, and procedural markers use the same telegraph origins, headings and collision shape geometry. Sword/dash visual feedback is illustrative; actual damage comes from the domain.
- Touch joystick, separate action button edges, keyboard, two encounters, a two-phase boss, replay and session rewards come from PR #52. The English prompt at the rest area rotates between **the**, **they**, **did**, **was**, and allows listen, say and continue. Recognition is conditional and local-only. A missing recognizer or denied access never prevents proceeding.
- WebGL startup failure and a lost context fall back to the same game loop with a single 2D Canvas and original procedural glyphs. Canvas and Three never render concurrently. No network dependencies, private references, paid generation or output asset uploads are required.

Known limitations. This is a playable engineering arena with procedural enemy silhouettes and static scenery, not a production chapter. It does not load Phaser, animate a production Eiku rig, or provide 3D collision/navigation. The single camera remains fixed; position scale is an empirical mapping, subject to camera foreshortening. Frame throughput, input-to-photon, actual speech services and child pronunciation/willingness to replay require real devices and supervised user testing. No web speech is started automatically.

## Browser evidence

[Four-stage screenshot sheet](journey.jpg) · [Raw JSON](metrics.json)

The automated iPhone-size Three.js run cleared both encounters, opened the optional English prompt, completed the unsupported-recognition fallback, skipped ahead, defeated the Guardian, unlocked Wind Blade and entered a replay. The test deliberately hides the speech recognition API, so it does not verify native recognition. A separate forced WebGL-context loss on a live fight preserved the phase, stage and clock in Canvas fallback. Both viewport runs verified two touch pointers and that the bottom attack controls fit onscreen. No off-origin requests or unexpected browser errors were observed.

Chromium 149.0.7827.0 / ANGLE SwiftShader, 32 regular gameplay frame intervals per tier at the start of the first encounter. Both tiers use the same fixed Cinematic C camera. The draw counts exclude the cached static High shadow refresh.

| Viewport | Preset | FPS | p50 / p95 ms | Draws | Triangles |
| --- | --- | ---: | ---: | ---: | ---: |
| iPhone viewport | High | 11.8 | 16.7 / 131.1 | 182 | 72,854 |
| iPhone viewport | Low | 16.1 | 16.7 / 142.9 | 177 | 64,816 |
| iPad viewport | High | 7.8 | 16.7 / 167.6 | 182 | 72,854 |
| iPad viewport | Low | 11.2 | 16.8 / 111.5 | 177 | 64,816 |

- iPhone viewport — dual touch dash 64 ms, sword 49 ms.
- iPad viewport — dual touch dash 43 ms, sword 50 ms.

These times include CDP input injection and Playwright observation overhead. They are not input-to-display latency. SwiftShader mean FPS and p95 vary with CPU scheduling. Low reduced regular draws and geometry submissions, while both tiers fell short of the experimental 30 FPS threshold on this software renderer. There is no device GPU or production performance finding here. Heavy frame loss can also slow combat time relative to the 180-second session cap inherited from 9B.

The isolated Canvas harness completed two runs, all four word matcher paths, both rewards and the 180-second timeout. Local standard and standalone builds, license bytes, and existing regression suites passed. Node recorded 164 passes and 20 skips; Python recorded 11 passes.

## Mobile verification plan

1. Check out the candidate with Node 24, run `npm ci` and `npm run build:first-playable`. Serve only `dist/first-playable-lab/` from a restricted trusted HTTPS preview origin independent of production. The layout and actor visuals require no transferred model. Use an iPhone and iPad in landscape, High and Low. Retire the preview origin after review.
2. With an adult, test the joystick and attack/dash with two fingers, buttons near the lower edge, first response, blur/background recovery and phase changes. Record FPS, p50/p95, device/OS and thermal state. Use slowed video to measure time from touch to visible action; the Chromium automation records delivery-to-observation, not display latency.
3. Try the optional rest area speaking flow with permission denied and with no on-device English recognition available. Continue to the boss in both cases. Test user intent before requesting a microphone, and perform successful recognition only on hardware with the on-device language pack available.
4. Confirm 30 FPS minimum, with p95 no worse than 33.3 ms over representative fights. Target 60 FPS and median touch-to-visible action at or below 80 ms. Use repeat tests and compare High/Low. Keep High as a visual target pending those measurements.
5. After adult technical verification, retain PR #52's supervised playtest criteria for ages 8–11. At least 5 of 6 independently move and attack within 10 seconds, 4 of 6 clear in 180 seconds, and 4 of 6 choose replay unprompted within 10 seconds. Score optional speech and combat independently. Log word, platform availability and outcome without keeping children's voice recordings.

For Chromium evidence, serve the standalone build on loopback; run `node tests/forest-v3/first-playable-browser.mjs` with Playwright and optionally `CHROMIUM_BIN`, `PLAYWRIGHT_MODULE`, `TEST_BASE_URL` and `EVIDENCE_DIR`. The standard build has no first-playable entry. The standalone version retains the Three.js 0.187.0 MIT notice. No dependency was added.
