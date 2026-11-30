# Three Realms · Environment Art Renaissance 1.0

9A-2D-3 · 2026-11-29 · December technical presentation archive

This isolated lab is based on the accepted **visual integration** candidate from Draft PR #50, commit `e88b97712497ec452acea88634cea42864f429f4`. The prototype defaults to Cinematic Camera C and Premium Manga C High. It retains the PR #50 shader for character materials and can compare the approved actor locally with the art layer on or off. The screenshots here use the existing procedural traveler.

| Comparison | Fixed views |
| --- | --- |
| Cinematic Camera C | [Before / After forest](scene-comparison.jpg) |
| Near clearing | [Before / After detail](close-comparison.jpg) |

Both panels in each pair use the same camera, model rotation, viewport, High render tier, character mode, scene layout and frozen time. Directional light, ambient fill, fog, surface materials and vegetation belong to the art change.

## Benchmarks and implementation decisions

| Reference | What the prototype tested |
| --- | --- |
| [Ember Lab on Kena: Bridge of Spirits](https://www.unrealengine.com/developer-interviews/the-magic-of-creating-kena-bridge-of-spirits?lang=en-US) | Lighting and atmospheric foliage as location design. A warm diagonal key, cool fill and three bounded light cards place emphasis on the clearing and the far gate. |
| [Cygames Granblue Fantasy: Relink artwork](https://relink.granbluefantasy.jp/en/artwork) and [Cygames Tech Conference](https://www.youtube.com/watch?v=a4_Z2jQSlkY) | Painterly surface treatments and deliberate composition. Clay, jade and turquoise are authored material palettes. The original character shader remains in use. |
| [Sucker Punch GDC 2021 grass talk](https://gdcvault.com/play/1027033/) and [Ghost of Tsushima world team](https://vfxvoice.com/creating-the-way-of-the-warrior-for-ghost-of-tsushima/) | Vary silhouettes within a common plant family and use massing to preserve a clear travel corridor. The lab uses deterministic clumps, three tapered culms, variable lean, and layered leaf sprays. |
| [Tiny Skies by Danny Limanseta](https://threesource.dev/showcase/19) | Use a compact scene and cohesive shapes and colors. The test adds depth inside the existing clearing instead of expanding its playable footprint. |
| [Three.js InstancedMesh](https://threejs.org/docs/pages/InstancedMesh.html) and [MDN WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices) | Batch bamboo, leaf sprays and debris. Cap framebuffer DPR. High uses one cached shadow target, Low skips the shadow pass and removes the top sprays, fallen leaves and beams. No fullscreen volumetric target or extra texture atlas. |

The After scene generates bamboo with five silhouette nodes modeled in the culm, faceted leaves, understory, pebbles and litter. World-space pigment and water patterns avoid asset downloads. Jade shadows, a warmer trail and cool haze separate depth planes. The volumetric-style shafts are soft scene-space cards and do not model scattering or foliage occlusion. They remain static for the benchmark. There is no gameplay or combat camera motion in this prototype, and small or narrow portrait views can crop the composition.

## Performance evidence

Chromium 149.0.7827.0 with WebGL2 and ANGLE SwiftShader. Landscape phone viewport 852 × 393 at DPR 3, landscape tablet viewport 1194 × 834 at DPR 2. Each cell is one warmed five-second stationary sample with the procedural traveler and the same Cinematic C framing. Draw counters are the final regular scene draw and exclude the cached shadow-map refresh. [Raw JSON](metrics.json)

| Viewport | Quality | Forest | FPS | p50 / p95 ms | Draws | Triangles |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| iphone | High | Before | 12.1 | 16.7 / 166.6 | 178 | 52,100 |
| iphone | High | After | 12.7 | 33.4 / 166.7 | 185 | 74,682 |
| iphone | Low | Before | 13.6 | 99.9 / 149.9 | 178 | 52,100 |
| iphone | Low | After | 22.6 | 50.0 / 83.3 | 180 | 66,612 |
| ipad | High | Before | 10.0 | 16.7 / 366.7 | 164 | 50,752 |
| ipad | High | After | 10.3 | 16.8 / 333.3 | 171 | 73,334 |
| ipad | Low | Before | 13.3 | 83.4 / 133.4 | 164 | 50,752 |
| ipad | Low | After | 16.7 | 66.8 / 100.0 | 166 | 65,264 |

At both viewports, After High adds 7 regular draw calls and 22,582 submitted triangles. After Low drops 5 calls and 8,070 triangles relative to After High, as well as lowering the backing resolution. The software runs are useful for regression and relative workload counts. One short run per cell cannot establish a speedup, stable 30 FPS, Safari GPU timings or thermal behavior. The benchmark completed with no off-origin network requests or browser/shader errors.

The local default game build, character lab build and environment lab build passed. The default game build contained no environment lab entry. At a fixed phone viewport, the rebuilt character lab produced a pixel-identical frame to the accepted PR #50 preview with the same locally imported GLB. The new environment lab also passed local-file import, environment switching and unload back to the procedural actor. Node reported 163 passes and 20 skips. Python reported 11 passes. All three build outputs preserved the installed MIT notice byte for byte.

## Secure mobile preview

1. On the candidate run `npm ci` and `npm run build:environment-lab`. The result is `dist/environment-art-lab/`. It is an independent build target and is excluded from the default Pages build. The existing character lab remains available through its own build command.
2. From a computer on a trusted LAN run `python3 -m http.server 4233 --bind <computer-LAN-IP> --directory dist/environment-art-lab`. Serve only that directory. Open `http://<computer-LAN-IP>:4233/` on iPhone or iPad Safari on the same LAN. Avoid public hosting and stop the server after review.
3. In landscape, keep Cinematic C, C material, 270° and High. Switch Before / After, then repeat in the near view. Evaluate character silhouette against the understory, path and bridge readability, depth at the torii, and whether shafts compete with the character.
4. Run **量測 5 秒** for Before and After at each tier. Record OS, FPS, p50, p95, and switching stutter. Keep the view fixed and repeat each run. Native Safari results are required to qualify a steady 30 FPS minimum or a 60 FPS target.
5. The procedural traveler works immediately. For an authorized private GLB, download it to the device separately and select it from Files. The page decodes it in memory, rejects external URIs, and limits connections to blobs. Never place the GLB under the HTTP server directory. The public evidence in this archive uses procedural visuals only.

To reproduce browser evidence use the lab on loopback and run `node tests/forest-v3/environment-art-browser.mjs` with Playwright, optionally setting `PLAYWRIGHT_MODULE`, `CHROMIUM_BIN`, `TEST_BASE_URL` or `EVIDENCE_DIR`.

All new assets were generated by source code authored for this lab. No benchmark imagery or private models are included. The standalone build bundles Three.js 0.187.0 and its MIT notice, with no new runtime dependencies and no paid generation or purchases.
