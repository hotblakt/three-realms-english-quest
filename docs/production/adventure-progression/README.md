# 9C-4B · Adventure and Progression Design 1.0

## Producer evidence and decision

[PR #57, fixed candidate bfd67b7](https://github.com/hotblakt/three-realms-english-quest/pull/57) already supplies three encounters, a dash-to-charged-slash loop, a reachable guardian core, post-win English, and a one-tap rematch. Its score and best live for the session, and the ranged lane alternates. On the physical iPhone, the producer rated movement 3/5, sword impact 1/5, dodge and response 3/5, tactical variety and combat enjoyment 2/5 each, overall appeal 1/5, and replay intent low. The producer specifically linked low sword satisfaction to the weapon's appearance, then clarified that stronger equipment should be earned through experience or boss victories and could come later. This is one adult producer observation. It establishes neither why children stopped nor whether new rewards will overcome the combat issue.

The experiment keeps the baseline combat entry, timing, difficulty, and optional English. It tests whether one visible first-clear reward and a destination worth exploring give the player a reason to take another outing. A lightweight blade and scarf overlay lets us test whether the reward reads at play size without commissioning production art. It cannot establish whether premium art or sword animation would independently improve enjoyment.

## Smallest playable loop

| Beat | Player action and result |
| --- | --- |
| Start | Play as Eiku, a Level 1 bamboo scout. The start card shows the guardian's guaranteed first-clear reward. |
| First discovery of combat | Clear the first sprout wave for 30 XP once. The XP is retained through later defeat or timeout. |
| Boss first clear | Rescue the spirit for 70 XP once, reach Level 2, and automatically equip the Guardian Windblade and jade scarf. Defeat the guardian on any attempt. No repeat clears or XP farming are required. |
| Skill | A successful dash through an attack still enables the same charged sword input. The equipped blade extends its reach from 82 to 106 arena units, with a distinct cyan arc. Damage and normal sword range stay constant. The changed silhouette and reach can be seen on the next outing. |
| Choose a destination | Replay the bamboo grove or enter a creek branch of the same arena. The creek changes scenery and the ranged lane. An optional visible crystal can be found through movement in the lower-right corner. |
| Collect and return | The first find adds a journal entry and 25 XP immediately. The child can return to camp without clearing another guardian. Progress and collection persist on the same origin/browser. The prototype caps at Level 2 and 125 XP. |

No date checks, paid or randomized rewards, missed-day penalties, repeat-clear XP, accounts, uploads, microphone, or recording store. If browser storage is blocked, progression remains available during the current session with a visible notice. The old optional self-practice uses device-local speech playback when available.

## Long-term design

1. **Identity.** Keep Eiku recognizable across the journey. Give players two or three earned titles or scarf styles tied to achievements they can describe, such as spirit rescues or exploration. Keep cosmetics independent from core combat balance.
2. **Experience and levels.** Use a short chapter map with one-time, named milestones for new discoveries, first boss clears, and optional mastery feats. Show an attainable next goal on returning. Levels open routes and tool choices. Avoid repeat XP loops and overlapping currencies.
3. **Skill and gear.** Guarantee the named reward after the first boss clear. Each chapter adds at most one major tactical verb and a visible silhouette change. Later loadouts can trade reach for control or protection. Teach skills through a forgiving encounter rather than menu text. Reuse the same control set and give players an immediate place to try their reward.
4. **Exploration and collection.** Place a clear fork near camp. Link discoveries to spirit journal entries, landmarks, or alternate paths. Let the child choose from a short combat route, a discovery outing, and returning to a favorite fight. Keep known routes replayable and collectibles deterministic.
5. **Returning habit.** The camp shows an unfinished goal chosen by the player and an optional short English mission when one is available. Tasks remain available after a missed day. Boss equipment stays tied to adventure milestones, so a child can opt into speaking without risking the next game unlock.

## Future school English and recording

Keep the battle and assignment state separate. At camp, offer a short guardian- or teacher-configured prompt tied to the actual school lesson. Use listen, practice, record, preview, retry, and explicit submit steps. Child and caregiver must be able to see whether a take is only a draft or shared, with control over review and deletion. Future design must resolve assignment ownership, consent, storage and retention before taking real recordings. Keep voice recognition feedback optional and correctable. The daily invitation is flexible, and an unfinished or missed school task never takes away earned adventure progress. This milestone retains the optional PR #57 practice card only.

## Benchmark decisions

| Source | What carries into Three Realms |
| --- | --- |
| [Pokémon Legends: Arceus](https://legends.arceus.pokemon.com/en-us/gameplay/) | Research entries can contribute to rank and new areas. Use discoveries and a small journal to give traversal durable meaning. |
| [Supercell, Brawl Stars Mastery rollout](https://supercell.com/brawlstars/en/blog/release-notes/mysteryatthehub-patch-notes/) | Its historical Mastery rollout links visible profile identity to one-time rewards. Apply the identity and milestone principle without copying the economy or asserting Mastery is current. |
| [Nosniy Games, Roblox RIVALS](https://www.roblox.com/games/17625359962/RIVALS) | Short matches leave room for a concrete weapon or skin goal. Here the first clear gives the promised item directly. |
| [Supergiant Games, Hades II Olympic Update](https://www.supergiantgames.com/blog/hades2-olympic-update/) | New areas, weapon aspects and home decoration give different reasons to return. One gear effect and one fork are enough for this test. |
| [Netmarble, Solo Leveling: ARISE weapon guide](https://guide.netmarble.com/sololv/84) | Weapons can carry a distinct active skill relationship and affect encounter choices. Give the blade one readable effect on a skill the child already knows. |

## Product validation

Use the pinned PR #57 and this candidate on the same iPhone or iPad, screen orientation and sound. Alternate order. Use fresh browser profiles where appropriate and avoid explaining the reward or prompting a replay. Start with the two siblings, then 6–8 children aged 8–11 with caregiver consent. Log anonymous manual counts, no voice or video. Treat small-sample effects as directional. Report first-clear rate alongside voluntary replay to avoid describing the experience only for strong players.

| Measure | Threshold to continue |
| --- | --- |
| First win accessibility | At least 70% of all players clear within two attempts. The candidate is no more than 10 percentage points below PR #57 on first or second attempt. |
| Reward comprehension | At least 75% of first-clear players can name or point to the change and say how they earned it without prompting. |
| Reward visibility and use | At least 75% of first-clear players notice the blade or scarf at gameplay size, and at least 60% of second-outing players execute or deliberately try the charged strike within 20 seconds. |
| Voluntary next outing | At least 65% of first-clear players choose a second outing within 15 seconds, at least 20 percentage points above PR #57. Report both the first-clear subset and all-player rates. |
| Exploration | At least 50% of first-clear players choose the creek on their next outing. At least 75% of creek visitors find the feather crystal without help, and at least 80% can point to the resulting journal entry. |
| Voluntary return | In a 24–72-hour follow-up with no reminders or rewards for attendance, at least half of pilot players choose to open the game when offered alongside other activities, and can state what they want to do. |
| Fun check | Median at least 3/5 combat enjoyment and 4/5 desire to take another outing on a five-face scale. Track sword impact separately. If replay rises but combat remains low, iterate on the core combat before expanding rewards. |

Technical release criteria include intact dual-touch and 60-second timer, one-time boss XP, reload persistence of gear and collection, and bypass of English. Start/return, battle, loot, gear, and load must be verified on physical Safari. No classroom content or child recording is needed to evaluate this slice.

## Run

Serve the repository root and open `/labs/forest-9c3a/`. Use `?progression=0` for a progression-off comparator and the pinned PR #57 when comparing releases. `?measure=1` enables a local read-only snapshot for QA. To produce the single-file build, run `npm ci` and `node labs/forest-9c3a/build.mjs dist/adventure-progression.html`.

## Candidate verification

The bundled HTML passed a Chromium browser-driven first clear, optional English open/close, Level 2 and gear restore after reload, creek selection and discovery, immediate camp exit, collection restore after reload, and progression-off isolation. Simultaneous move and sword were verified at 852×393, 393×852 and 1194×834. The normal build and Node regressions passed (169 passed, 20 skipped). The base combat tests and three progression-specific tests passed. These are browser automation and regression results. Physical Safari, child enjoyment, return behavior, and visible gear appeal remain unmeasured.
