# 9C-6-R1 motion recovery — engineering draft

PR #66 `4b3f2b41f7fed4f5c73aca7f69661f913cf94444` failed physical iPhone Balanced/High product acceptance. This draft preserves #66 and has no private asset files, no effects expansion and no release authorization. Passing CI does not clear the visual product gate.

## Reproduction and independently verified root causes

- Pinned PR #66 ran from its normal start in Chromium at 852×393 Balanced/High. The recorded 49.920-second browser session exercised movement, dash and buffered sword, guardian, level-up, reward, creek, replay, optional English and Canvas. This establishes functional progression, not animation quality.
- Original Blender pose evaluation and reimport of the original GLB both reproduced the worst edge stretch ratios: Walk 7.923×, Run 13.161×, Sword 25.288× and Dash 12.485×. Independent Three.js GLTFLoader sampling reproduced large spikes before integration. Discontinuous neighboring arm/torso skin influences explain the worst stretching. In the original Blender authoring, upper/lower-leg local X is approximately the forward axis; flexion around it produced lateral ankle excursion instead of normal stride.
- Game integration added a distinct issue. Rapid Walk/Run/Idle transitions could leave three weighted mixer actions active at once, and Walk→Run reset the gait phase. A near-zero vertical sole residual did not establish horizontal planting.
- The repaired private rig retains node transforms, 27 joints and inverse binds, vertex/UV data, both morph targets, texture bytes, weapon socket, and six clip names/durations. It corrects weight transitions and rewrites the displayed motion in the anatomical plane. It updates no authoritative movement, hit or dash windows.
- In Blender's GLB reimport, the fixed candidate showed worst renderable-edge ratios 1.734×, 2.373×, 3.601× and 1.787× for Walk, Run, Sword and Dash. The corresponding frame maxima for the number of edges above 2× were 0, 1, 59 and 0. Ratios and counts are not a visual pass; sword deformation has residual outliers.
- Runtime preserves normalized Walk/Run phase and samples clock-owned action poses once. Interrupted transitions blend from the displayed skeletal pose into one active clip. Probe ankle positions are diagnostic and do not measure sole contact by themselves.

All captures, the Blender working file, binary GLB and comparison preview stay private. This branch retains the previous stable game and does not combine the Phase II showcase effects. Producer review remains blocked unless independent continuous-motion review and gameplay QA clear the exact rig and build.
