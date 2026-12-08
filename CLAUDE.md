# 日常帳本（ledger）— 給 Claude Code 的交接說明

iPhone 用的記帳 PWA，單一 HTML 檔，部署在 GitHub Pages：
https://young1009.github.io/ledger/

使用者是這個 App 的唯一使用者兼擁有者。**請用繁體中文回覆**，說明盡量白話，不要丟一堆術語。

## 檔案

| 檔案 | 用途 |
| --- | --- |
| `index.html` | 整個 App：`<head>` meta → `<style>`（約 19–871 行）→ 畫面骨架 → 一個大 `<script>`（約 965 行到檔尾）。沒有建置步驟，改這個檔就是改原始碼。 |
| `sw.js` | Service Worker 離線快取。快取名稱 `CACHE = "pocket-ledger-vX-Y-Z"`。 |
| `manifest.webmanifest`、`icon-*.png` | 加到主畫面用。 |
| `version.txt` | 舊的，已不使用（停在 4.2.0），可忽略或同步更新。 |

## 發版流程（每次都要做）

1. 改 `index.html`。
2. `const APP_VER="X.Y.Z"` 加版號（功能 +0.1.0，小修 +0.0.1）。
3. 在 `const CHANGELOG=[` 最前面加一筆 `{v:"X.Y.Z",d:"YYYY/MM/DD",items:["給使用者看的中文說明", …]}`。App 會在更新後顯示「新功能」卡片。
4. `sw.js` 的 `CACHE` 改成新版號（例如 `pocket-ledger-v4-9-0`），不然 iPhone 會一直吃舊快取。
5. 在本機測試（見下方）。
6. **推上 GitHub 前先問使用者**（「確認沒問題要上傳嗎？」），使用者說可以才 commit + push 到 `main`。GitHub Pages 約 1 分鐘後生效。
7. 告訴使用者：iPhone 上把 App 完全關掉再打開就會更新。

## 本機測試

- `python3 -m http.server` 後開 `http://localhost:8000/`。
- 以 iPhone 尺寸（390×844）檢查，淺色和深色模式都要看。
- 資料存在 `localStorage["pocket-ledger-v1"]` = `{tx, settings, del, setU}`；測試時可直接塞假資料再 reload。
- 主要程式碼在一個 IIFE 裡，測試時可以在 `})();` 前暫時加 `Object.assign(window,{S,render,go,...})` 把要測的函式露出來（**別 commit 這行**）。
- 看有沒有 console error；新功能改完要回頭點過首頁、明細、統計、訂閱、預算、設定六個分頁。

## 程式架構重點

- 全域狀態 `S = {tx, settings, view, month, sample, …}`；`render()` 依 `S.view` 呼叫 `renderHome / renderList / renderStats / renderSubs / renderBudget / renderSettings`。`go(view)` 切分頁。
- 改設定後呼叫 `saveSettings()`（存檔 + 重繪 + 排程雲端同步）。
- **交易 `tx`**：`{id, type, cat, acct, amount, date:"YYYY-MM-DD", ts, note, …}`
  - `type`：`"exp"` 支出、`"inc"` 收入、`"tr"` 轉帳（多 `to` 欄位，**不算支出**）。
  - `rid`：由固定收支（`settings.recurring`）產生的。
  - `src`：`"shortcut" | "applepay" | "linepay"`，來自捷徑收件匣，列表會顯示來源標籤。
- **薪水週期**：`settings.payday`（1 = 照月份）。所有「本月」邏輯都走 `curPer() / perRange() / monthTx(m) / perDays()` 等，**不要自己用日曆月份算**。文字用 `pw()`（「本期/本月」）。
- **存錢**：`settings.saveAccts` 是標成「存錢」的帳戶。`savedIn(list)` 算轉進存錢帳戶的淨額；首頁大數字 = 收入 − 支出 − 存錢。
- **預算／預估**：`forecast(budget)` 算「今天還能花」與月底（發薪前）預估；固定支出未扣款的部分會先預留。
- **設定頁**是 iOS 27 風格的分組清單 + 推入子頁。

## 雲端同步（Firebase，專案 `ledger-d4d80`，免費 Spark 方案）

- `FB_CFG` 是公開的 Web 設定，放在前端是正常的。
- 版面（`SCHEMA=2`）：`users/{uid}` = `{schema, s:{settings,del,setU}}`，`users/{uid}/years/{YYYY}` = `{d:[tx…]}`。改資料結構要升 `SCHEMA` 並保留舊資料相容。
- **捷徑收件匣**：iPhone 捷徑用 Firestore REST POST 到 `inbox/{scKey}/items`，欄位全是字串：`amount, note, date, src`（可選 `cat`）。`pullInbox()` 匯入成 id 為 `sc_{docId}` 的交易。
  - Apple Pay：`src:"applepay"`，`amount` / `note` 由捷徑填入，預設帳戶「信用卡」。
  - LINE Pay：`src:"linepay"`，`amount` 送 `"0"`，整段通知內文放在 `note`，由 `parseLinePay()` 抓金額（`NT$ 207`）和「商店名稱」；退款／取消／失敗會略過；帳戶用預設（第一個）帳戶。
  - **`scKey`（收件匣金鑰）是使用者的祕密，不要印出來、不要寫進檔案或 commit 訊息。**
- Firestore 安全規則在 Firebase Console，不在這個 repo。

## 踩過的坑

- `maximum-scale=1` 和小輸入框 16px 字是為了防止 iPhone 自動放大；不要改大金額輸入框的字級規則。
- 下拉選單用自製的 `.nsel` / `.nmenu`，不要用原生 `<select>` 樣式（電腦上會跳出系統選單）。
- `.row` 要保留 `touch-action: pan-y`，否則左右滑刪除／編輯會壞。
- 深色模式用 `:root` 的 CSS 變數 + `html[data-ios]` 覆寫；新 UI 一律用變數（`--ink`、`--surface`、`--muted`…），不要寫死顏色。
- Safari 網頁動畫上限約 60fps，這是瀏覽器限制。

## 進行中／待確認

- LINE Pay 通知自動記帳（4.8.0）：捷徑已設好，實際付款尚未成功測到一次（第一次付款時自動化還沒存好）。刷中信 LINE Pay 卡時，通知的商店名稱固定是「中國信託 LINE Pay卡交易」，可能要改成較短的名稱。
- 同一張卡若同時有 Apple Pay 自動化與 LINE 通知自動化，可能重複記帳。
