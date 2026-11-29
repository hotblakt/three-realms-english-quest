# 8D-1 霧竹林電影感視覺基準 2.0

候選入口為 `/forest-cinematic-preview/`，正式建置路徑為 `/three-realms-english-quest/forest-cinematic-preview/`。以 PR #46 `2156ca31f0a226d782349a92a865131d61bc653e` 為對照，範圍為石燈小徑既有竹芽試煉。守衛畫面用於確認原有大敵預警仍可讀。原有 Forest 2.0 及 Forest 3.0 入口保留。[PR #46 已成功的部署紀錄](https://github.com/hotblakt/three-realms-english-quest/actions/runs/46205109734)

## 視覺診斷與候選做法

同位置原版中，角色、亮綠竹冠及多塊文字面板同時爭奪注意力。角色輪廓只占畫面高度約 30%，細小細節受現有取樣和平面前後景重疊所限。原版 iPhone 模擬 DPR 為 3，Canvas 實際仍是 867×400。角色待機來源 256×256，Canvas 啟用平滑且品質屬性為 `low`。提高貼圖只能改變該輪廓的取樣，無法解決角色、地標及預警重疊。

候選以 1.52× framing 為預設，沿用鏡頭邊界與既有人物身高。戰鬥中收起附近的方向牌，保留目標及實際預警。前景竹冠淡化以原人物及敵人重疊條件為基礎。石燈小徑加一張 512×256 的程序化暖色光池與斜入射光圖層，畫面邊緣用低強度冷色襯底，保留角色及敵人地影。環境微粒上限為五個，減少動態時停止顯示。重擊鏡頭振幅減半。碰撞、橋、溪岸、命中形狀、連斬及奧義規則均沿用既有域。無需法線貼圖。

HUD 換為小型體力／風力條、連斬計數、奧義刻度、閃避與反擊狀態，沿用真正的遊戲資料。上方保留簡短目標。接近互動物時描亮「互動」按鈕，保留文字和圖示、語音選單、安全撤退與守衛生命。肖像欄使用已核准的影空南向圖裁切，正式肖像仍待出圖。模擬橫向操作鈕均至少 44×44 CSS px。候選資料庫為 `three-realms-forest-cinematic-v2`，音訊偏好另存。第一章風刃資格仍以原方法唯讀判斷。

| 構圖與貼圖 | 角色輪廓高度／畫面 | 登錄紋理 RGBA 等值 |
| --- | ---: | ---: |
| PR #46，1.30×／256 | 29.8% | 53.45 MiB |
| 候選寬景，1.30×／256 | 約 29.8% | 53.95 MiB |
| 候選預設，1.52×／256 | 約 34.8% | 53.95 MiB |
| 候選近景，1.70×／256 | 約 39.0% | 53.95 MiB |
| 候選預設構圖／384 | 約 34.6% | 101.14 MiB |
| 候選低畫質，1.52×／256 | 約 34.8% | 53.45 MiB |

輪廓取樣以 alpha 高於 40 計算，含飄帶或裝備，單幀值會因姿勢而異。以相同站姿第 0 格和同一地點另外擷取 256／384 對照。不同貼圖級別以完整導覽選定，圖集中只載一組四向 Run／Idle。沿用四張靜態 384 備用圖，這些獨立素材沒有移除。RGBA 數是已登錄來源寬高×4 的合計，不是 GPU、瀏覽器或整場景的記憶體峰值。模擬 iPad DPR2 軟體 WebGL 測到 573×400 backing，手機 DPR3 仍為 867×400。手機 backing 約 1.32 MiB，是額外以單個 RGBA 緩衝估計的數字。

## 研究依據及限制

指定六個網址在此環境均遭連線代理回傳 HTTP 403。因此沿用製作人提供的結論作設計依據，並驗證專案實際安裝的 Phaser **3.90.0** 和本地 LightPipeline。它支援相機縮放，法線貼圖照明的 Light2D 管線位於 WebGL。本次燈光不依賴該管線。

- Kena 的照明與氛圍方向對應單一暖光方向、冷色周邊和節制的光池。[視覺身分](https://80.lv/articles/visual-identity-development-of-kena-bridge-of-spirits) · [Ember Lab 照明](https://www.unrealengine.com/developer-interviews/the-magic-of-creating-kena-bridge-of-spirits?lang=en)
- Ori 的先驗證可玩布局原則對應固定既有碰撞與橋，先量角色、預警和退路的可讀性。[Ori 製作](https://airborn-studios.com/projects/ori/)
- Hades II 的混合管線與依平台調整方向對應一套核准角色素材、程序化低成本效果與獨立品質備援。[Hades II 圖形管線](https://www.digipen.edu/showcase/news/hades-2-graphic-programmer)
- Phaser 相機與燈光約束對應可切換但不疊載的測試入口。[Phaser 燈光文件](https://www.phaser.io/oss/docs/phaser/concepts/gameobjects/light) · [相機文件](https://docs.phaser.io/api-documentation/3.88.2/class/cameras-scene2d-camera)

## 技術路線與素材

| 路線 | 視覺及遊戲 | 相容性、投入及時程風險 |
| --- | --- | --- |
| A 改良 Phaser 2D | 先改善焦點、可走區與 HUD。候選證實能以現有碰撞運行。光影仍受既有平面素材限制。 | Canvas 和 WebGL 可共用。不增引擎授權費用。按單一遭遇估計另需 2–4 個工程人日做素材導入、構圖微調和行動驗收，繪製時間另計。 |
| B 混合 2.5D | 只在批准場地加入可分層樹冠、局部視差、方向陰影或有預算的法線材質。保留 2D 戰鬥平面。 | Safari 需要雙路徑驗收。小範圍技術試作估計 5–10 個工程人日，新增拆層、法線與資產作者時間，仍有顯示差異風險。 |
| C 其他引擎或角色動畫管線 | 新引擎可能改善 3D 照明和動畫。也可獨立替換動作產線，把合格動作匯回 Phaser。 | 移植需重做輸入、存檔、碰撞與網頁部署，初次工作估為數週以上，金額與人力資料不足，排程風險最高。動畫小批次試驗可日後單獨驗證。 |

12 月展示建議使用 A。優先補石燈練習場的疏密對比材質、能獨立柔化的樹冠與前後景、能看清足點的地面和低層陰影，以及核准的影空肖像。需要正式多向攻擊或閃避時再用核准身份的原生畫格，拒收的 Slash、Dash 繼續排除。現有候選支持取證和方向選擇，仍不足以證明已達概念品質。

## 操作及重現

相機測試使用 `?camera=wide`、`?camera=framed`、`?camera=close`。用 `?tier=384` 完整重載不同貼圖。用 `?quality=low` 停用新光池、冷色邊緣、微粒與額外衰減，保留 HUD 及相機。網址可加 `renderer=canvas` 或 `renderer=webgl`。遊玩畫面沒有診斷選單。

啟動基準與候選的 Vite 開發伺服器後，使用 `tests/forest-v3/cinematic-audit-browser.mjs <baseline> <candidate> <output>` 取同位置畫面。用 `tests/forest-v3/cinematic-performance-browser.mjs <baseline> <candidate>` 配對取樣。連續觸控錄影使用 `tests/forest-v3/combat-experience-browser.mjs`，候選設定 `FOREST_ENTRY=/forest-cinematic-preview/`。錄影從南口開始，連續走到石燈並打完首戰。

## 實測結果

手機探索畫面可見的目標與狀態面板佔 Canvas CSS 面積由 **7.27%** 降為 **5.90%**，軟體 WebGL 的模擬平板由 **2.96%** 至 **2.21%**。估算加總可見面板矩形，觸控按鈕另檢查尺寸。1.70× 時可走空間較窄，因此保留 1.52× 預設。現有敵人與角色近戰貼身時仍有輪廓重疊，後續素材需要清楚的動作剪影及更明確的前景分層。

同設定下以 Chromium Canvas 模擬 iPhone 852×393 DPR3，分別對原版、候選及低畫質交替做三組冷啟動和同頁重載。無網路限速、未攔截資源、停用 Service Worker。首繪時間含本機 Vite 及瀏覽器暖機，p50／p95 為三次取樣的中位數及最大值。幀間隔為各次 90 個 requestAnimationFrame 取樣，不等於 GPU 時間。

| 指標 | PR #46 | 1.52× 候選 | 低畫質 |
| --- | ---: | ---: | ---: |
| 首繪冷啟動 p50／p95 | 632.8／762.6 ms | 609.4／621.7 ms | 617.8／642.5 ms |
| 首繪重載 p50／p95 | 568.5／579.0 ms | 545.6／629.1 ms | 570.0／575.4 ms |
| 短路線幀間隔 p50／各次 p95 範圍 | 16.7／16.7–16.8 ms | 16.7／16.7–16.8 ms | 16.7／16.7–16.8 ms |

候選重載 p95 此次比原版多 50.1 ms。另以實際連續首戰擷取完成繪製的間隔，原版單趟 p95 為 20.7 ms，候選為 21.4 ms，均低於本次暫定 33.3 ms 門檻。兩組都完成三連斬及首勝並承受 1 點傷害。短採樣不能外推為所有路段的 60 FPS，也沒有評估真機 GPU 或電池消耗。Phase 10 仍需實機複驗。

本機 `npm ci`、正式建置、159 項 Node、11 項 Python 及 Actions 語法均通過。20 項完整 QA 繼續待驗收。模擬 iPhone 和 iPad 橫向觸控都完成電影感入口首戰。既有 Alpha 在桌面與模擬 iPhone Canvas、模擬 iPad 軟體 WebGL 通過過橋、溪岸阻擋、撤退、疾風跟隨與英文降音。語音事件為模擬。另驗證雙分頁的交易去重，以及同一來源的原 Alpha 存檔與音量經候選寫入後原樣保留。原有 56 個公開資產、疾風和敵人圖、Forest 2.0 與戰鬥領域均逐位元組一致。

[原版與候選實拍對照、連續影片及完整量測](forest-cinematic-evidence/README.md)

正式建置以本機 GitHub Pages 子路徑驗證。穩定森林、原 Alpha 和電影感入口均可啟動，電影感肖像及 HUD 可渲染。這次交付推送候選分支，等待同一部 iPhone Safari 比較 1.52× 前後構圖、預警和撤退方向，再決定是否保留此構圖。
