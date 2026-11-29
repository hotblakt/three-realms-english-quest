# 霧竹林 3D｜瀏覽器實拍及量測

| 比較 | 原始畫面 |
|---|---|
| 同一出生點、同一低畫質 | [正交](desktop-ortho.png) · [透視](desktop-perspective.png) · [低角度](desktop-cinematic.png) |
| 手機橫向畫質 | [低](iphone-ortho.png) · [高](iphone-high.png) |
| 平板橫向 | [正交低畫質](ipad-ortho.png) |
| 手機連續操作中的擷取 | [移動](iphone-walk.png) · [揮劍](iphone-sword.png) · [閃避](iphone-dash.png) |
| 連續觸控 | [出生、搖桿接近、揮劍命中、閃避，約 5.9 秒](iphone-journey.webm) |
| Phaser 非配對參照 | [Cinematic 2D 預設](cinematic-2d-reference.png) |

PNG 直接取自瀏覽器畫面或 WebGL canvas。揮劍、閃避兩張為畫布幀，DOM 控制區沒有錄入。WebM 由 canvas.captureStream 連續錄製，包含從出生點開始的同一趟操作，沒有跳接。風靈生命由 3 減到 2。所有手機與平板測試均使用 Chromium 模擬視窗、DPR 和觸控，未測 iOS Safari。三個桌面視角在同位置所投影的頭頂至腳底直線約占畫面高 20.6%、21.2%、21.9%，受姿態與遮擋影響的真實輪廓另計。

## 效能

Chromium、軟體 WebGL2（ANGLE SwiftShader）、本機 Vite production preview，零網路限速。每個尺寸及畫質一組新 context 與同 context 立即重新載入。冷、暖各一次，幀間隔剔除最初 12 個回呼後以 25 個 requestAnimationFrame 間隔取 p50、p95。暖只表示同瀏覽器工作階段，未證明各層快取命中。首次渲染與材質準備為瀏覽器內計時，同時提供自導航起算的完整數字。[原始量測 JSON](metrics.json)

| 模擬裝置與畫質 | 冷／暖導航至可操作 | 冷幀間隔 p50／p95 | 暖幀間隔 p50／p95 | 畫布 backing | Draw calls／三角形 |
|---|---:|---:|---:|---|---:|
| 桌面低 | 979／963 ms | 117／217 ms | 117／233 ms | 1152 × 648 | 127／49,538 |
| 桌面高 | 1,511／1,127 ms | 200／367 ms | 183／350 ms | 1152 × 648 | 251／62,810 |
| iPhone 低 | 693／1,440 ms | 83／133 ms | 100／167 ms | 852 × 393 | 134／50,290 |
| iPhone 高 | 862／1,221 ms | 167／200 ms | 183／317 ms | 1192 × 550 | 258／63,562 |
| iPad 低 | 794／920 ms | 117／233 ms | 150／250 ms | 1194 × 834 | 119／48,930 |
| iPad 高 | 994／1,644 ms | 300／367 ms | 267／500 ms | 1671 × 1167 | 243／62,202 |

Draw calls 與三角形來自 Three.js 計數，高畫質含陰影繪製。compileAsync 實測 29–81 ms，首次 render 仍可能發生其它著色器或 GPU 配置成本。新增 JS 551.54 kB（gzip 141.67 kB），CSS 約 2.70 kB，均只由試驗入口載入。未測 Pages 實際傳輸編碼或網路速度。程序接地紋理基礎層 16 KiB。高畫質含方向光 768² 顏色與深度各估每像素 4 bytes，合計約 4.52 MiB。未含 mipmap、抗鋸齒、合成、幾何緩衝或驅動程式成本。例如 iPhone 低和高的單張 RGBA 畫布約 1.28 和 2.50 MiB。

暫定 p95 33.3 ms 未達。低畫質關閉動態陰影後，模擬 iPhone 繪製呼叫從 258 降到 134。軟體渲染與一般手機 GPU 路徑不同，兩者的 FPS 不能互相推算。這一組取樣也無法證明暖啟動較快。真機最低 30 FPS 的驗收仍待完成。

## 重現

在專案根目錄用 Node 24 執行 `npm ci`、`npm run build`，然後以 `npm run preview -- --port 4221` 啟動。在另個終端將 `PLAYWRIGHT_MODULE` 指向已安裝 Playwright 的模組入口、`CHROMIUM_BIN` 指向 Chromium，再執行 `node tests/forest-v3/technical-3d-browser.mjs`。輸出預設位於 `/tmp/forest-3d-evidence`。可用 `EVIDENCE_DIR` 或 `TEST_BASE_URL` 覆寫。試驗的 `?measure=1` 僅提供本地頁面探針。
