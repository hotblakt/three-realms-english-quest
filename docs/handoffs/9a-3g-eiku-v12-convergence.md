# 9A-3G Eiku V1.2 Premium Anime Convergence

12/22 Technical Showcase review. Based on PR #64 fixed at `dca01853315543ef8805d17c3eadc4b3eb03fb69`.

| Mode | Model | Material |
| --- | --- | --- |
| D | V1.1 | Producer-approved baseline |
| E | V1.1 | Premium Anime 2.0 with the established V1.1 region approximation |
| F | V1.2 | Pinned iris basecolor, exact UV0 region atlas, and mask-driven face, skin, iris, hair and cloth shading |

The review keeps the pose, forest light, tone mapping and fixed cameras. Camera C is the settled gameplay spawn camera. F imports the original embedded basecolor including the published iris edit. A separate 2048² label atlas is read in linear data space, nearest filtered, without mipmaps. F adds one texture lookup, preserves the existing hull pass and shares the morph weights between the visible mesh and the hull. The source atlas is categorical, including a candidate hair region. Edges and local classifications still need art review. Labels identify material zones. Facial lighting is computed from normals and the existing character light, with no directional face SDF.

Both V1.2 shape keys are verified by name and default weight. The controls adjust the shared bangs weights in V1.1 and V1.2 and independently adjust the V1.2 face polish. The source GLB is unrigged. Model geometry, UVs and morph data are loaded unchanged. The body shader takes the standard Three.js deformation path. The outline code skips future skinned meshes pending a dedicated outline and animation pass. Full skeletal animation remains outside this review.

Build with `npm run build:eiku-v12`. The public code-only artifact contains no private binaries. The owner-only review artifact adds `review-models/v11.glb`, `review-models/v12.glb` and `review-models/v12-mask.png` via a private deployment archive. The browser checks each input against the pinned checksum before use. The preview retains the 5-second frame sampler at matched quality settings. iPhone/iPad Safari hardware and producer ratings for face, anime styling and overall appeal remain review gates.
