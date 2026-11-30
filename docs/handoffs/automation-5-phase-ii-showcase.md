# Automation 5.0 Phase II — 12/22 Showcase candidate

Based on PR #66 `4b3f2b41f7fed4f5c73aca7f69661f913cf94444`. Three parallel Codex workers produced an original procedural manga sword crescent, presentation-only hit reaction and event-synchronized procedural audio. A fourth worker integrated those receipts; QA started from the result and added normal CI-discovered tests. See the [dispatch queue](automation-5-phase-ii-queue.json).

| Worker | Claim (UTC) | Local delivery receipt | Claim to commit |
| --- | --- | --- | --- |
| A · VFX | 13:40:16 | `686a79a034565a773bb64068d6d149151909911c` | 76 s |
| B · Impact | 13:40:16 | `afa9b6c500b144daba892a22b56572830e0910b9` | 48 s |
| C · Audio | 13:40:16 | `f8e45b06918df83be54a26011daff32f6364ded5` | 73 s |
| Integration | 13:41:52 | `504fe9fdd41c4aaea81dd6dca8005cbea7cc016d` | 110 s |
| QA | 13:43:55 | `3652cb98b1c20958a2e3964849cf49ec59995ef7` (CI test portion) | 44 s |

These are wall intervals, including work-queue and commit overhead, not model inference timings. Parallel intervals are not additive. All execution was triggered in the active Codex session. No persistent cross-Work dispatch or private asset credentials were given to implementation workers. The integration branch is a review candidate and must not be merged without a separate producer decision.

Default presentation applies to the official WebGL lab only. `?showcase=0` restores the #66 combat presentation and audio with unchanged game state rules; Canvas remains the #66 fallback. The sword and dash timeline remains authoritative. Hitstop holds only the displayed pose. Reduced motion disables hold/recoil/shake while retaining non-motion hit feedback. The existing original procedural audio bus retains mute and speech ducking. No new runtime dependencies or asset licenses.

Private binaries and private preview access details are omitted here. Producer review, Safari performance and artistic acceptance remain pending.
