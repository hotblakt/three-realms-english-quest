# 8A-2 敵人視覺體驗 1.0

候選入口為 `/forest-v3-preview/`，正式建置使用 GitHub Pages 專案子路徑。基準 `8aec2d494bd849fca4432331dd007f70140cf228` 為 PR #44。製作人回報 Combat Experience 1.0 在 iPhone Safari 功能驗收 6/6，整體體驗 3/5。三個敵人的造型獲核准。本次執行期外觀及正式動畫另待核准。

## 來源與方向裁決

唯讀取得 `assets/forest-enemies-v001-directional` 固定提交 `c11edc448fc303398c01f16da457660e270aba86`。指定 ZIP 實測 9,923,699 bytes，SHA-256 為 `7eefdc15e108b585c9b7b21dca96063daba25951afae770daf3f2159998b3296`。19 項 ZIP 項目通過 CRC、唯一性、路徑檢查與 18 項內部 SHA-256 核對。逐項驗證原始三張圖、12 張 1024×1024 RGBA 方向候選、方向標籤及 `(512,800)` 的估計錨點含義。原圖與 ZIP 保留在私有素材庫。

| 角色 | 採用與備援 |
| --- | --- |
| 竹芽 | 四向均採用。用有效 alpha 的接地像素重新估算腳底原點。 |
| 風籽 | 採北、西向。南、東向風帶在象限邊緣被裁斷，拒絕輸出。探索與南向用西向側身，東向借用西向畫格並在執行期鏡像。兩者都是明示備援。 |
| 苔木守衛 | 四向保留。東西向略偏三分之四角。守衛實戰固定用東向，沿用已驗證的東向命中幾何。開核圖缺件，恢復時用青環及「核心可攻擊」提示。 |

清理僅移除 0–2/255 alpha 的殘留像素。等比例降採樣、透明留邊最少 4px。以實際有效輪廓量尺估算竹芽 32.8、風籽本體 28.2、守衛 113.9 世界像素，分別約為預設影空站姿 36%、31%、125%。風籽的側邊風帶無法代替身高，浮空基準 12 世界像素，另畫地影。每方向腳底、裁片與來源雜湊見 [執行期圖集清單](../../forest-v3-preview/assets/enemy-v001.json)。可在有來源 ZIP 的本機用 `python -B scripts/prepare_forest_enemies.py <archive> <output>` 重建。此次重新建置輸出與提交版本逐位元組相同。

## 呈現與載入

地影固定在實際碰撞足點，角色依足點深度排序。近處竹冠依敵人體型局部淡化，守衛 HUD 避開右側站位。沿用原暖橙色攻擊預警與命中座標。竹芽會輕微呼吸、移動彈動與散葉。風籽有浮動、蓄風與消散，投射物沿用原本的實際命中物件。守衛有較重的預備、衝擊粒子與恢復提示。受擊會閃色與短促後縮，減少動態停用浮動振幅、受擊位移與粒子移動。所有新動態都是程序化呈現。

單張 512×320 無損 WebP 含 10 格，壓縮 **139,378 bytes**，基本解碼 **655,360 bytes（640 KiB）**。圖集在必要啟動完成後獨立下載與解碼，5 秒逾時、尺寸或畫格註冊失敗均保留替代標記並提示。瀏覽器實測封鎖圖集請求時仍可進場，敵人仍可見。預警、碰撞、傷害、計時與獎勵沿用既有介面。Forest 2.0、原有 56 個公開資產及四張疾風執行期圖逐位元組一致。

[八張實際渲染與取證說明](forest-enemy-evidence/README.md)

## 重現方式

- 本機品質檢查執行 `npm ci`、`npm run build`、`node --test tests/*.test.mjs tests/forest-v3/*.test.mjs src/forest-v3/world/*.test.mjs src/forest-v3/domain/*.test.mjs`、`python -B -m unittest discover -s tests -p 'test_*.py'`。
- 啟動 Vite 後，用 `node tests/forest-v3/enemy-visual-browser.mjs` 擷取八張圖。使用 `FOREST_DEV_ORIGIN` 與 `FOREST_EVIDENCE_DIR` 指定網址和輸出。Playwright 與 Chromium 可用 `PLAYWRIGHT_MODULE`、`CHROMIUM_PATH` 指定，遊戲無新增依賴。
- 比較效能在相同硬體以兩個 Vite 開發伺服器分別啟動基準和候選，再執行 `node tests/forest-v3/enemy-performance-browser.mjs <baseline> <candidate>`。

## 效能與回歸結果

同一台機器以 Chromium 156 的 Canvas 模式和本機 Vite，在 852×393 比較 PR #44 基準與此候選。依序交替三組新瀏覽器上下文，關閉 Service Worker，無網路節流。每組取首個場景呈現時間及竹芽遭遇中 150 幀。中位數如下。

| 指標 | PR #44 | 8A-2 |
| --- | ---: | ---: |
| 首畫面 | 1,807 ms | 1,591 ms |
| 圖集下載 | — | 26 ms |
| 首次觀測圖集可用，從導覽開始 | — | 2,029 ms |
| 幀間隔 p50 | 16.7 ms | 16.7 ms |
| 每組幀間隔 p95 的中位數 | 49.9 ms | 33.4 ms |

候選各組幀間隔 p95 為 33.4–50.0 ms。首畫面包含瀏覽器與開發伺服器開銷，圖集可用時間含排程與查詢。樣本小、未控制作業系統快取，也未量實機 GPU 峰值。這些結果不能外推為 Safari 的載入或流暢度承諾。[逐次取樣](forest-enemy-evidence/performance.json)

本機 `npm ci`、正式建置、147 項 Node 和 11 項 Python 測試與 Actions 語法檢查通過。20 項完整 QA 留待驗收。連續觸控從全新存檔南口到石燈小徑，驗證發現、開戰前後出劍和閃避、擊敗與返程。桌面 Canvas、模擬 iPhone Canvas 和模擬 iPad 軟體 WebGL 皆通過過橋、溪岸步行與閃避阻擋、戰鬥、安全撤退、疾風招募與跟隨。獨立存檔探針驗證雙分頁去重及交易中斷保護。守衛恢復畫面與圖集封鎖備援另以瀏覽器實測。
從開始到完成候選取證及記錄耗時 739 秒，人工介入 0 秒。此範圍截至 Git 交付前。
