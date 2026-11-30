# Three Realms · First Playable 2.0 Integration Lab

9C-5 · 2026-11-30 · December technical presentation archive

The PR #59 producer found combat 2/5, level-up 2/5, equipment and exploration 1/5, and overall appeal 1/5. This candidate tests whether those events become more legible when the same player progresses in one Manga 2.5D space. The integrated prototype has no producer or child-playtest acceptance yet.

## Candidate compatibility

| Inspected PR | Fixed head | Integration decision |
| --- | --- | --- |
| [#50 Manga Rendering](https://github.com/hotblakt/three-realms-english-quest/pull/50) | `e88b97712497ec452acea88634cea42864f429f4` | Reuse the C material/hull implementation and approved visual direction. Its earlier visual acceptance is not a performance or final-character acceptance. The private GLB viewer/import flow is outside this build. |
| [#51 Environment Art](https://github.com/hotblakt/three-realms-english-quest/pull/51) | `5885df0ec16939e3c23198185453efdcc6385cd9` | Reuse the existing Three.js forest and Cinematic C parameters through the #58 clearing adapter. Retain procedural art and the same arena bounds. No claim of product art acceptance for the combined scene. |
| [#56 Visual Recovery](https://github.com/hotblakt/three-realms-english-quest/pull/56) | `7a70a893802ba20a55b8267831f3dfacc9182de1` | Its raster choices are presentation-only, so Balanced and Recovery are opt-in. Keep its separate shell and benchmark fixtures out of the product loop. |
| [#58 Engineering Baseline](https://github.com/hotblakt/three-realms-english-quest/pull/58) | `347f0a41f03608c37754931971c828c9c0d6513b` | Direct parent and verified engineering base. Reuse WebGL/Canvas adapter, combat After, input buffering, cancellation, encounter geometry, optional local-only English and browser test gate. Its successful CI verifies engineering rather than enjoyment or Safari throughput. |
| [#59 Adventure and Progression](https://github.com/hotblakt/three-realms-english-quest/pull/59) | `536f89b91de25d9c3308f925790005da4aecf82e` | Producer acceptance failed. Reuse only the idempotent milestone bookkeeping, with an isolated save key and in-memory session default. Browser-local save is opt-in. Canvas render, its hit geometry and charged-skill tuning are coupled to a separate game loop and were not brought across. |
| [#60 Animation](https://github.com/hotblakt/three-realms-english-quest/pull/60) | `e1de36f594856fdfa776f3226f6950a4ba60fad5` | Reuse joint application as an adapter. Candidate first sword and dash poses are opt-in. The synthetic movement path and fixed A/B shell cannot drive a live match. Keep simulation-owned movement, other combos, hit windows and timing from #58. |

## The smallest product loop

- **Start and fight.** The original procedural traveler now has a red scarf and readable silhouette under Manga C. This is a provisional representation of Eiku. Cinematic C keeps the combat, reward and creek in the same composition. Joystick, sword, dash, action buffering and encounter rules remain from #58 After.
- **Advance.** First encounter pays 30 XP once. The existing rest area still offers skippable English before the boss. Recognition is conditional and local. No new curriculum, recording or upload flow.
- **Win and equip.** First boss clear grants 70 XP and Lv. 2, triggers a gold floor pulse unless reduced motion is active, and reveals the jade blade and gold guard on the same character. The victory panel leaves the character visible. The equipped blade carries into the next run alongside the existing Wind Blade unlock. Blade silhouette is presentation and does not change sword hit range.
- **Look around and return.** A creek crystal appears inside a short walkable strip within the existing arena. It grants 25 XP and collection status once. Return to camp or replay. Default rewards live for the current page session. New tabs/reloads start fresh unless the save experiment is active.
- The Canvas fallback keeps the same simulation, upgrade state and routes. It uses a simplified procedural view, an intentionally lower visual baseline for compatibility. No game assets, vendor calls or new dependencies.

| Start parameter | Purpose |
| --- | --- |
| no parameters | Product hypothesis. Single WebGL canvas, Manga C, #58-style High buffer cap 1.0, hero outline, session-only progress |
| `?visual=balanced` or `?visual=recovery` | Opt-in PR #56 AA and enemy outlines, DPR cap 1.2 or 1.4 respectively |
| `?animation=experimental` | Opt-in PR #60 first sword/dash joint curves, with combat authority unchanged |
| `?persistence=experimental` | Opt-in local save with a 9C-5-specific key. No shared account sync |
| `?renderer=canvas` | Engineering and compatibility fallback |
| `?measure=1` | Enable diagnostic probes. Combine with another parameter using `&` |

The renderer continues to cache world shadows and instance vegetation. The identity and equipped reward add small local meshes. Victory is static after the short pulse. No automatic frame-rate or visual switch is applied, so review remains repeatable. The DPR 1.0 default preserves the engineering renderer budget rather than presuming the higher raster profiles are ready. Native Safari performance remains a qualification gate.

## Reproduced evidence

[Combat, reward, blade detail and creek screenshots](journey.jpg) · [Raw route and touch data](metrics.json) · [Repeat performance data](paired-performance.json)

The real-browser Chromium test completed two encounters, the unsupported local-speech path and skip, first Guardian victory, Lv. 2 and 100 XP, automatic equipment display, creek crystal pickup, 125 XP, return to camp, and equipped replay. No off-origin request or unexpected browser error was observed. On two viewport sizes, simultaneous movement, dash and buffered sword all reached the existing combat engine. It also verified an experimental slash and Balanced preset startup, restoring a seeded experimental local save while keeping the default fresh, and sword input in Canvas fallback. The opt-in animation is not an accepted visual result. No actual speech was recorded.

The first encounter was repeated on SwiftShader in alternating endpoint order after the regression runs. The baseline is the regular lab with #58 After behavior in the same checkout. Cinematic C camera and backing size matched. Each sample contains at least 48 callback intervals. The four added regular draws and 88 triangles are the scarf and its hull. This sample is before equipment or collection.

| Viewport | #58-style baseline FPS | Integrated FPS | Baseline p95 | Integrated p95 |
| --- | ---: | ---: | ---: | ---: |
| iPhone CSS 852 × 393 | 26.5–26.7 | 25.7–25.9 | 39.7–50.0 ms | 37.8–44.1 ms |
| iPad CSS 1194 × 834 | 18.8–49.0 | 19.6–50.0 | 50.0 ms | 50.0 ms |

The iPad result changes substantially with run order. These are software-rendered callbacks, not native GPU timing or a non-inferiority finding. The measured p95 did not reach the 33.3 ms experimental device target. In the real-browser gameplay smoke, dash was logged at about 15–16 ms and the buffered sword at about 180–181 ms. These are input-handler to simulation observations under test and include dash buffering. Native touch-to-visible is still open.

Local standard and lab builds, MIT notice comparison, 164 Node tests with 20 existing skips, 11 Python tests and the #58 Chromium regression passed. For the new smoke build both `npm run build:first-playable` and `npm run build:playable-two`, serve `dist` locally on port 4240 and run `node tests/forest-v3/first-playable-2.browser.mjs` with Chromium installed. The new smoke is optional local evidence. The existing GitHub quality workflow keeps the prior regression gate.

## Secure mobile review

Build with Node 24, `npm ci`, and `npm run build:playable-two`. Serve **only** `dist/first-playable-2-lab/` from a separately authorized owner-only HTTPS preview. Check authentication and verify anonymous root and asset access are denied before sharing an owner URL. Do not use production Pages or reuse a previous preview URL for unverified bytes. No file picker or model transfer is needed. The default production build omits this entry.

Test the default in landscape on real iPhone and iPad. First try about 10 seconds without guidance, then two-finger move/dash/sword, background/resume, the optional English skip, boss, reward, creek and replay. Record frame intervals and use high-frame-rate video for input-to-visible response. Compare against #58 with the same device, High setting, orientation and route. Check for lost eligible inputs, unstable p95 above 33.3 ms and a worsening touch-to-visible p90. Test each experiment separately. Never infer physical Safari qualification from viewport emulation.

Before promoting the loop, run a small supervised playtest. Targets are at least 5 of 6 independently move and attack in 10 seconds, at least 4 of 6 can explain what visibly changed after the boss and find the creek reward, and at least 4 of 6 choose another outing within 15 seconds without prompting. Seek at least 3/5 for combat, reward appeal, exploration and overall appeal. Log the outcomes and mood, then prioritize a missed gate. Voice is optional and is scored separately from progress.

The December comparison tracks a transition from separate art, combat, animation and progression labs to one repeatable route. Current limits include procedural art and posing, one short creek strip and crystal, no foot IK or authored facial animation, and unmeasured physical Safari and child appeal. No paid generation, private Eiku source uploads, purchases or production merge.
