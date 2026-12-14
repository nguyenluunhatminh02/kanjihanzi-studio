# KanjiHanzi Studio — Deep Code Review

**Ngày review:** 14/12/2026  
**Source:** `kanjihanzi-studio-main (1).zip` — bản ZIP mới nhất được gửi trong cuộc trò chuyện  
**Review type:** Static code review + kiểm tra trực tiếp dữ liệu assets + chạy asset verifier  
**Verdict:** **Chưa nên public launch**  
**Điểm kỹ thuật tham khảo:** **6.0/10** — đánh giá định tính, không phải benchmark.

---

## 0. Executive summary

Bản mới đã cải thiện đáng kể so với các bản trước: route Sentence Practice đã đi đúng vào workspace theo `sessionId + character position`; luồng luyện câu đã gọi evaluator và chỉ đánh dấu ký tự hoàn thành khi kết quả client-side là `PASSED`; việc tìm character trong Sentence Practice đã lọc theo `scriptVariant`; và trạng thái practiceable đã xét dữ liệu stroke `VERIFIED`.

Tuy nhiên, khi review sâu bản mới nhất, vẫn còn các vấn đề ảnh hưởng trực tiếp đến tính đúng đắn của sản phẩm:

1. **Server chưa thực sự xác minh bài viết trước khi cập nhật mastery.** Request có thể tự khai số nét, điểm và kết quả. Tùy chọn server verification chạy sau khi database đã commit, có đường fail-open và frontend không gửi `userStrokes` trong payload thông thường.
2. **Trace Mode chưa phải luyện từng nét có kiểm tra từng nét.** Chỉ số nét hướng dẫn tăng theo số lần pen-up; ReferenceStrokeRenderer chưa được nối vào CanvasEngine; người học có thể vẽ lệch nhưng vẫn chuyển sang chỉ dẫn nét kế tiếp, chỉ được đánh giá khi submit cả ký tự.
3. **Animation HanziWriter không phân biệt script variant trong cache và URL asset.** Prop `scriptVariant` có truyền xuống nhưng loader chỉ dùng glyph. Script copy cũng xuất file theo glyph, nên có thể ghi đè dữ liệu giữa Kanji, Simplified và Traditional.
4. **Chinese Traditional chưa có dữ liệu Character được seed đầy đủ.** Có 10 JSON stroke asset nhưng DB seed chỉ tạo `CHINESE_SIMPLIFIED` cho các bản ghi tiếng Trung.
5. **Japanese Kana chưa có stroke assets.** Hiragana/Katakana hiện bằng 0. Câu tiếng Nhật bình thường có kana, nên sản phẩm chưa thể luyện “mọi ký tự trong câu”.
6. **Progress UI dùng mẫu số không nhất quán.** Phần trăm tính trên ký tự practiceable, nhưng nhãn hiển thị completed/total bao gồm cả ký tự unsupported.
7. **Asset verification quá nông.** Lệnh `verify-stroke-assets` chỉ kiểm tra manifest directory và JSON parse, không kiểm tra schema, glyph/ID, version, checksum, uniqueness, license hay chất lượng hình học.
8. **E2E không nằm trong required CI checks.** Workflow E2E chỉ chạy thủ công hoặc khi sửa file E2E/config; thay đổi logic ứng dụng có thể không kích hoạt E2E.

Đây không phải dự án làm lại từ đầu. Phần modular architecture, Unicode parser, session flow, seed/index và một phần stroke pipeline đã có nền tảng. Trọng tâm tiếp theo nên là **độ tin cậy của evaluator, tính đúng đắn của stroke data và hoàn chỉnh UX Trace Mode**, không phải thêm AI hoặc gamification.

### Scorecard

| Area | Đánh giá | Nhận xét |
|---|---:|---|
| Product architecture | 7.5/10 | Domain modules tương đối rõ, có Sentence Practice riêng |
| Frontend structure | 7/10 | Tách feature/hooks/components; còn lệch giữa UI và engine |
| Backend structure | 7/10 | Modular NestJS; integrity của attempt cần nâng cấp |
| Database model | 7/10 | Có variant/version/provenance; thiếu ràng buộc ở một số luồng |
| Stroke data | 6/10 | Có asset thật và metadata, nhưng duplicate/orphan + Traditional/Kana coverage yếu |
| Writing evaluation | 4.5/10 | Có evaluator, nhưng API vẫn tin client và chưa bảo đảm server-side |
| Sentence practice UX | 5.5/10 | Đúng route nhưng chưa đạt trải nghiệm “từng nét có hướng dẫn và kiểm tra” |
| Test/CI | 5.5/10 | Unit/integration pipeline có; E2E không bắt buộc và chưa chạy lại trong review |
| Production readiness | 5/10 | Cần xử lý session/rate limit, licensing, monitoring và deployment hardening |

---

## 1. Phạm vi và giới hạn của review

### 1.1 Đã kiểm tra

- Monorepo structure, package manifests và Node/npm toolchain.
- Next.js routes, Sentence Practice components/hooks/stores.
- Canvas engine, renderers, HanziWriter animation loader.
- NestJS Practice và Sentence Practice services/repositories/DTOs.
- Prisma schema, seed logic và migration folder.
- Stroke assets, MANIFEST, NOTICE/LICENSE, source indexes và seed README.
- GitHub Actions workflows.
- Các implementation report/README được đóng gói cùng source.

### 1.2 Đã chạy được

Command:

```bash
node scripts/verify-stroke-assets.mjs
```

Kết quả:

```text
JAPANESE_KANJI: 254
CHINESE_SIMPLIFIED: 259
CHINESE_TRADITIONAL: 10
HIRAGANA: 0
KATAKANA: 0
TOTAL: 523
verify-stroke-assets: OK
```

Ý nghĩa chính xác của kết quả này chỉ là: các thư mục khai báo tồn tại và các file `.json` có thể parse được. Nó **không chứng minh** 523 asset đều có schema đúng, map đúng glyph/variant, có license hợp lệ hoặc hình học stroke đúng.

### 1.3 Chưa thể xác minh bằng runtime

- Container review có Node `v22.16.0`, npm `10.9.2`; project khai báo Node `>=24` và CI dùng Node 24.
- Không có `node_modules` trong ZIP đã giải nén.
- Vì vậy trong lần review này mình **không xác nhận lại** TypeScript typecheck, ESLint, Jest, Playwright E2E hoặc production build.
- Các số liệu test trong `IMPLEMENTATION_REPORT.md` là báo cáo lịch sử trong repo, không được xem là kết quả vừa chạy lại.

---

# 2. Findings — lỗi nghiêm trọng và ảnh hưởng trực tiếp tới core product

## F-01 — API tin kết quả đánh giá do client khai báo và cập nhật mastery trước xác minh

**Severity:** P1 — Integrity blocker  
**Confidence:** Đã xác nhận từ code  
**Files:**

- `apps/api/src/modules/practice/practice.service.ts` — lines 47–129, 137–207, 218–259
- `apps/api/src/modules/practice/practice.validator.ts` — lines 17–25, 85–88, 107–151
- `apps/api/src/modules/practice/practice.repository.ts` — lines 65–90, 134–201
- `apps/api/src/modules/practice/dto/create-attempt.dto.ts` — lines 148–203
- `apps/web/src/features/writing/usePracticeSession.ts` — lines 103–121

### Evidence

`PracticeService.createAttempt()` thực hiện:

1. Validate payload structure.
2. Kiểm tra character/dataset.
3. Tính mastery từ `dto.result`, `dto.overallScore`, `dto.strokeResults`.
4. Ghi attempt và cập nhật `UserCharacterProgress` trong transaction.
5. Sau khi transaction đã commit mới gọi `verifyEvaluation()` nếu `SERVER_EVAL_VERIFY=true` và `dto.userStrokes` có dữ liệu.

`userStrokes` là optional trong DTO. Payload builder phía frontend hiện chỉ gửi score summaries và stroke result metadata, không gửi raw trajectory `userStrokes`. Do đó bật `SERVER_EVAL_VERIFY` vẫn không làm cho request thông thường được kiểm tra geometry.

`verifyEvaluation()` có các nhánh fail-open:

- Không tìm thấy stroke set: log warning rồi `return`.
- Không load được reference geometry: log warning rồi `return`.
- Evaluator throw: log error rồi `return`.

Nếu server phát hiện client khai `PASSED` nhưng server đánh giá fail, nó throw `EVALUATION_MISMATCH` **sau khi attempt và mastery đã được ghi**. Người dùng thấy HTTP error nhưng dữ liệu tiến độ có thể đã thay đổi.

Ngoài ra, `PracticeValidator` ghi rõ nó kiểm tra cấu trúc và tính nhất quán của payload, không đánh giá lại geometry.

### Impact

Một client đã sửa JavaScript hoặc gọi API trực tiếp có thể tự gửi điểm cao và `PASSED`, làm tăng `successfulCount`/mastery mà không cần thực hiện đúng thao tác viết. Đây là vấn đề integrity của tiến độ, không phải bằng chứng về việc chiếm quyền tài khoản. Nó trở nên nghiêm trọng hơn khi hệ thống có leaderboard, chứng nhận, streak reward hoặc phân quyền dựa trên mastery.

### Recommended fix

- Xác định một nguồn sự thật duy nhất cho `result` và score. Với progress quan trọng, server phải là nguồn authoritative.
- Chuyển server evaluation **trước transaction ghi attempt/progress**.
- Nếu bật server verification mà thiếu `userStrokes`, trả lỗi validation; không bỏ qua.
- Nếu không có verified stroke set/reference geometry, không được tự động chấp nhận `PASSED` authoritative. Hoặc trả trạng thái `CLIENT_REPORTED` riêng và không tăng mastery chính thức.
- Lấy `strokeCount`, variant và dataset version từ record được server chọn, không lấy số nét client tự khai.
- Dùng chính asset/version canonical đã hiển thị cho client, xác thực checksum và `qualityStatus=VERIFIED`.
- Ghi thêm `evaluationSource` (ví dụ `SERVER`, `CLIENT_LOCAL`, `MANUAL_REVIEW`) và algorithm version vào attempt.
- Không trả lỗi sau commit. Một evaluation rejection phải xảy ra trước persist; nếu vì kiến trúc bắt buộc kiểm tra sau thì cần transaction bao trọn cả kiểm tra và ghi.

### Acceptance tests

- Payload `PASSED` nhưng trajectory sai không được tạo attempt passed hoặc tăng mastery.
- `SERVER_EVAL_VERIFY=true` + không có `userStrokes` phải fail closed.
- Không có reference geometry phải không thể tạo `SERVER_VERIFIED` attempt.
- Lỗi evaluation không được để lại attempt/progress một phần.
- Client-only attempt phải được lưu rõ là non-authoritative và không được dùng để cấp mastery/reward nếu đó là quyết định sản phẩm.

---

## F-02 — `totalStrokes` do client gửi, không đối chiếu với stroke set canonical

**Severity:** P1 — Integrity blocker  
**Confidence:** Đã xác nhận từ code  
**Files:**

- `apps/api/src/modules/practice/practice.validator.ts` — lines 107–151
- `apps/api/src/modules/practice/practice.repository.ts` — lines 65–90
- `apps/api/src/modules/practice/dto/create-attempt.dto.ts` — lines 148–152
- `apps/api/src/modules/practice/practice.service.ts` — lines 66–118

### Evidence

Validator kiểm tra số phần tử `strokeResults`, `passedStrokes`, `mistakeCount` có khớp với `dto.totalStrokes` hay không. Nhưng `dto.totalStrokes` cũng do client gửi.

Repository `isDatasetVersionKnown()` chỉ kiểm tra có một `CharacterStrokeSet` cho cặp character/version; không trả về `strokeCount` chuẩn để đối chiếu.

Vì vậy payload có thể khai `totalStrokes=1`, gửi một stroke result `PASSED`, `passedStrokes=1`, score trên threshold và `result=PASSED` cho một character thực tế có nhiều nét. Structural validator sẽ kiểm tra nhất quán với con số client gửi, không kiểm tra với số nét thật.

### Recommended fix

- Repository phải load đúng `CharacterStrokeSet` với `(characterId, scriptVariant, datasetVersion, qualityStatus=VERIFIED)`.
- So sánh `dto.totalStrokes === strokeSet.strokeCount`.
- Yêu cầu đủ stroke indexes `0..strokeCount-1` nếu result là PASSED.
- Không tìm `findFirst()` thiếu `orderBy` khi có thể tồn tại nhiều stroke set cho cùng character/version.
- Dataset version phải xác định được writing standard/variant, không chỉ “có row bất kỳ”.

### Acceptance tests

Một chữ có 12 nét không thể được lưu `PASSED` với `totalStrokes=1`, kể cả khi toàn bộ payload tự nhất quán.

---

## F-03 — Trace Mode chưa thực hiện đúng yêu cầu “luyện từng nét, kiểm tra rồi mới sang nét tiếp theo”

**Severity:** P1 — Core product blocker  
**Confidence:** Đã xác nhận từ code  
**Files:**

- `apps/web/src/features/sentence-practice/components/PracticeWorkspace.tsx` — line 206 và workspace control flow
- `apps/web/src/features/sentence-practice/components/StrokeInstruction.tsx` — lines 20–95
- `apps/web/src/canvas/engine/CanvasEngine.ts` — lines 14–18, 53–58
- `apps/web/src/canvas/renderers/index.ts` — lines 14–16
- `apps/web/src/canvas/renderers/ReferenceStrokeRenderer.ts`
- `apps/web/src/canvas/WritingCanvas.tsx`

### Evidence

`currentStrokeIndex` hiện được tính từ `strokes.length`. Đây là số lần người dùng kết thúc nét/pen-up, không phải số nét đã được đánh giá đúng.

`StrokeInstruction` có hướng dẫn vị trí start/end và một mũi tên suy ra từ tọa độ. Nhưng CanvasEngine hiện chỉ compose GridRenderer, CharacterRenderer, UserStrokeRenderer và FeedbackRenderer. `ReferenceStrokeRenderer` chưa được đưa vào engine; file renderer index còn TODO về việc tích hợp.

Trong Trace Mode, người dùng có thể vẽ một đường sai vị trí/hướng, nhấc bút, và chỉ dẫn chuyển sang “stroke tiếp theo” vì số lượng user strokes tăng. Việc evaluate chủ yếu xảy ra khi submit toàn bộ character, không có vòng lặp per-stroke pass/retry.

### Impact

Trải nghiệm hiện tại gần với “trace cả chữ, sau đó chấm cả chữ” hơn là “hướng dẫn từng nét và chỉ cho sang nét sau khi viết đúng”. Đây là khác biệt cốt lõi so với yêu cầu sản phẩm.

### Recommended fix

Tạo explicit state machine cho guided trace:

```text
READY
  -> EXPECT_STROKE(i)
  -> CAPTURE_STROKE(i)
  -> EVALUATE_STROKE(i)
       -> PASS -> EXPECT_STROKE(i + 1)
       -> FAIL -> RETRY / SHOW_HINT
  -> ALL_STROKES_PASSED
  -> CHARACTER_COMPLETE
```

- `expectedStrokeIndex` phải là state riêng, không suy ra từ `strokes.length`.
- Render reference path của đúng nét hiện tại, start anchor, end anchor, direction arrow và stroke number.
- Khi pen-up, evaluate riêng nét đó.
- Chỉ tăng `expectedStrokeIndex` khi pass hoặc người học chủ động skip.
- Có retry/undo/clear-current-stroke.
- Tách Trace Mode khỏi Freehand Mode. Freehand mới đánh giá toàn bộ chuỗi nét sau khi submit.
- Dùng cùng một stroke asset version cho animation, trace guidance và evaluator.

### Acceptance tests

- Nét sai không tự động làm tăng expected stroke index.
- Chưa pass nét hiện tại thì không thể được tính là hoàn thành nét tiếp theo.
- Hint/replay hiển thị chính xác nét đang chờ.
- Freehand vẫn có thể vẽ toàn bộ chữ trước khi submit.

---

## F-04 — HanziWriter animation không phân biệt script variant; có nguy cơ dùng sai chuẩn chữ

**Severity:** P1 — Content correctness  
**Confidence:** Đã xác nhận từ code  
**Files:**

- `apps/web/src/canvas/HanziWriterAnimation.tsx` — lines 40–58, 90–137
- `scripts/copy-hanzi-data.mjs` — lines 24–59
- `apps/web/src/features/sentence-practice/components/PracticeWorkspace.tsx` — lines 402–410

### Evidence

Component nhận prop `scriptVariant`, và effect phụ thuộc prop này. Nhưng `loadCharData()` chỉ nhận glyph và fetch:

```text
/hanzi-data/{glyph}.json
```

Cache cũng chỉ key theo glyph:

```typescript
Map<string, Promise<CharacterJson>>
```

Script copy query DB theo language + glyph, không lấy `scriptVariant`, rồi ghi mọi asset vào cùng destination `/hanzi-data/${glyph}.json`. Vì vậy Japanese/Chinese hoặc Simplified/Traditional có glyph chung có thể ghi đè lẫn nhau hoặc phụ thuộc thứ tự kết quả.

Mặt khác, evaluator lấy stroke data từ `CharacterStrokeSet`, trong khi animation tải một bộ asset khác. Không có parity check bảo đảm stroke order/outline trong animation giống geometry mà evaluator chấm.

### Impact

Người học có thể xem animation theo chuẩn của script khác với chuẩn được dùng trong bài tập. Với những glyph có hình dạng/thứ tự nét khác giữa các writing standards, điều này gây dạy sai chứ không chỉ làm sai cache.

### Recommended fix

- Asset URL phải chứa `scriptVariant`, `datasetVersion` và tốt nhất cả asset checksum:
  `/hanzi-data/{scriptVariant}/{datasetVersion}/{glyph}.json`.
- Cache key: `{scriptVariant}:{datasetVersion}:{glyph}`.
- `copy-hanzi-data.mjs` phải query và export riêng từng variant.
- Nếu dùng HanziWriter dataset riêng, tạo parity validation: glyph, strokeCount, stroke order, script standard và data source phải đối chiếu với canonical stroke set.
- Cách tốt nhất là render animation từ chính canonical stroke asset thay vì duy trì hai nguồn hình học độc lập.
- Khi fetch lỗi, xóa promise rejected khỏi cache để lần thử sau có thể retry.
- Trả loading/failed state cho UI; không chỉ console.warn.

### Acceptance tests

- Cùng glyph nhưng khác variant phải tải 2 asset và 2 cache entries khác nhau.
- Không có file nào bị ghi đè do cùng tên glyph.
- Animation asset và evaluator asset phải khai cùng dataset version hoặc pass parity test.
- Một network error tạm thời không làm cache lỗi vĩnh viễn trong phiên.

---

## F-05 — Chinese Traditional có assets nhưng không có đủ Character records được seed

**Severity:** P1 — Feature coverage  
**Confidence:** Đã xác nhận từ source seed  
**Files:**

- `packages/db/prisma/seed.ts` — lines 839–881
- `packages/stroke-data/seed/zh/index.json`
- `apps/web/src/features/sentence-practice/components/LanguageSelector.tsx` — lines 30–38
- `apps/api/src/modules/sentence-practice/sentence-practice.repository.ts`

### Evidence

Language selector cung cấp Chinese Traditional.

Stroke index khai báo 131 Simplified và 10 Traditional assets. Nhưng DB seed chỉ lặp `zhSeedCharacters` và hardcode:

```typescript
scriptVariant: ScriptVariant.CHINESE_SIMPLIFIED
```

Không thấy vòng seed tạo `Character` với `CHINESE_TRADITIONAL`. Vì Sentence Practice cần resolve Character theo glyph + language + variant trước khi lấy stroke set, 10 asset Traditional không tự động làm cho 10 chữ này practiceable.

### Impact

Người dùng có thể chọn Traditional nhưng không tìm được Character record tương ứng trong DB được seed mới. Feature có vẻ đã có selector và assets, nhưng runtime data model không được seed đầy đủ.

### Recommended fix

- Tạo `zhTraditionalSeedCharacters` riêng, có reading/meaning phù hợp Traditional.
- Seed `scriptVariant=CHINESE_TRADITIONAL` và `languageCode=zh`.
- Tạo riêng `CharacterStrokeSet` đúng variant, source, license, checksum và version.
- Bổ sung integration test khởi tạo DB rỗng rồi resolve cả 10 Traditional glyph.
- Không tự map Simplified metadata sang Traditional khi chưa xác nhận reading/variant semantics.

### Acceptance tests

Với DB sạch sau `db:migrate deploy` + `db:seed`, mỗi glyph trong Traditional index phải resolve ra đúng Character và VERIFIED stroke set hoặc được trả trạng thái unsupported có lý do.

---

## F-06 — Hiragana và Katakana chưa có stroke data; câu Nhật không thể luyện mọi ký tự

**Severity:** P1 — Product scope / user expectation  
**Confidence:** Đã xác nhận  
**Files:**

- `scripts/import-kana-strokes.mjs` — lines 31–35
- `apps/api/public/strokes/MANIFEST.json`
- `packages/db/prisma/seed.ts`
- `packages/stroke-data/seed/ja/README.md`

### Evidence

Asset verifier trả:

```text
HIRAGANA: 0
KATAKANA: 0
```

Manifest ghi rõ hai directory đang reserved, chưa có dataset được ship. Import script kết thúc/skips nếu chưa cấu hình licensed `KANA_SOURCE_DIR`.

Japanese seed chủ yếu tạo `JAPANESE_KANJI`; Kana token không có stroke assets để practice.

### Impact

Ví dụ câu `私は毎日日本語を勉強しています。` bao gồm Kanji và Hiragana. Người dùng chỉ luyện được subset Kanji, không phải mọi ký tự trong câu.

Đây không nhất thiết là bug nếu sản phẩm nói rõ “Kanji practice embedded in sentence”. Nhưng nếu copy/trải nghiệm quảng bá là “practice every character”, scope hiện tại không đáp ứng.

### Recommended fix

Chọn một trong hai hướng:

**Hướng A — MVP trung thực:** ghi rõ `Practice supported Kanji`; hiển thị kana unsupported/skipped count; câu hoàn thành chỉ nói “all supported characters completed”.

**Hướng B — Full sentence writing:** nhập licensed Hiragana + Katakana assets, tạo Character records/reading/standard và tests giống Kanji.

Không tự dựng stroke order bằng font outline hoặc synthetic polylines rồi gắn nhãn VERIFIED.

---

# 3. Findings — progress, UX và state correctness

## F-07 — Progress numerator/denominator không cùng population

**Severity:** P1/P2 — User-facing correctness  
**Confidence:** Đã xác nhận  
**Files:**

- `apps/api/src/modules/sentence-practice/sentence-practice.repository.ts` — lines 290–315
- `apps/web/src/features/sentence-practice/hooks/usePracticeSessionSentence.ts` — lines 392–398, 405–429
- `apps/web/src/features/sentence-practice/components/PracticeProgress.tsx` — lines 8–33
- `apps/web/src/features/sentence-practice/components/PracticeWorkspace.tsx` — lines 265–276

### Evidence

Backend trả cả `total` và `practiceable`. `percent` tính theo:

```text
completed / practiceable
```

Nhưng frontend hook chỉ chuyển `completed`, `total`, `percent`; bỏ `practiceable`.

UI hiển thị `completed / total` trong khi progress bar dùng `percent` tính trên practiceable. Ví dụ có 10 vị trí trong câu, chỉ 6 ký tự có verified data; hoàn thành 6 chữ có thể hiện `6 / 10` nhưng thanh progress là 100%.

Completion gate cũng xét tất cả **practiceable** đã completed. Tuy nhiên success message nói “You have practiced all characters in this sentence”, dù Kana/unsupported character không được luyện.

### Recommended fix

- Expose `practiceable` và `unsupported` trong hook.
- UI hiển thị `completed / practiceable`.
- Hiển thị riêng `unsupported/skipped`.
- Câu kết thúc nên ghi “Completed all supported characters” và show phần chưa hỗ trợ.
- Hoặc nếu yêu cầu full sentence, không đánh dấu session complete nếu còn unsupported token cần luyện.

## F-08 — HTML `lang` được suy đoán từ độ dài glyph

**Severity:** P2 — Accessibility / semantic correctness  
**Confidence:** Đã xác nhận  
**File:** `apps/web/src/features/sentence-practice/components/PracticeWorkspace.tsx` — lines 321–325

`lang` được đặt theo biểu thức `currentCharacter.character.length > 1 ? 'ja' : 'zh'`. Phần lớn Kanji/Hanzi BMP có length 1, nên câu tiếng Nhật sẽ gắn `lang="zh"`.

**Fix:** lấy language từ sentence session (`ja` hoặc `zh`), không suy luận từ glyph length.

## F-09 — Animation cố định 480×480 có thể overflow trên mobile

**Severity:** P2 — Responsive issue  
**Confidence:** Đã xác nhận  
**Files:**

- `apps/web/src/features/sentence-practice/components/PracticeWorkspace.tsx` — lines 402–410
- `apps/web/src/canvas/HanziWriterAnimation.tsx` — lines 168–179

PracticeWorkspace luôn truyền width/height 480 và component đặt inline width/height cố định. Trên màn hình hẹp, animation wrapper có thể vượt vùng nội dung hoặc tạo horizontal overflow.

**Fix:** đo container bằng ResizeObserver, dùng square aspect ratio và tính size từ `min(containerWidth, maxCanvasSize)`; bảo đảm cùng coordinate mapping với writing canvas.

## F-10 — Hướng dẫn stroke dùng mũi tên đơn giản và có thể hiển thị khi direction chưa verified

**Severity:** P2 — Learning quality  
**Confidence:** Đã xác nhận  
**File:** `apps/web/src/features/sentence-practice/components/StrokeInstruction.tsx` — lines 20–95

Component suy hướng từ chênh lệch dominant X/Y của start/end anchor. Hướng dẫn này không diễn tả được nét cong, gấp khúc hay thay đổi hướng. Cần tránh hiển thị arrow authoritative khi `directionVerified=false`.

**Fix:** dùng chính `centerline` để vẽ direction overlay/animation. Nếu chỉ có start/end anchor, gọi đó là “approximate direction hint”; ẩn hoặc đánh dấu unavailable khi chưa xác minh.

## F-11 — Lỗi fetch có thể bị cache vĩnh viễn trong client session

**Severity:** P2 — Resilience  
**Confidence:** Đã xác nhận  
**Files:**

- `apps/web/src/canvas/HanziWriterAnimation.tsx` — lines 40–58
- `apps/web/src/features/sentence-practice/services/character-resolver.ts` — lines 45–60

`charDataCache` lưu Promise ngay sau khi tạo. Nếu fetch reject, Promise reject vẫn ở Map; lần thử lại cùng glyph sẽ nhận lại Promise lỗi. `character-resolver` có hành vi tương tự khi cache `null` từ network error.

**Fix:** chỉ cache success; khi Promise reject thì `delete(key)`; phân biệt HTTP 404 (data thật sự missing) với timeout/network failure. Có retry và visible error state.

---

# 4. Findings — stroke data và data engineering

## F-12 — Stroke assets có nhiều bản sao/đường dẫn ID không khớp

**Severity:** P2 — Data hygiene / deployment risk  
**Confidence:** Đã phát hiện qua quét file trong ZIP  
**Files:** `apps/api/public/strokes/**`

### Asset scan

Quét đệ quy file JSON, so sánh SHA-256, glyph và parent folder ID với `payload.characterId` cho thấy:

| Directory | JSON files | Glyph khác nhau | Ghi chú |
|---|---:|---:|---|
| JAPANESE_KANJI | 254 | 127 | Có nhiều content trùng và folder ID không trùng payload ID |
| CHINESE_SIMPLIFIED | 259 | 131 | Có nhiều content trùng; version path không nhất quán |
| CHINESE_TRADITIONAL | 10 | 10 | Dataset nhỏ; version path không khớp payload |
| HIRAGANA | 0 | 0 | Chưa có dữ liệu |
| KATAKANA | 0 | 0 | Chưa có dữ liệu |

Số “files” là số file vật lý trong ZIP, không phải số character đã publish trong DB. Quét cho thấy nhiều file có cùng nội dung hash nằm dưới các parent IDs khác nhau; có nhiều parent path ID không bằng `characterId` trong JSON. Với Simplified, một số path mang `seed-2026.01` nhưng payload có `datasetVersion` từ HanziWriter.

Không có bằng chứng rằng tất cả các file trùng đều được API serve; DB `assetKey` có thể chỉ tham chiếu một bản chính. Vì vậy đây là data hygiene/orphan asset concern, không kết luận runtime chắc chắn trả sai cho mọi glyph.

### Impact

- ZIP/deployment chứa asset dư thừa.
- Dễ nhầm asset canonical và bản import cũ.
- Tool import hoặc copy có thể lấy nhầm asset.
- Manifest/verifier hiện không phát hiện drift.

### Recommended fix

- Chọn một canonical asset key scheme: `{variant}/{characterId}/{datasetVersion}/{checksum}.json`.
- Thêm cleanup report để xóa orphan chỉ sau khi đối chiếu DB `assetKey` và rollback policy.
- Kiểm tra `payload.characterId`, `glyph`, `scriptVariant`, `datasetVersion`, checksum và manifest cho từng file.
- Không xóa file trước khi có dry-run list và DB reference audit.

## F-13 — Asset verifier chỉ kiểm tra JSON parse và directory layout

**Severity:** P2 — False confidence in CI  
**Confidence:** Đã xác nhận  
**File:** `scripts/verify-stroke-assets.mjs` — lines 1–117

Script hiện:

- kiểm tra thư mục có được khai báo trong MANIFEST;
- kiểm tra declared directory tồn tại;
- parse được JSON;
- in số lượng file.

Nó không validate schema của từng asset, không kiểm tra glyph/ID/variant/version, không xác minh số nét, tọa độ, checksum, duplicate, source/license hay quality flags.

Kết quả “verify-stroke-assets: OK” vì thế không được hiểu là “data quality verified”.

**Recommended fix:** dùng validator trong `packages/stroke-data` hoặc xây `verify-published-assets` dùng chung schema; fail CI với:

- payload không đúng Zod/JSON schema;
- `characterId` khác folder/DB mapping;
- glyph/Unicode mismatch;
- scriptVariant mismatch;
- datasetVersion mismatch;
- `strokeCount !== strokes.length`;
- điểm nằm ngoài coordinate system;
- thiếu provenance/license;
- asset public nhưng chưa được approve/publish;
- checksum không khớp;
- duplicate content không có chủ đích.

## F-14 — README seed Nhật mô tả dữ liệu synthetic, trái với index/generator hiện tại

**Severity:** P2 — Documentation and maintenance  
**Confidence:** Đã xác nhận  
**Files:**

- `packages/stroke-data/seed/ja/README.md` — lines 1–72
- `packages/stroke-data/seed/ja/index.json`
- `packages/stroke-data/seed/ja/index.ts` — lines 6–16 và generator metadata
- `packages/stroke-data/scripts/add-missing-ja-stroke-assets.ts`

README nói toàn bộ dữ liệu trong `seed/ja` là synthetic, `UNVERIFIED`, và khuyên không sử dụng để đánh giá. Nhưng index/generator hiện ghi có 125 KanjiVG assets, `CC BY-SA 3.0`, `REVIEWED`, `directionVerified=true`; script add-missing cũng nói KanjiVG được ưu tiên, HanziWriter fallback và synthetic placeholder là fallback cuối.

**Impact:** developer mới có thể hiểu sai nguồn dữ liệu hoặc chạy generator cũ làm thay đổi content. Có khả năng README không được cập nhật sau khi chuyển sang KanjiVG.

**Fix:** viết lại README theo đúng catalog hiện tại; phân loại riêng KanjiVG, HanziWriter fallback và synthetic placeholders; đồng bộ count, version, license và regenerate workflow.

---

# 5. Findings — backend concurrency, auth và production

## F-15 — Cập nhật counters bằng read-modify-write có nguy cơ race condition

**Severity:** P2 — Concurrency/data integrity  
**Confidence:** Rủi ro từ code đã xác nhận  
**File:** `apps/api/src/modules/practice/practice.repository.ts` — lines 134–201

Trong transaction, repository đọc `practiceCount`/`successfulCount`, cộng 1 trong application rồi `upsert`. Hai request đồng thời với idempotency keys khác nhau có thể cùng đọc một giá trị cũ và ghi đè nhau ở isolation mặc định.

**Fix:** dùng atomic `{ increment: 1 }` cho counters; tính mastery bằng strategy chịu concurrency (transaction isolation phù hợp hoặc aggregate attempts); bắt P2002 khi hai request đồng thời dùng cùng idempotency key và trả lại attempt đã tạo thay vì 500.

## F-16 — Idempotency check trước transaction có race window

**Severity:** P2 — API reliability  
**Confidence:** Rủi ro được suy ra từ flow  
**Files:**

- `apps/api/src/modules/practice/practice.service.ts` — lines 51–60
- `apps/api/src/modules/practice/practice.repository.ts` — lines 134–160

Service query key tồn tại trước rồi mới tạo record. Hai request đồng thời có thể cùng thấy chưa tồn tại. Unique constraint ở DB là lớp bảo vệ cần thiết, nhưng duplicate-key exception cần được xử lý và replay response có kiểm soát.

**Fix:** giữ unique index; catch P2002 đúng constraint; query record hiện có và trả replay response. Kiểm tra cùng key nhưng payload khác nhau thì trả conflict thay vì replay âm thầm.

## F-17 — Không kiểm tra trạng thái PUBLISHED của Character khi lưu attempt

**Severity:** P2 — Authorization/content boundary  
**Confidence:** Đã xác nhận  
**File:** `apps/api/src/modules/practice/practice.repository.ts` — lines 37–59

`validateReferences()` chỉ kiểm tra Character tồn tại (`select id`), không kiểm tra status PUBLISHED. Nếu một client biết UUID của draft/archived character, endpoint practice có thể chấp nhận attempt cho record chưa được publish (tùy các guard khác).

**Fix:** validate character status, matching language/variant/dataset visibility. Với session đã tạo trước khi character bị unpublish, xác định policy rõ (continue snapshot hoặc block).

## F-18 — Session store và Analytics rate limit dùng in-memory Map

**Severity:** P2 — Multi-instance production limitation  
**Confidence:** Đã xác nhận  
**Files:**

- `apps/api/src/modules/auth/session.service.ts` — lines 26–38, 131–142
- `apps/api/src/modules/analytics/rate-limit.guard.ts` — lines 19–25, 39–80

Session/rate-limit state trong process memory không chia sẻ giữa các replicas. Restart API có thể làm mất session state; load balancer gửi các request đến instance khác có thể không thấy state của instance đầu.

Analytics rate limit có Map riêng nên không dùng chung state store.

**Fix:** dùng Redis hoặc database-backed session/limiter store trước khi chạy multi-replica. Nếu MVP chỉ chạy một replica, phải ghi rõ deployment constraint và health/TTL behavior. Không coi in-memory limiter là lớp chống abuse production.

## F-19 — CORS origin parsing không trim; trust proxy phụ thuộc topology

**Severity:** P2 — Deployment configuration risk  
**Confidence:** Đã xác nhận  
**File:** `apps/api/src/main.ts` — lines 21–32

`CORS_ORIGINS` được split bằng dấu phẩy nhưng không trim. Giá trị `https://a.example, https://b.example` có thể để khoảng trắng trước origin thứ hai khiến match sai. `trust proxy = 1` giả định đúng một proxy tin cậy; cấu hình sai có thể ảnh hưởng IP/protocol detection và rate limiting.

**Fix:** `split(',').map(x => x.trim()).filter(Boolean)`; cấu hình trust proxy theo môi trường/deployment topology, không hardcode mặc định thiếu tài liệu.

## F-20 — E2E workflow không tự chạy cho mọi thay đổi application code

**Severity:** P2 — Regression prevention  
**Confidence:** Đã xác nhận  
**Files:**

- `.github/workflows/ci.yml` — lines 49–91
- `.github/workflows/e2e.yml` — lines 1–15

CI bắt buộc hiện gồm asset verifier, Prisma generate, typecheck, lint, format, migration deploy, seed và unit/integration tests. E2E nằm workflow optional: `workflow_dispatch` hoặc pull request chỉ khi các file `apps/web/e2e/**`, `playwright.config.ts` hay workflow đó thay đổi.

Vì vậy thay đổi `PracticeWorkspace`, sentence hooks hoặc API controller không tự động kích hoạt Playwright E2E.

**Fix:** chạy ít nhất smoke E2E Sentence Practice trong required CI hoặc kích hoạt E2E theo changesets của `apps/web/src/**`, `apps/api/src/**`, `packages/**` và migrations. Có thể tách full browser suite nightly, nhưng smoke flow phải required trước merge.

## F-21 — `userStrokes` DTO cần giới hạn payload tổng và tọa độ

**Severity:** P2 — API input hardening  
**Confidence:** Đã xác nhận từ DTO validation  
**Files:**

- `apps/api/src/modules/practice/dto/create-attempt.dto.ts` — point/stroke validators và lines 192–203
- `apps/api/src/main.ts` — global validation pipe

DTO có giới hạn số sample/stroke ở cấp phần tử, nhưng cần kiểm tra thêm tổng lượng điểm của cả request, x/y nằm trong normalized coordinate range, pressure hợp lệ và duration/timestamps không âm, không vượt ngưỡng. Nếu server evaluator được bật, dữ liệu raw trajectories làm tăng kích thước body và chi phí xử lý.

**Fix:** giới hạn tổng strokes × points, max request bytes, `x/y` trong `[0,1]` nếu coordinate contract là normalized; bound pressure/time; rate limit theo user/session; đặt timeout evaluator và complexity cap.

---

# 6. License và nguồn dữ liệu — cần xử lý trước public distribution

## 6.1 Nguồn đã khai báo trong API stroke manifest

`apps/api/public/strokes/MANIFEST.json` liệt kê:

- KanjiVG — CC BY-SA 3.0 — Japanese Kanji.
- hanzi-writer-data 2.0.1 — Arphic Public License — Simplified + Traditional Chinese.

`packages/stroke-data/NOTICE` có nội dung attribution tương ứng cho những asset nằm trong phạm vi đó.

## 6.2 Nguồn animation web phải kiểm tra riêng

`apps/web/package.json` khai báo dependency `@k1low/hanzi-writer-data-jp`. Đây là nguồn animation data khác với canonical KanjiVG dataset. Repo có đề cập license files trong package, nhưng ZIP không bao gồm dependency đã cài trong `node_modules`; review này chưa xác minh trực tiếp nội dung license của package đó hoặc điều kiện redistribution.

**Không kết luận package này vi phạm license.** Kết luận đúng là cần xác minh điều khoản và bảo đảm license/NOTICE đi cùng asset đã copy vào `apps/web/public/hanzi-data` trước khi public.

## 6.3 Quy trình cần có

Mỗi asset được public cần lưu:

- source name;
- source version/commit;
- source URL;
- license name + URL;
- attribution text;
- script variant;
- dataset version;
- SHA-256;
- import/transform version;
- quality review state;
- reviewer hoặc validation process.

CI cần fail nếu asset public không có provenance/license đầy đủ. Không chỉ dựa vào một file NOTICE tổng quát nếu asset có nhiều nguồn và điều kiện khác nhau.

---

# 7. Những vấn đề cũ đã được sửa trong bản ZIP mới

Các điểm dưới đây **không nên tiếp tục báo cáo như lỗi hiện tại**:

| Vấn đề lần review trước | Trạng thái bản mới |
|---|---|
| SentenceAnalysis điều hướng sang route character thường | Đã chuyển sang `/practice/sentence/{sessionId}/character/{position}` |
| Sentence writing hook không gọi evaluator trước khi mark complete | Đã gọi evaluator và chỉ mark complete nếu result `PASSED` (phía client) |
| Authenticated completeCharacter không yêu cầu attempt phù hợp | Đã kiểm tra attempt owner, character và PASSED result |
| Resolve character không filter scriptVariant | Đã truyền và filter `scriptVariant` |
| Practiceable status không xét VERIFIED stroke data | Đã xét stroke availability/quality khi resolve |
| Previous/Next dùng số học `position ± 1` | Đã dùng danh sách practiceable theo thứ tự vị trí |
| E2E còn assert route cũ | **Đã sửa:** spec hiện kiểm tra path-based sentence character route |
| Guest secret lưu thẳng | Bản mới dùng hash secret và TTL cho guest session |
| Prisma migration folder chưa có | Bản mới có `0001_init/migration.sql`; cần tiếp tục chuẩn hóa migration practice, không báo cáo là không có migration |
| Swagger mở cả production | Bản mới đã gate Swagger theo environment |

Các sửa chữa trên là tiến bộ thực sự. Tuy vậy, F-01/F-02/F-03/F-04 vẫn cần xử lý vì chúng nằm ở tầng integrity và trải nghiệm lõi.

---

# 8. Những điểm tốt nên giữ lại

1. **Modular monolith:** phù hợp với quy mô hiện tại; chưa cần microservices.
2. **Domain separation:** `sentence-practice`, `practice`, `characters`, `stroke-data` có ranh giới tương đối rõ.
3. **Unicode-aware parser:** cách tiếp cận NFC + grapheme segmentation tốt hơn việc split string theo code unit.
4. **Script variant trong domain model:** có thiết kế tách Nhật, Simplified và Traditional; cần bảo đảm tất cả tầng data/asset dùng nhất quán.
5. **Dataset provenance:** manifest, license, NOTICE và source directories là nền tảng đúng hướng.
6. **Stroke evaluation modularity:** có evaluator/validator độc lập; cần thay nguồn input trust, không phải bỏ evaluator.
7. **Guest practice:** cho phép bắt đầu học mà không phải đăng ký là quyết định product tốt.
8. **E2E scenarios:** đã có Playwright flows cho sentence practice; nên chuyển một smoke flow thành required CI.

---

# 9. Kế hoạch khắc phục đề xuất — chia theo PR

Không nên sửa tất cả trong một PR. Chia theo vùng nghiệp vụ để review và rollback được.

## PR-1 — Evaluation integrity (ưu tiên cao nhất)

**Phạm vi:** F-01, F-02, một phần F-15/F-16/F-21.

- Load canonical verified stroke set từ server.
- So sánh strokeCount/version/variant.
- Nếu server verification là authoritative thì require raw trajectories.
- Evaluate trước transaction persistence.
- Fail closed khi thiếu geometry.
- Lưu `evaluationSource` + algorithm/data version.
- Bảo đảm idempotency dưới concurrent requests.
- Dùng atomic increments cho counters.

**Done khi:** không thể tự gửi `PASSED`/strokeCount giả để tăng mastery.

## PR-2 — Guided Trace UX + asset parity

**Phạm vi:** F-03, F-04, F-09, F-10, F-11.

- Implement `expectedStrokeIndex` state machine.
- Wire `ReferenceStrokeRenderer` vào CanvasEngine.
- Evaluate từng stroke ở Trace Mode.
- Chỉ advance sau pass hoặc user skip.
- Asset key/cache theo variant + version + glyph.
- Animation dùng canonical asset hoặc parity-validated copy.
- Responsive animation sizing.
- Retry khi fetch lỗi; error state rõ ràng.

**Done khi:** người dùng thật sự viết một nét, nhận feedback cho nét đó, rồi mới sang nét kế.

## PR-3 — Language coverage + content model

**Phạm vi:** F-05, F-06, F-12, F-14, license.

- Seed Traditional Character records.
- Xác định MVP là Kanji-only hay full Japanese characters.
- Nếu full Japanese: import licensed Hiragana/Katakana.
- Sửa README/index/manifest cho đồng nhất.
- Deduplicate asset files có dry-run + DB reference audit.
- Bổ sung asset validator đầy đủ.
- Xác nhận redistribution của animation data dependency và cập nhật NOTICE.

**Done khi:** mọi variant được hiển thị trong selector đều resolve đúng Character và verified stroke data hoặc được đánh dấu unsupported trung thực.

## PR-4 — Progress, accessibility, resilience

**Phạm vi:** F-07 đến F-11, F-18/F-19.

- Hiển thị `completed / practiceable` + `unsupported`.
- Success message nói rõ supported characters.
- Dùng `session.language` cho HTML lang.
- Keyboard/assistive alternative cho Canvas nơi khả thi.
- Session store/limiter dùng Redis nếu chạy multi-replica; nếu single-instance thì mô tả ràng buộc.
- Trim CORS origins và cấu hình trust proxy theo môi trường.

## PR-5 — CI and production gate

**Phạm vi:** F-13, F-20 và release readiness.

- Stroke asset schema/provenance verifier.
- Required E2E smoke suite cho Japanese + Simplified Chinese + unsupported character.
- Build và migrations từ DB sạch.
- Production security headers/CSP tại app hoặc ingress.
- Error tracking/structured logs/alerting.
- Staging deployment và rollback checklist.

---

# 10. Test plan bắt buộc sau remediation

## 10.1 Backend integrity tests

- Không cho `totalStrokes` khác canonical stroke set count.
- Không cho PASS nếu stroke indexes thiếu/duplicate.
- Không cho PASS nếu trajectory server-side fail.
- `SERVER_EVAL_VERIFY=true` mà thiếu raw strokes phải reject.
- Missing/unverified geometry không được silently pass.
- Evaluation mismatch không để lại attempt/progress.
- Client result source được lưu đúng.
- Idempotency cùng key cùng payload trả cùng attempt.
- Idempotency cùng key khác payload trả conflict.
- Concurrent increments không mất counter.

## 10.2 Sentence parser and resolver tests

- Japanese mixed Kanji/Hiragana/Katakana.
- Chinese Simplified.
- Chinese Traditional.
- Mixed punctuation, whitespace, emoji, supplementary codepoints.
- Repeated glyph ở nhiều positions.
- Same glyph across variants.
- Unsupported glyph vẫn giữ vị trí trong câu.
- Session progress numerator/denominator đúng.

## 10.3 Canvas tests

- Pointer down/move/up/cancel.
- Resize + DPR không làm lệch tọa độ.
- Undo/clear current stroke/clear all.
- Trace mode chỉ hiện expected stroke.
- Fail không advance.
- Pass mới advance.
- Freehand không bị giới hạn một nét.
- Animation data và evaluator data cùng variant/version.

## 10.4 E2E minimum release gate

1. Paste Chinese Simplified sentence → analyze → select glyph → watch → trace stroke by stroke → freehand → pass → next glyph.
2. Paste Japanese mixed Kanji/Kana sentence → show supported/unsupported count accurately.
3. Select Traditional → verify supported seeded character works; unsupported one is explicit.
4. Refresh page during session → restore state.
5. Complete all supported glyphs → message accurately describes unsupported remainder.
6. Attempt to forge API result → mastery does not increase.

---

# 11. Release decision checklist

| Gate | Status from this review | Required before public launch |
|---|---|---|
| Sentence route continuity | Improved | Keep E2E coverage |
| Client/server evaluation trust | Not ready | Yes |
| Canonical stroke count check | Not ready | Yes |
| Per-stroke Trace Mode | Not ready | Yes — core product promise |
| Animation/evaluator data parity | Not ready | Yes |
| Chinese Simplified | Partial catalog | State catalog coverage clearly |
| Chinese Traditional | Seed incomplete | Yes if selector remains available |
| Japanese Hiragana/Katakana | No stroke data | Either add or clearly scope out |
| Progress UI consistency | Not ready | Yes |
| Asset provenance/validation | Partial | Yes |
| Required E2E CI | Not ready | Yes |
| Multi-replica session/rate limiter | In-memory | Before horizontal scaling |
| Observability/staging/rollback | Not fully verified | Before public launch |

### Final verdict

**Không cần viết lại dự án. Nhưng chưa nên public launch ở trạng thái hiện tại.**

Ưu tiên theo thứ tự:

1. Server-side evaluation + canonical stroke count.
2. Trace Mode đúng từng nét.
3. Animation và evaluator dùng cùng script-specific data.
4. Seed đầy đủ các script variants được quảng bá.
5. Progress/unsupported UX trung thực.
6. Asset/license verification và E2E release gate.

Nếu chỉ có thời gian cho một vòng cải thiện, hãy hoàn thành PR-1 và PR-2 trước. Đây là hai phần quyết định người dùng có thực sự nhận được trải nghiệm “dán câu → học và viết từng nét” đáng tin cậy hay không.
