# 9C-2 Combat Renaissance 1.0

2026-11-30 台北 · 十二月技術簡報存檔

## 實機失敗紀錄

製作人用 iPhone High 完整通關。PR #53 候選為 `24c9ee04f590c49a5305e3b8f37ca5d16c48bbbc`。環境 3/5、漫畫 3/5、移動 1/5、揮劍 1/5、閃避／反應 1/5、戰鬥樂趣 1/5、英文整合 2/5、整體 1/5。判定為失敗。通關只證明進程可以走完，手感需要重新驗收。

## 實際根因與處置

| 檢查 | 既有 2D 戰鬥 | PR #53 Before | 9C-2 After |
| --- | --- | --- | --- |
| 輸入／取消 | Phaser Controls 消耗攻擊與閃避邊緣，沿用 Encounter 緩衝。 | 同幀旗標一起送出，Encounter 擇一處理，頁面清空全部旗標。重疊時揮劍會消失。已進劍有效窗時需等整個窗結束。 | 先交閃避，再送同幀揮劍給既有緩衝。保留出刀前 24 ms 有效窗承諾，之後可閃避取消。閃避速度、無敵窗和冷卻沿用。 |
| 起停／方向 | 2D 使用核准的四向動畫，實際位移驅動步態，停止或撞牆時能停止跑步畫格。 | 移動在靜止與全速之間切換。3D 用固定時鐘、當幀有無位移和四向量化控制步態，劍朝向可能與判定方向不同。 | 48 ms 加速、38 ms 煞停，正常跑速不變。步態依行進距離與速度，轉向依輸入向量，攻擊與閃避依領域事件方向。仍為既有程序骨架。 |
| 劍招／音畫 | 2D 劍弧分三段，有傷害數字、短火花、受擊姿勢短停與有限重擊震動。 | 三段劍招共用 190 ms 動畫。傷害窗與姿勢平滑各自進行，音效在 ActionStarted 發出。 | 依各段領域時序播放預備、有效窗、收招。劍弧用實際角度和距離，揮劍風聲移到 HitWindowOpened，命中音仍在 HitResolved。 |
| 敵人／命中 | 敵人方向、預警、亮命中與弱點狀態各自可辨。 | 同一地面樣式跨預警和生效。敵人缺少與命中綁定的回彈，球形效果無大小節奏差。 | 預警加前傾，生效改色與透明度，敵人受擊短回彈。輕／重擊 32／48 ms 只保留劍姿取樣。碰撞、計時、敵人與輸入持續運作。 |
| 鏡頭／幀時間 | 2D 回饋局部且短，保留玩家情境。 | 固定電影鏡頭適合公平比較。慢幀倒數走真實時間，領域每幀最多走 50 ms。High DPR 1.4、MSAA、各敵人外輪廓增加負載。 | 保持同一固定鏡頭、主角描邊與竹林光色。High DPR 上限 1.0、停用 MSAA、減少敵人輪廓 pass。模擬上限改為 100 ms，保留長暫停保護。未有 iPhone GPU 計時，三項負載來源是可驗證的工程假設。 |

基準來源：[2D PR #45](https://github.com/hotblakt/three-realms-english-quest/pull/45)、[2D Combat V2 PR #46 與取證](https://github.com/hotblakt/three-realms-english-quest/blob/c3e64373e1bdb096829ddcbd5df18778fa94eb51/docs/production/forest-combat-audio-v2.md)、[PR #53 程式與軟體 WebGL 數據](https://github.com/hotblakt/three-realms-english-quest/blob/24c9ee04f590c49a5305e3b8f37ca5d16c48bbbc/docs/production/first-playable-evidence/metrics.json)。PR #45 的已存檔製作人回報為遊玩 3/5。此處以它和後續 Combat V2 的 2D 行為作對照。沒有同一台 iPhone 同條件的 2D 數字。

## 參考作品與實驗決策

- **Hades II**。Supergiant 官方更新描述持續調校戰鬥與速度。本案把風聲、出刃與打中分成不同事件，重擊短停是本案測試設定。 [Supergiant](https://www.supergiantgames.com/blog/hades2-warsong-update/)
- **Brawl Stars**。Supercell 將三分鐘短局和進入遊戲的摩擦視為一體。本案保留三分鐘內容並優先看首 10 秒是否能做出有效動作。 [Supercell](https://supercell.com/en/news/titan-game-engine/)
- **Kena: Bridge of Spirits**。官方介紹重擊前聚集腐靈，GDC 說明以特效支持世界。本案用前傾和弱點姿勢告知即將發生的事，維持小量特效。 [PlayStation](https://www.playstation.com/en-tw/games/kena-bridge-of-spirits/meet-the-rot-kena-bridge-of-spirits-cute-sidekick-creatures/) · [GDC](https://www.gdcvault.com/play/1027839/Visual-Effects-Summit-Restoring-the)
- **Granblue Fantasy: Relink**。官方系統以暈眩槽填滿提示連結攻擊。本案區別警示、生效、可打弱點三個時段，檢查孩子能否自行掌握出手時機。 [Cygames](https://relink.granbluefantasy.jp/en/gameplay/)
- **Roblox RIVALS**。公開遊戲說明以先取五勝、短回合和明確獎勵為骨架。本案保留首戰、混戰、守衛和原有獎勵，每次受擊要能即刻辨認。 [Nosniy Games](https://www.roblox.com/games/17625359962/RIVALS)

## 固定 A/B 與量測

用候選 SHA checkout，執行 `npm ci`、`npm run build:first-playable`。提供 `dist/first-playable-lab` 同一份建置。同一裝置、方向、High、第一局種子、固定 Cinematic C 構圖。用 `?feel=before&measure=1` 與 `?feel=after&measure=1`。Before 是 PR #53 行為重播。互換測試順序，避免第二局熟練度偏差。另用 `&renderer=canvas` 測備援與可跳過英文。兩條路徑皆保留原內容和三分鐘上限。

`node --test tests/forest-v3/gameplay-learning-9b1.test.mjs` 在固定時鐘以兩種設定執行實際遊戲腳本。

| 模擬量測 | Before | After |
| --- | ---: | ---: |
| 起步 16 ms 位移，世界像素 | 1.968 | 0.349 |
| 經 16 ms ＋ 80 ms，領域累計 | 66 ms | 96 ms |
| 同幀雙輸入到 ActionStarted | 閃避 16 ms，揮劍丟失 | 閃避 16 ms，揮劍緩衝後 176 ms |
| 首劍後 70 ms 按閃避是否已起動 | 否 | 是 |
| 全流程回歸 | 六場戰鬥、兩次守衛通過 | 同一腳本通過 |

兩組皆跑過英文退路和直接跳過、原有收藏與風刃重玩。上述時間是固定時鐘模擬，沒有計入實體顯示／音訊延遲。0.349 px 是新起步曲線，起步是否太輕仍需 iPhone 感受實測。After High 像素預算在原先 DPR 1.4 封頂的裝置上按面積約省 49%，實際 FPS、GPU 成本、Safari WebGL／Canvas 啟動及 A/B 擷取仍未取得。既有 PR #53 iPhone 尺寸軟體 WebGL High 是 11.78 FPS、幀間隔 p95 131.1 ms。此數字不能當 iPhone 基準。

## 安全行動預覽與驗收

- 僅向製作人開放固定 SHA 的隔離建置，使用受裝置信任的 HTTPS 和登入控管。使用受審閱的靜態建置與授權檔。同站控制存取，不用公開 Pages。記錄部署 ID、提交、High／Low、裝置、WebGL 或 Canvas，驗收後撤下。此 PR 只交付方案。
- 手機用相同角色座標、方向及揮劍時點；以 `window.playableProbe()` 取 DOM 事件處理到 ActionStarted、rAF p50/p95、draw calls、triangles 和解析度。用 `window.playableCapture()` 或裝置錄影，在靜止、預備、有效窗、受擊與閃避各留一張。可將兩條完整 URL 分別傳給 `TEST_BASE_URL` 跑既有 `tests/forest-v3/first-playable-browser.mjs`。實機另拍手指與畫面，避免把 JavaScript 時間當顯示延遲。
- 門檻為 High 戰鬥連續 30 秒：幀間隔 p95 ≤33.3 ms；各 20 次可立即執行的新劍與閃避，觸控至首個可見反饋 p90 ≤100 ms；10 次雙指組合無遺失可緩衝輸入。製作人同機重評移動、揮劍、閃避、好玩，每項至少 3/5，並記錄起步是否遲鈍。再觀察 6 位兒童中至少 4 位自主重玩。
- 待實機確認真實音畫同步、音訊中斷、口說支援與回退、敵人讀招以及 32／48 ms 姿勢停頓是否可感。劍招、敵人和鏡頭仍採程序動畫，沒有新增內容、採購或 Eiku 來源檔。若 High 未達門檻，保留 2D 作手感標竿再隔離查 GPU 成本。
