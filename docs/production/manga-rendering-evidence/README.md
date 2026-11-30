# Three Realms · Manga Rendering Lab 1.0

Technology Renaissance 1.0 · 9A-2D-1 · Producer review

## Research and implementation

The starting point is the stable PR #48 merge, `a9ec350af677c1b3ee1b4a3809138e6a8d1f0dd4`. The lab is a separate Vite entry at `manga-rendering-lab/`. It shares the benchmark’s procedural forest, traveler, spirit, movement, collisions, sword and dash. Both entries retain Three.js r187 WebGL2. The lab defaults to Cinematic C and uses the benchmark’s High A render as baseline. Lab Low intentionally reduces the backing resolution further.

- Junya Motomura’s [Guilty Gear Xrd GDC breakdown](https://media.gdcvault.com/gdc2015/presentations/Motomura_Junya_GuiltyGearXrd.pdf) describes deliberately edited normals, authored light/shadow colors, character lights and expanded silhouettes. C borrows those principles. Strive, Granblue Fantasy Versus and Dragon Ball FighterZ remain visual reference points.
- [Three.js OutlineEffect](https://threejs.org/docs/pages/OutlineEffect.html), [the Three.js community's hull discussion](https://discourse.threejs.org/t/recommended-setup-for-separate-gltf-models-and-animations/22066), [a community toon shader](https://discourse.threejs.org/t/custom-toon-shader-in-three-js/88273) and [Three.js Demos](https://threejsdemos.com/demos/shaders/toon) informed the per-actor, shared-geometry hull. A screen-wide effect would also outline forest geometry and add work unrelated to this study.
- [pixiv three-vrm’s 2026 outline report](https://github.com/pixiv/three-vrm/issues/1839) documents how hull extrusion and facing can flood a silhouette. The matching close-up is included to expose that class of artifact. [Kona&SnowRabbit’s 2026 developer post](https://www.reddit.com/r/IndieGaming/comments/1qvejbx/konasnowrabbit_testing_a_new_toon_shader_on_our/) uses painted shadow colors and an RG face SDF. A production face test should use an authored asset with equivalent control data.
- [three-vrm releases](https://github.com/pixiv/three-vrm/releases) and [three-liltoon](https://github.com/mochiya-labs/three-liltoon) show maintained WebGL approaches for assets that carry authored toon material metadata. The benchmark actors have no GLB/VRM data, so the experiment keeps the current renderer and applies a smaller shader directly to its meshes. [Apple’s Safari tools](https://developer.apple.com/safari/tools/) provide on-device Web Inspector for the subsequent GPU and frame capture.
- The supplied [YouTube clip](https://www.youtube.com/watch?v=F6zyWBRheOg) was unavailable to the research fetch. [GameAWS/PBR](https://github.com/GameAWS/PBR) exposed no repository license in GitHub’s license endpoint. Neither source contributes code or assets to this build.

| Mode | High | Low |
| --- | --- | --- |
| A · Standard 3D | Original actors, scene shadow map and DPR cap 1.4 | Original actor materials, contact shadows, DPR cap 0.85 |
| B · Anime Cel | Three bands, cool shadow palette, directional rim, 1.35 CSS px hull | Two bands, reduced rim, narrower hull, excludes face hull |
| C · Premium Manga | Tuned band thresholds, separate hero/spirit keys, procedural face split, hair streak, internal hatching and adjustable hull | Two bands, reduced rim, narrower hull, excludes face hull and removes highlight/hatching detail |

B and C use the same forest quality settings as A. Their characters use a dedicated key and palette. Scene shadows remain on the environment in High. Actor materials do not receive the scene shadow map. The outline pass reuses actor geometry so draw calls and submitted triangles rise. Rendering warm-up compiles all modes for the initial preset, then renders each mode and the action effects before enabling input. Reload after selecting a preset if collecting cold-start evidence.

### Visual comparison

| Framing | A/B/C with matching pose and camera |
| --- | --- |
| Cinematic C at spawn | [Wide comparison, High and Low](scene-comparison.jpg) |
| Front three-quarter character detail | [Close-up comparison, High and Low](close-comparison.jpg) |

Panels are browser canvas screenshots presented at equal scale within each sheet. Close-up panels use the same center crop. C's face split, hair highlight and hatching are clear at close range. At the gameplay distance, the silhouette and palette stand out more than B/C differences. The original forest stays visually consistent across A/B/C at the same preset.

### Asset and rendering limits

The benchmark hero is a low-poly arrangement of primitives with separate eye meshes, primitive-generated UVs and no painted face SDF, anime-specific facial topology or custom normals. C uses a head-local analytic lighting mask. Hair streaks and interior hatching are procedural tests. Hard seams, outlines appearing at overlapping mesh pieces, and a blocky face are possible. Shader work alone cannot establish the final Eiku appearance. The close-up uses its own inspection camera at the same fixed pose for all columns. The wide comparison uses Cinematic C.

## Performance evidence

Chromium 158.0.8127.0 using WebGL2 and ANGLE SwiftShader on Linux. The phone (852 × 393 at DPR 3) and tablet (1194 × 834 at DPR 2) are emulated viewports. Each row uses a fresh page navigation, 40 idle requestAnimationFrame intervals after a brief settle, then the first sword and dash. The browser process is shared across navigations, so shader/driver caches may persist. Compile is the selected mode's first `compileAsync` wall time. Actual render warm-up also contributes to the separate readiness measurement. Calls and triangles at spawn include the shadow pass on High. Action max is the longest animation frame while the first action is active. It includes scheduler stalls and does not isolate shader compilation. [Raw metrics](metrics.json)

| Viewport | Preset | Mode | FPS | p50 / p95 ms | Calls / tris | Compile ms | First sword / dash max ms |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| iphone | Low | A | 10.3 | 16.7 / 183.3 | 156 / 51,210 | 43.4 | 183.3 / 100.1 |
| iphone | Low | B | 10.7 | 16.7 / 199.9 | 188 / 52,206 | 33.2 | 183.3 / 99.9 |
| iphone | Low | C | 11.2 | 16.7 / 183.4 | 188 / 52,206 | 25.8 | 100.0 / 100.0 |
| iphone | High | A | 6.5 | 16.7 / 299.9 | 280 / 64,482 | 28.1 | 266.6 / 300.0 |
| iphone | High | B | 6.3 | 16.7 / 266.7 | 313 / 65,670 | 25.5 | 333.3 / 300.0 |
| iphone | High | C | 6.8 | 16.7 / 150.1 | 313 / 65,670 | 27.7 | 450.0 / 266.7 |
| ipad | Low | A | 10.3 | 16.7 / 100.1 | 142 / 49,862 | 29.3 | 183.3 / 100.0 |
| ipad | Low | B | 10.8 | 16.7 / 100.1 | 174 / 50,858 | 27.4 | 200.1 / 200.0 |
| ipad | Low | C | 10.6 | 16.7 / 100.1 | 174 / 50,858 | 28.0 | 183.3 / 200.1 |
| ipad | High | A | 4.7 | 16.7 / 233.4 | 266 / 63,134 | 30.5 | 383.4 / 383.3 |
| ipad | High | B | 4.7 | 16.7 / 216.6 | 299 / 64,322 | 30.8 | 400.0 / 366.7 |
| ipad | High | C | 4.7 | 16.7 / 350.0 | 299 / 64,322 | 40.7 | 400.0 / 383.3 |

All 12 combinations produced frames, accepted both combat actions, and showed zero browser/GLSL console errors. This software renderer fell short of the 30 FPS floor even in A. High is materially more expensive than Low at both viewports. The p50/p95 divergence reflects irregular frame scheduling. Do not rank shaders by the noisy single-run action latencies or extrapolate these FPS numbers to Safari. Native iPhone/iPad throughput, thermal behavior and first-touch responsiveness remain pending.

To reproduce, run `npm ci`, `npm run build`, then `npm run preview -- --host 127.0.0.1 --port 4221`. With Playwright installed, run `node tests/forest-v3/manga-rendering-browser.mjs`. Set `PLAYWRIGHT_MODULE` and `CHROMIUM_BIN` to use an existing Playwright or Chromium installation. The screenshots and JSON are written to `/tmp/manga-rendering-evidence` by default.

## License compliance

- The lab adds no runtime packages, source copied from research references, external asset files, or remotely fetched textures. All visible meshes, the contact texture and the forest are generated by existing project code. The new shaders are original.
- The lab uses Three.js 0.187.0 under MIT. Build output `dist/licenses/three-LICENSE.txt` is 1081 bytes and compares byte-for-byte with the installed license. SHA-256 `8b378ebe60e2fe500158cb0ac71cb5e8b7d92953c2abcc63a0eb90499653b5bc`. The existing production license regression covers the notice and manifest.
- The wider repository also resolves Phaser 3.90.0 and EventEmitter3 5.0.4. Their installed package metadata and license files are MIT. They are outside the lab runtime bundle. No changes were made to unrelated distribution notices.
- GitHub published MIT license files for three-vrm, lilToon and three-liltoon. Those implementations are research references. No code or assets from them are bundled.
- Chromium/Playwright were used as local evidence tooling. They are outside the lab distribution. No paid assets or services were used.

## Producer test

1. Check out the review branch, run `npm ci`, then `npm run dev -- --host 0.0.0.0` on a computer. On the same network open `http://<computer-LAN-IP>:5173/manga-rendering-lab/` in iPhone or iPad Safari. Use landscape and keep the browser in the foreground.
2. At High and the spawn position, select **固定場景**, then compare A/B/C. Select **角色特寫** for the same head and shoulder framing across modes. In C, try outline width 1.0, 1.8 and 2.8. Look for facial readability, hair shape and lines that help clarify the form.
3. Return to **遊玩**. Use the joystick, sword and dash. For each quality and mode, measure once at idle and once on the same movement/action route with **測量 5 秒**. Keep the device orientation fixed. For each first-use check reload `?mode=C&quality=high` (substitute the mode and preset), start measurement, then perform one sword and one dash. Compare with a second run without reload.
4. Record device and iOS/iPadOS version, FPS, median/p95, draw calls, triangles, compile time, action max and visible stutter. A p95 near 16.7 ms supports the 60 FPS target. A representative p95 at or below 33.3 ms plus consistently responsive controls is the proposed 30 FPS floor. Software-renderer measurements are for relative cost and functional regression only.
