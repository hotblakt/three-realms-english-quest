# 9C-4A · Character Animation Renaissance 1.0

**Status:** isolated art-direction prototype. Baseline PR #58 `347f0a41f03608c37754931971c828c9c0d6513b`, which contains PR #55 `1e00f02494e3469c43154882ac5d53b7d2b1083f`. Draft review against the #58 branch.

## Existing animation and combat

The forest preview has approved directional Run/Idle sprite atlases and separate Cast material. Sprite sequences are useful as a silhouette and rhythm check, but cannot supply stable per-frame sword sockets. The earlier east combat pilot's Slash and Dash were rejected. This comparison reuses the repository's procedural traveler, not the private Eiku or vendor assets.

PR #55 separated attack phase, player input buffering and combat clocks, and introduced velocity-sensitive stride, frozen action facing, contact pose hold and independently drawn warnings. PR #58 inherits those changes while consolidating the standalone build and browser test gate. The three first-playable sword stages are authored in the encounter combat domain. Stage one has 45 ms windup, 80 ms active, and 110 ms recovery. Dodge movement lasts 160 ms. The older 2D 60/90/150 ms profile is a separate baseline. No gameplay clock, input buffer, cancel, hitbox, save, reward or learning code was changed.

## Reference reading and design choices

- [Cygames · Granblue Fantasy: Relink gameplay](https://relink.granbluefantasy.jp/en/gameplay/). Link Attack and Chain Burst illustrate differentiated feedback and readable action hierarchy. For Three Realms, keep acceleration and pose readable before adding secondary flourishes.
- [Supergiant · Hades II gameplay showcase](https://www.supergiantgames.com/games/hades-ii/). Benchmark fast action legibility from a fixed gameplay view. Use short anticipation, a distinct contact phase and release poses instead of lengthening input lockouts.
- [Demon Slayer official Infinity Castle trailer](https://demonslayer-anime.com/news/?id=68226). Cinematic reference for separating actor silhouette and blade trail. The prototype uses an original amber trace with stable framing, without adopting the show's characters, frames, effects or camera cuts.
- [Game Developer magazine · June/July 2010](https://media.gdcvault.com/GD_Mag_Archives/GDM_JuneJuly_2010.pdf). Its anticipation/action/reaction framing guides the three fixed review moments.

These are qualitative design references. The sources do not establish the reference titles' internal rig or exact timings.

## A/B controls and evidence

From the repo root run `npm ci` and `npx vite --host 127.0.0.1 --port 4247`. Open `http://127.0.0.1:4247/animation-renaissance-lab/`. Pick movement, slash or dash and scrub or play once. To reproduce captures, run `node animation-renaissance-lab/verify.mjs` with Chromium installed through Playwright, or set `CHROMIUM_BIN` to a compatible Chromium.

[Start](movement-start.jpg) · [Brake](movement-brake.jpg) · [Anticipation](slash-anticipation.jpg) · [Slash](slash-active.jpg) · [Follow-through](slash-recovery.jpg) · [Dash load](dash-load.jpg) · [Dash burst](dash-burst.jpg) · [Dash settle](dash-settle.jpg) · [Machine-readable evidence](metrics.json).

Both columns use identical orthographic camera, geometry, travel and sample time. A is a controlled reconstruction of #58's pose targets and ground sector; it does not duplicate the full forest or contact-hold renderer. B smooths stride weight, reduces bounce, counter-rotates the upper/lower body, shifts weight into and out of sword release, and uses one non-repeating crouch/push/settle dash. Its trail is sampled from the actual blade-tip and grip transforms and visible only in the same active window. The last 28 ms of dash settle are presentation-only and contribute no motion to the simulation.

## Rigged Eiku handoff and limitations

Keep the action clock and locked heading gameplay-owned. An eventual rig adapter maps additive hip, torso, arm, pelvis and leg channels to named joints. Bind the sword to the weapon-hand socket and derive trail points from real grip/tip transforms after evaluating the animation mixer. Feed grounded distance into gait, use in-place clips, and leave movement/collision in the simulation. Validate foot planting using contact markers and IK before replacing the procedural adapter.

The traveler has rigid primitives, no skinned Eiku, IK, authored secondary scarf, or root-motion retargeting. The programmed rotations are an art-direction probe, not final animation. Two viewports are a review tool and not a mobile performance claim. Chromium software WebGL verifies rendering/controls; touch feel, final animation weight, real hit/SFX sync and physical Safari performance remain open. No preview deployment or production integration is included.
