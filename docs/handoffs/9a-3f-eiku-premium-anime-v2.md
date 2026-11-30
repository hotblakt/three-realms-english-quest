# 9A-3F Premium Anime Rendering 2.0

Review baseline D is PR #63 at `6817a181d4ebff7ca1d78fbdc9a51d7cfc25da99`. Producer scores were 3/5 for face refinement, Japanese anime appearance and overall style. E is the proposed rendering comparison. Both reuse the same verified V1.1 GLB instance, morph default 1, pose, scale, calibrated +X front, forest light, exposure and camera transforms. Camera C reproduces the settled gameplay spawn camera. Full-body and face views use fixed cameras.

| Area | E |
| --- | --- |
| Face / eyes | Face-specific ramp approximated by actor-local depth, height, normal and sampled albedo. Eye-height midtones lift without injecting a highlight into the iris. |
| Hair | A restricted cool highlight band replaces broad baked glare where the crown proxy permits. |
| Cloth / grade | A cooler cloth ramp blends into the character palette. The forest, tone mapping and contact shadows are held fixed. |
| Outline | The existing morph-aware hull reduces weight at the front of the face and on the crown. Same geometry and pass count as D. |

V1.1 has one material and no authored region masks. The E ramp therefore uses geometry and the existing albedo to approximate material regions. Hair and skin weights may overlap at the fringe or at oblique angles. Neither independent iris shading nor UV-authored face shadows are present. For V1.2 the private art handoff specifies named face, eye, hair, cloth and metal regions or equivalent region maps. It also requests linear packed channels for face shadow threshold, eye highlight, hair highlight and outline weight, with UV/front-axis metadata and fixed review views. The renderer is not evaluating a V1.2 asset in this milestone.

References: [Guilty Gear Xrd GDC talk](https://www.gdcvault.com/play/1022031) for authored character-specific lighting and anime shadow placement, and [VRM MToon](https://vrm.dev/univrm/shaders/shader_mtoon/) for separate rim and adjustable outline channels. The shader in this review is original project code.

The distributed Three.js r187 shader removes the comment used as an insertion marker by the older body shader. D preserves the visual output of the pinned build. E inserts its own body shading before the stable opaque-fragment chunk. An outline-off capture test isolates the new body shading.

## Private device review

Run `npm run build:eiku-anime-v2`. The code-only output lands in `dist/eiku-anime-v2/`. The owner-only Site deploy receives the verified archival V1.1 GLB separately at `review-models/v11.glb`. The browser auto-loads that same-origin file after sign-in and checks SHA-256 before parsing it. The public repository, its CI and production Pages carry no private model or images.

In iPhone/iPad Safari, switch D and E at High for fixed face, full-body and gameplay Camera C. Compare shadow placement around the eyes, hair glare, face silhouette and how the character sits in forest light. Repeat at Low. Use the existing 5-second frame sampler to record FPS, p50/p95, calls and triangles under identical settings. Record device and OS. The 4/5 art target and actual device performance remain producer acceptance items.
