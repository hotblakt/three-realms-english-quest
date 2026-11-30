# 9A-3D Eiku Visual Quality Convergence

This isolated review uses the forest rendering and camera from PR #62 (fixed base `629c64c33fe8d650831f81e70847482f8906083e`). The actual gameplay Camera C FOV, yaw, elevation, camera distance and clamped settled spawn target are reproduced in a frozen forest snapshot. Full-body and face close-ups are also fixed. The production game and First Playable candidates are separate.

| Mode | Model | Look | Default bangs weight |
| --- | --- | --- | ---: |
| A | Eiku V1.0 | Original glTF materials with existing scene light | — |
| B | Eiku V1.0 | Eiku-specific manga from PR #62 | — |
| C | Eiku V1.1 | Same manga shading, with morph-aware hull | 1 |
| D | Eiku V1.1 | Targeted face midtones, restrained crown highlights, thinner local face hull | 1 |

Both artifacts must pass SHA-256 validation before being parsed. A/B use one mesh instance, C/D use a second mesh instance. The neutral geometry fixes scale and anchor independently of morph weight. The V1.1 stock and hull materials share the exact same `V11_Bangs_Clearance` weights and the renderer accounts for morph positions and normals. Reject V1.1 if that target or its archived default of 1 is missing. Review controls can switch C or D between 0 and 1. Default A/B/C/D are all captured at the same stance, lighting, angle and High quality. B/C differ by the V1.1 export and shape key. C at 0 vs 1 isolates the shape key. C/D at 1 isolates shading and hull treatment.

The original texture is byte-identical across releases. No body, outfit, or accessory edits were introduced by rendering integration. V1.1 contains 117 nonzero indexed GLB vertex deltas, including equivalent export splits. The asset-authoring report records 46 source vertices. The static exported model has one material and no separate eyes, hair or face masks. D uses local proportions and albedo-based weights, keeping the original texture and material identity. D shares C's pass count, UVs, assets and overall lighting. Producer approval of the 4/5 target and iPhone/iPad GPU results remain separate.

## Private mobile review

- The GitHub candidate builds a code-only `dist/eiku-convergence-lab/` with `npm ci` and `npm run build:eiku-convergence`. Do not add model files or images to this repository.
- Use a separate owner-only HTTPS review site. Supply only the two verified archival GLBs through the existing private transfer path, under same-origin `review-models/v10.glb` and `review-models/v11.glb`. The hosted app automatically requests both through the authenticated origin, rejects redirects and hash mismatches, and sends no model data off-origin. A private viewer never changes production or inherits a public file route.
- On iPhone or iPad Safari, open the private review and sign in as the owner if prompted. The models load automatically. Switch A/B/C/D under the same camera, then compare C or D with the bangs control at 0 and 1. Try High/Low and optional 5-second frame measurement. Hide the panel for a full canvas view and tap the canvas to show it again.
- Provision a new isolated site and check logged-out HTTP access to both the HTML and direct paths for both GLBs. Keep preview links and visual evidence in private handoff. No new dependencies are bundled. The compiled review includes the verified Three.js MIT notice.
