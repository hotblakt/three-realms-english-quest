# Three Realms · 9C-3A · Game Fun Renaissance 1.0

December design decision archive · 2026-11-30 · Bamboo Rescue (竹林救援)

## Decision

Test whether a child can read a threat, choose a response, see a consequence, and volunteer a second run. Keep the challenge within 60 active seconds. Build the experiment as an isolated Canvas lab using the existing Eiku web sprites, enemy atlas, ground, torii, and English prompts. Standalone Canvas helps us test the encounter independent of WebGL workload, although presentation changes alongside encounter design. The prototype cannot isolate the causal effect of visual presentation. A follow-up can run the same rules in both renderers once the playtest supports the rules.

## Baseline diagnosis

[PR #53 at 24c9ee0](https://github.com/hotblakt/three-realms-english-quest/tree/24c9ee04f590c49a5305e3b8f37ca5d16c48bbbc) · [PR #55 at 1e00f02](https://github.com/hotblakt/three-realms-english-quest/tree/1e00f02494e3469c43154882ac5d53b7d2b1083f) · [PR #55 release evidence](https://github.com/hotblakt/three-realms-english-quest/pull/55#issuecomment-7259599428)

| Dimension | Observed in source and candidate flow | Design hypothesis to test |
| --- | --- | --- |
| First 10 seconds | The start card opens directly into a single nearby sprout. The same opening and encounter order appear in both builds. The meaningful objective and wind blade are encountered later. | Show a spirit to rescue, with a warning and a safe response or a rewarded dash immediately. |
| Combat decisions and enemy variety | Both builds already have a melee sprout, ranged seed, and guardian recovery window. The solo opener can be cleared by closing the gap and mashing sword. The two-foe encounter introduces positioning, but swords usually solve both. The guardian finally requires waiting for recovery. | Give the melee threat and ranged lane distinct timing and pressure. Mix them in one wave and keep a real tradeoff about which threat to remove first. |
| Risk and reward | The baseline dodge protects and combat V2 supports counter mechanics. The 9B-1 lab flow prioritizes completion. The generic results do little to communicate whether a defended hit and an ordinary retreat produced different outcomes. | A dash crossing the impact halo earns an immediately visible, time-limited stronger sweep. Retreat preserves hearts and trades away extra damage. |
| Skill combinations | #55 preserves queued sword after dodge and permits a cancel in the active window. The wind blade remains a subsequent-run reward. | Place dash → powered sword in the first encounter, and make its value evident against the boss core. |
| Encounter pacing and agency | First clear shows a manual transition card. After the second fight a rest screen offers English or continue. The sequence has fixed targets and intermissions. | Use a short automatic breath after each clear. Let movement, target selection, and risk determine the fight. Put English after the win. |
| Replay | #53 and #55 already offer a next-run wind blade, a badge, and a small repeat offset. Both use the same wave order and outcome cards. | Provide instant replay with an observable ranged lane switch and an earned session best. Test whether either reason actually motivates children. |
| Audiovisual | #55 adds hit timing, warning/active phase, recoil, sound and hit hold. Producer hardware scores improved on movement, sword and dash from 1/5 to 3/5. Environment and manga went from 3/5 to 2/5. | Distinguish warning, safe dash, charged hit, shell block and rescue without increasing visual noise. Use visual-plus-audio cues and a mute control. |
| Optional English | #53 offered English before the guardian, with a skip and local recognition or self-practice. #55 retained this flow. The latest device review did not test English. | Keep speaking optional and available at the rescue screen. The slice uses offline TTS when installed, with self-practice always available and no microphone. |

Producer iPhone High enjoyment and overall appeal stayed 1/5 on both. This supports prioritizing encounter design. The producer sample is one person. Child replay motivation and the role of presentation are open questions. Automated input reproduces what the rules permit, while observation of children is needed to assess fun.

## One-minute challenge

| Beat | What the child does | Consequence |
| --- | --- | --- |
| Opening, target 0–10 s | Tap Start. See the trapped spirit and sprout. Read the contracting impact ring. Step out, swing first, or dash through just before impact. | Stepping out is safe. A well-timed dash grants a 2.6-second powered sweep, clearing the sprout in one hit. The joy-stick and two buttons remain constant. |
| Mixed pressure, typically next | Deal with the nearby sprout or move for the Wind Seed while avoiding its aimed bolt. | Focusing on the sprout reduces close pressure. Rushing the seed removes the ranged lane. Dash through a bolt for a sweep that can catch both. |
| Finale | Let the guardian slam, read the open core, then close in. | The core allows two normal hits or one powered strike per opening. The safer small punish remains viable. The riskier counter reduces the number of openings. |
| Results | See rescue, score and best, choose replay or optionally speak to the spirit. | Replay takes one tap. Wind Seed enters on the opposite side. English rotates through the, they, did and was by attempt and never changes scoring, unlocks, health or timer. |

The timer is a 60-second cap, with no forced waits for a successful fast clear. Score combines normal damage, charged damage, defeats, dash opportunity, time left and remaining hearts. Only current-session best is stored in memory. Seed lane alternates deterministically for a fair comparison. A score is shown on success, defeat or timeout, with the same immediate replay affordance. No accounts, uploaded events, unlock grind, extra loadouts, monetization or imported reference-game assets.

## Benchmarks and decisions

| Reference | Design takeaway applied to this candidate |
| --- | --- |
| [Brawl Stars modes, Supercell](https://sc-brawlstars.zendesk.com/hc/en-us/articles/49526599632923-Game-Modes) | Give the round one legible goal. Test clean visual read and mixed pressure within one small arena. |
| [RIVALS, Nosniy Games](https://www.roblox.com/games/17625359962/RIVALS) | RIVALS frames progress around discrete wins in a first-to-five duel. Translate the rapid rematch into a single tap and keep the next attempt comparable. |
| [Hades II, Nintendo and Supergiant Games](https://www.nintendo.com/us/whatsnew/battle-beyond-the-underworld-in-hades-ii/) | Boons illustrate why one action can alter the value of the next. Prototype one explicit dash/sword interaction before expanding build choices. |
| [Pokémon official trainer guide](https://diamondpearl.pokemon.com/en-us/trainersguide/fundamentals/battling/) | Matchups create a reason to change one’s move choice. Translate that into melee spacing, a projectile lane, and a core window, with the arena itself communicating each response. |
| [Kena, Ember Lab co-founder Josh Grier](https://blog.playstation.com/?p=331749) and [official game overview](https://www.playstation.com/en-us/games/kena-bridge-of-spirits/) | A small spirit makes the reason to fight visible. Confirm rescue with a visible state change and distinct cue. |
| [Matthew Davis, GDC 2019 Into the Breach design slides](https://media.gdcvault.com/gdc2019/presentations/Into%20the%20Breach%20Postmortem%20Final.pdf) | The design postmortem discusses telegraphing, streamlining and cuts. Lock the Seed’s aim at warning start, so reading the line opens a meaningful escape. |
| [Vlambeer, GDC Nuclear Throne development talk](https://gdcvault.com/play/1020517/Performative-Game-Development-The-Design) | Public iteration informed development. Adapt this as observation-led tuning with the target audience and repeated measurement after changes. |

## Child playtest

Run two held-out siblings or peers for the initial pilot, then 6–8 children ages 8–11 before a product greenlight. Ask guardians to consent. Use anonymous tally marks or manual observations, with no recording by default. Use the same physical iPhone or iPad, orientation and sound level. Alternate starting with #55 High or 9C-3A, give the same neutral instruction, and let each child choose to replay or stop. Time from Start and record variant order and any assist. Do not ask for English before the main replay observation. Treat scores as directional in small samples.

| Measure | Candidate threshold |
| --- | --- |
| Opening | At least 75% perform a deliberate move, sword or dodge within 10 s without adult coaching. |
| First clear and pacing | At least 75% clear the first wave within 15 s. At least 60% rescue within two attempts. Report completion time and median idle gaps. |
| Decision quality | At least 60% show a deliberate adjustment (retreat, charge then slash, change target, or wait for core) and can point to the cue that prompted it. Note which enemy they prioritized. |
| Enjoyment | Median at least 4/5 on a five-face scale. Ask what they would try next before explaining what changed. |
| Voluntary replay | At least 65% choose an immediate second round within 15 s, and at least a 20 percentage-point increase over #55. The adult must not prompt replay. |
| Feel and performance | On physical Safari, frame-interval p95 at most 33.3 ms and touch-to-visible-action p90 at most 100 ms, measured during mixed-wave play. Console simulation markers are not touch-to-photon evidence. |
| Optional English | After replay intent is captured, record voluntary phrase selection and whether the child can close it or replay without help. Verify TTS and offline fallback on both devices. |

Lead with replay. If physical playtest replay misses the threshold, examine where the child stopped and what they attempted. Tune the earliest repeated confusion or disengagement before adding mechanics.

## Run locally

Serve the repository root with `python3 -m http.server 8080` and open `http://localhost:8080/labs/forest-9c3a/`. Move with touchscreen stick or WASD/arrow keys. Use the Sword/Dash buttons or J/K. Add `?measure=1` for the local read-only `window.sliceProbe()` snapshot and event timestamps. To make an offline HTML file, run `npm ci` and `node labs/forest-9c3a/build.mjs`. Use a browser that executes local HTML JavaScript, or serve that one file privately for a device test.

## Verification of fixed candidates

- Built PR #53 and #55 from their exact head SHAs. Both booted WebGL High in Chromium with a phone viewport. Browser-driven input completed the opening, mixed wave, English open/skip, guardian, and wind blade result for both in Canvas mode. The runs cleared in roughly 10 seconds with automation, including fast interstitial clicks. That demonstrates available actions and progression, not human pacing or High performance.
- The 9C-3A browser exercise used 852×393, 393×852 and 1194×834 touch layouts. Simultaneous move/sword worked in each. A scripted 852×393 route exercised the charged slash, cleared in about 19 seconds, opened and closed English, and replayed with three fresh hearts, the retained best, and the alternate spawn. These measurements are browser automation evidence.
- Production build and Node regression passed locally (166 passed, 20 skipped). The slice has regression tests for the opening dodge/retreat tradeoff, alternating ranged lane, guardian recovery, timeout, and fresh-run reset. Child response, physical Safari, and physical audio and latency remain pending.
- The draft is based directly on `main` so reviewers see the isolated slice. The older experiments remain reference candidates. No production workflow, production entry, or repository artwork changed.
