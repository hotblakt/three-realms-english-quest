# Three Realms · Visual Quality Recovery

9C-3B · 2026-11-30 · December technical presentation archive

The producer saw environment art and manga style decline from 3/5 on PR #53 to 2/5 on PR #55, both in iPhone High. Movement, sword and dash improved to 3/5. The experiment holds PR #55 combat constant while changing presentation only.

| Inspected reference | Fixed head | Role |
| --- | --- | --- |
| [PR #51](https://github.com/hotblakt/three-realms-english-quest/pull/51) | `5885df0ec16939e3c23198185453efdcc6385cd9` | Environment art lab, same Cinematic C constants and C material, separate character inspection composition. |
| [PR #53](https://github.com/hotblakt/three-realms-english-quest/pull/53) | `24c9ee04f590c49a5305e3b8f37ca5d16c48bbbc` | Playable clearing and original High render settings. |
| [PR #55](https://github.com/hotblakt/three-realms-english-quest/pull/55) | `1e00f02494e3469c43154882ac5d53b7d2b1083f` | Current combat and baseline for the isolated visual profiles. The lab always enables Combat Renaissance After, including its changes to input buffering, cancellation and visual timing. |

## What changed and what the evidence establishes

| Factor | Code and evidence | Interpretation |
| --- | --- | --- |
| High backing resolution | PR #53 used DPR cap 1.4. PR #55 After used 1.0. At the same iPhone CSS viewport this changed the buffer from 874 × 460 to 624 × 328. | The resolution-only panel shows clearer silhouettes and thin details. PR #55 shaded about 49% fewer backing pixels. |
| Multisample antialiasing | PR #53 requested AA. PR #55 After disabled it. The local WebGL contexts reported 4 versus 0 samples. | The AA-only panel smooths diagonal edges even at DPR 1. Actual sample count is driver-dependent. |
| Enemy outlines | In PR #55 After the hero stayed at 1.8 CSS px and enemy hulls were set to zero. | Outline-only gives a small image-wide difference with a visible local effect around the enemies. Recovery adds eight draws and 272 triangles in the duel fixture. |
| Lighting, fog and palette | PR #53 and #55 share the forest art maker, sun position, exposure, fog and static shadow settings. The benchmark checks camera, key light and shadow state equality across each fixed pair. | No lighting or palette change explains the #53→#55 regression in this code comparison. |
| Camera and environment layout | All three use Cinematic C camera parameters and the same perspective equations. PR #53 reserves a playable clearing, suppresses overlapping lantern and rock geometry and positions combat actors through the 9B arena mapping. PR #55 retains this. PR #51 shows a stationary, differently posed traveler. | The #51 archive is a visual reference. Its composition is not a controlled equivalent of the playable scene. |
| Character presentation | PR #55 changed continuous facing, gait, strike timing, enemy recoil and visual feedback. The fixed fixtures use identical static poses across all profiles. | Motion, actor design and crowding may affect the producer rating. This test isolates raster and outline changes and does not assign a preference score to the pose changes. |

The original PR #53 and #55 were rebuilt at their fixed heads. A deterministic start-frame run at the same CSS viewport produced a byte-identical PNG between original PR #55 After and the new Baseline profile. [Pinned data](pinned.json)

[Fixed Cinematic C overview and guardian Before/After](before-after.jpg) · [Magnified one-factor panels](factors.jpg) · [Raw fixed-frame and touch data](metrics.json)

The screenshots show two deterministic poses and a fixed camera. Full panels are resampled to the same CSS dimensions. The crops are enlarged with nearest-neighbor after normalization to make the edge differences readable. Against baseline, mean absolute normalized RGB differences were 2.279/255 for resolution, 1.569 for AA and 0.106 for outline. These are pixel differences, not effect sizes for perceived quality. Combined effects interact. The producer's real iPhone scores need an independent retest.

## Recovery and rendering cost

- **Recovery High** restores DPR 1.4, requests MSAA and restores the 1.8 CSS-pixel enemy hulls. Camera, art layout, lighting, color grade and PR #55 combat remain common across the controlled profiles.
- **Balanced** keeps AA and enemy hulls with a 1.2 DPR cap. The measured iPhone buffer has about 27% fewer backing pixels than Recovery High. This is an option for physical-device review rather than a declared replacement default.
- Reuse the existing static shadow cache and instanced forest. There is no new post-process target, texture download, or dual-renderer path. Low retains its 0.85 DPR cap and omits the mapped shadow pass and selected background effects. Browser context AA is fixed when the context is created, so change the preview URL to compare different AA settings.
- [MDN WebGL practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices) explains the resolution trade-off and batching. [Context attributes](https://developer.mozilla.org/en-US/docs/Web/API/WebGLRenderingContext/getContextAttributes) exposes the actual context selection. [Guilty Gear Xrd GDC](https://media.gdcvault.com/gdc2015/presentations/Motomura_Junya_GuiltyGearXrd.pdf) motivates silhouette line control independent of color. The procedural rig remains an engineering stand-in for the premium manga target.

## Performance and combat verification

Chromium 149.0.7827.0, ANGLE SwiftShader, landscape iPhone/iPad CSS viewport emulation. One fixed duel run per cell. The benchmark collects 36–37 callback intervals after page startup. Draw counts are regular scene draws after the cached shadow pass.

| Viewport | Profile | DPR | MSAA samples | FPS | p95 ms | Calls / triangles |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| iphone | baseline | 1 | 0 | 15.6 | 336.3 | 184 / 72,834 |
| iphone | resolution | 1.4 | 0 | 14.4 | 204.1 | 184 / 72,834 |
| iphone | msaa | 1 | 4 | 14.9 | 211.0 | 184 / 72,834 |
| iphone | outline | 1 | 0 | 18.9 | 188.8 | 192 / 73,106 |
| iphone | balanced | 1.2 | 4 | 13.4 | 200.8 | 192 / 73,106 |
| iphone | recovery | 1.4 | 4 | 6.9 | 362.6 | 192 / 73,106 |
| ipad | baseline | 1 | 0 | 13.7 | 282.8 | 184 / 72,834 |
| ipad | balanced | 1.2 | 4 | 9.5 | 193.9 | 192 / 73,106 |
| ipad | recovery | 1.4 | 4 | 8.6 | 238.8 | 192 / 73,106 |

The software renderer fell short of 30 FPS in every cell. Recovery High is visibly sharper but increased work, and Balanced reduced that work. Single-run timings have scheduling noise and cannot rank the three individual changes or predict Safari FPS.

Real browser multi-touch exercised movement with simultaneous dash and sword. PR #55 Baseline logged 19.6 ms to dash and 181.5 ms to the buffered sword. Recovery High logged 13.3 ms and 178.5 ms. These are instrumentation times in one emulated route, not touch-to-photon measurements. The buffered sword time includes waiting for the dash. The existing deterministic before/after suite independently passed paired combat runs and the dash-cancel checks. No game rules were changed for this milestone.

Local standalone and production builds and the MIT license-byte check passed. Node 164 passed, 20 skipped, Python 11 passed. The default production build omitted the recovery lab. PR #54’s standalone HTML bundling/gate branch is not an ancestor, so this milestone uses and verifies the existing Vite lab entry.

## Secure mobile review plan

1. Check out this Draft PR candidate, then run `npm ci` and `npm run build:visual-recovery`. Serve only `dist/visual-recovery-lab/` behind an owner-only HTTPS preview. No model transfer is required. The new origin requires separate review authorization; do not repoint the official site.
2. Open `?visual=baseline&fixture=duel&measure=1`, `?visual=recovery&fixture=duel&measure=1`, and `?visual=balanced&fixture=duel&measure=1` on the same device, landscape and High. Try `fixture=guardian` for a second pose. Use the one-factor URLs `visual=resolution`, `visual=msaa`, and `visual=outline` as needed. Each reload creates a fresh WebGL context.
3. Remove `fixture` for a live run with the equivalent profile; the lab defaults to Recovery. Verify at least 10 joystick/attack pairs, sword during dodge buffering, dash cancel timing, and optional English access. Record iPhone/iPad model, Safari version, warm-run median/p95 and touch-to-visible feedback from video.
4. Rate environment and manga independently before reading the performance numbers. Desired minimum is to recover the previous 3/5 ratings while preserving the 3/5 input ratings, with p95 frame interval at most 33.3 ms before making a performance-qualified default recommendation. The intended art direction remains premium Japanese manga 2.5D.

To reproduce the software experiment, serve the standalone build on loopback and run `node tests/forest-v3/visual-recovery-browser.mjs` with Playwright. Set `PLAYWRIGHT_MODULE`, `CHROMIUM_BIN`, `TEST_BASE_URL` or `EVIDENCE_DIR` as needed. All visuals are existing procedural assets. No purchases, paid generation, new private assets or production changes were authorized.
