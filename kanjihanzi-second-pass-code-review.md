# KanjiHanzi Studio — Second-pass Code Review

**Review date:** 2026-12-14  
**Input:** `kanjihanzi-studio-main.zip` (uploaded in this conversation)  
**Review type:** Static source review + repository structure inspection  
**Status:** Improved since the previous review, but **not ready for public production launch**.

---

## 1. Executive summary

The latest ZIP fixes several major problems raised in the previous review:

- Sentence character selection now routes to `/practice/sentence/:sessionId/character/:position`.
- The sentence-writing hook now calls the shared evaluator, saves the attempt, and only completes the character when the evaluation result is `PASSED`.
- Authenticated completion now requires an owned writing-attempt record that matches the character and has a `PASSED` result.
- Character resolution now includes `scriptVariant`.
- Analysis marks a character practiceable only when a published character and `VERIFIED` stroke data both exist.
- Previous/next positions are derived from the filtered practiceable-character list instead of assuming positions are contiguous.

These are meaningful improvements. The most important remaining issues are now in test alignment, evaluation trust boundaries, data coverage/licensing, database deployment discipline, and a few UI/session details.

### Overall assessment

| Area | Assessment |
|---|---|
| Sentence-to-practice routing | Improved; frontend route is now correct |
| Evaluation flow | Improved; evaluator is called before completion |
| Authenticated completion gate | Improved; requires a matching PASSED attempt |
| Language/script resolution | Improved; repository filters by script variant |
| Character availability | Improved; requires VERIFIED stroke data |
| E2E tests | Still mismatched with the new route |
| Evaluation integrity | Client-supplied results can still be forged |
| Japanese coverage | Kanji only; kana are not currently practiceable |
| Chinese Traditional coverage | Very small and licensing metadata is incomplete |
| Database migrations | Still absent |
| Production hardening | Still incomplete |

**Release recommendation:** Keep development/staging status. Fix the P1 items below before inviting public users.

---

## 2. Previously reported findings — status

| Previous finding | Current status | Evidence |
|---|---|---|
| SentenceAnalysis navigated to the single-character practice route | **Fixed** | `SentenceAnalysis.tsx` now routes to `/practice/sentence/${sessionId}/character/${character.position}` |
| Sentence practice could complete a character without evaluating it | **Fixed in frontend flow** | `usePracticeSessionSentence.ts` calls `evaluateAttempt`, saves an attempt, and only calls completion after `PASSED` |
| API accepted an empty completion body | **Fixed for the normal API contract** | `CompleteCharacterDto` plus service logic requires an attempt ID for authenticated users or explicit `clientResult: PASSED` for guests |
| Character lookup ignored script variant | **Fixed** | `sentence-practice.repository.ts` filters by `languageCode` and `scriptVariant` |
| Existing character without verified stroke data was counted as practiceable | **Fixed** | `sentence-practice.service.ts` requires `strokeDataStatus === AVAILABLE` |
| Previous/next navigation assumed contiguous positions | **Fixed in hook** | `usePracticeSessionSentence.ts` derives next/previous from sorted practiceable rows |
| Sidebar active-character highlighting used array index rather than source position | **Still present** | `PracticeWorkspace.tsx:208–213` |

---

## 3. Findings

### P1 — E2E tests still expect the old single-character route

**File:** `apps/web/e2e/sentence-practice.spec.ts`  
**Lines:** 47–49 and 103–105

The application now navigates to:

```text
/practice/sentence/:sessionId/character/:position
```

But the E2E tests still wait for:

```typescript
await page.waitForURL(/\/practice\/[^?]+\?session=/, { timeout: 10_000 });
```

The new sentence-character route does not require a `?session=` query parameter. The test expectation therefore does not match the implementation.

The Chinese scenario clicks a character card and then waits for the old URL. This scenario is expected to time out when the route transition succeeds to the new route.

**Fix:**

Assert the actual route, including the selected position:

```typescript
await expect(page).toHaveURL(
  new RegExp(`/practice/sentence/${sessionId}/character/\\d+$`),
);
```

Prefer capturing `sessionId` and `position` from the analysis result/DOM rather than using a loose route pattern.

Also update the Japanese scenario at line 104.

### P2 — Sidebar marks the current character using the wrong index

**File:** `apps/web/src/features/sentence-practice/components/PracticeWorkspace.tsx`  
**Lines:** 208–213

Current implementation:

```typescript
const characterSequence = useMemo(() => {
  return characters.map((char, idx) => ({
    ...char,
    isCurrent: idx === currentPosition,
    href: `/practice/sentence/${sessionId}/character/${char.position}`,
  }));
}, [characters, currentPosition, sessionId]);
```

`currentPosition` is the original token position from the sentence parser. The `characters` array excludes whitespace and punctuation, so its array index is not necessarily the same as `char.position`.

Example:

```text
Original tokens:
0: 你
1: 好
2: ，
3: 世
4: 界

Persisted practice rows:
idx 0 -> position 0 -> 你
idx 1 -> position 1 -> 好
idx 2 -> position 3 -> 世
idx 3 -> position 4 -> 界
```

At position 3, the code highlights `idx === 3` (`界`) instead of `世`.

**Fix:**

```typescript
isCurrent: char.position === currentPosition,
```

The displayed ordinal should also be calculated from the visible/practiceable sequence rather than blindly using `currentPosition + 1`.

### P1 — The server trusts client-submitted evaluation values

**Files:**
- `apps/api/src/modules/practice/dto/create-attempt.dto.ts`
- `apps/api/src/modules/practice/practice.validator.ts`
- `apps/api/src/modules/practice/practice.service.ts`
- `apps/api/src/modules/sentence-practice/sentence-practice.service.ts`

The browser runs `evaluateAttempt`, then submits values such as:

- `overallScore`
- `passedStrokes`
- `mistakeCount`
- `result`
- `strokeResults`

The API validates the internal consistency of those values, but it does not receive or independently evaluate the drawing trajectory.

There is a concrete validation gap in `practice.validator.ts`:

```typescript
if (dto.strokeResults.length === dto.totalStrokes) {
  // Validate per-stroke totals only in this case.
}
```

For `result: PASSED`, `validateResultConsistency()` checks `passedStrokes === totalStrokes`, score threshold and zero mistakes, but does not require `strokeResults.length === totalStrokes`.

Consequently, a crafted payload can claim all strokes passed while sending an empty or incomplete `strokeResults` array. More broadly, a client can change the score/result fields before sending the request.

The authenticated sentence completion endpoint then checks that the saved attempt belongs to the user, matches the character and has `PASSED`; it does not independently verify the geometry.

The guest flow is even more explicitly client-authoritative: `clientResult: "PASSED"` is accepted as the guest completion claim.

**Impact:**

- Users can forge their own mastered/progress state through direct API requests.
- The current score is useful as a learning aid, but it is not a trustworthy assessment result.
- Do not use this result for leaderboards, certificates, competitive rankings or any high-trust learning claims.

**Recommended options:**

1. For authoritative evaluation, send normalized trajectories to the API and run the same versioned evaluator server-side.
2. If evaluation remains client-side, label results as client-side practice feedback and never treat them as trusted/competitive results.
3. At minimum, require exactly one result per expected stroke for a `PASSED` attempt, validate all stroke indices are present, and validate dataset/algorithm versions.
4. Do not let guest `clientResult` alone create authoritative mastery. Keep guest completion explicitly local or migrate the client-generated attempt only as an unverified practice record.

### P1 — Japanese sentence practice cannot currently cover kana

**Files:**
- `packages/shared/src/sentence/parser.ts`
- `apps/api/src/modules/sentence-practice/sentence-practice.service.ts`
- `apps/api/public/strokes/`

The parser identifies `HIRAGANA` and `KATAKANA`, but the sentence service resolves all non-whitespace/non-punctuation tokens against the `JAPANESE_KANJI` character dataset.

The supplied stroke assets have Japanese Kanji assets, but no dedicated Hiragana or Katakana stroke dataset directories/assets.

As a result, a normal sentence such as:

```text
私は毎日日本語を勉強しています。
```

can be parsed into Kanji and kana tokens, but kana will be marked unsupported.

**Impact:** The product can currently offer guided practice for supported Kanji, not every written character in a Japanese sentence.

**Fix:**

- Add dedicated Hiragana and Katakana character/stroke standards and data.
- Or clearly split the UX into “Kanji practice” and “Kana not supported yet”.
- Do not claim the full Japanese sentence can be practiced until kana assets exist.

### P1 — Traditional Chinese stroke assets are not fully declared in provenance/licensing files

**Files:**
- `apps/api/public/strokes/MANIFEST.json`
- `apps/api/public/strokes/LICENSE`
- `apps/api/public/strokes/NOTICE`

The archive contains 10 distinct Traditional Chinese stroke assets under `CHINESE_TRADITIONAL`, sourced from `hanzi-writer-data`.

However, the public `MANIFEST.json` lists only:

- `JAPANESE_KANJI` / KanjiVG
- `CHINESE_SIMPLIFIED` / hanzi-writer-data

The public `LICENSE` and `NOTICE` also document Japanese Kanji and Simplified Chinese, but do not include a separate `CHINESE_TRADITIONAL` section.

**Impact:** The dataset shipped in the public directory is not fully represented in its provenance and attribution documentation.

**Fix:**

- Add Traditional Chinese to the manifest, including source/version/license/script variant.
- Add its attribution and redistribution terms to LICENSE/NOTICE.
- Verify the applicable license of each Traditional asset and its transformation path.
- Add a build-time validation that every shipped asset maps to a declared source and license.

### P1 — No Prisma migration history exists

**Path:** `packages/db/prisma/`

The repository has `schema.prisma` and `seed.ts`, but no `prisma/migrations/` directory.

The CI workflow currently uses:

```yaml
- name: Push schema
  run: npm run db:push --workspace=@kanjihanzi/db
```

This is adequate for disposable CI/local databases but is not a robust production schema-change strategy.

**Impact:**

- No reviewed, ordered migration history.
- Production database changes are not reproducibly versioned.
- Risk of schema drift between environments.

**Fix:**

- Create an initial migration from the current schema.
- Use `prisma migrate deploy` in staging/production.
- Keep `db push` for local prototyping only.
- Test migrations against a clean database and a database containing prior-version data.

### P2 — Guest token is stored as plaintext and has no expiry

**File:** `packages/db/prisma/schema.prisma`  
**Lines:** 577–597

`SentencePracticeSession` stores:

```prisma
guestToken String? @map("guest_token") @db.Text
```

The token is a 32-byte random secret, which is a good entropy choice. However, it is stored in plaintext and there is no `expiresAt` field or visible expiration/cleanup path in this schema.

The session also stores the user's original and normalized text.

**Impact:**

- A database read leak also exposes guest-session bearer tokens.
- Guest-pasted text may remain stored indefinitely.
- There is no clear user-facing deletion/retention model for anonymous sessions.

**Fix:**

- Store a hash of the guest token and compare hashes.
- Add `expiresAt`.
- Add scheduled cleanup for expired anonymous sessions and their dependent rows.
- Add a delete-session endpoint and clear the browser-side guest token.
- Publish a retention policy before public launch.

### P2 — Rate limiting is process-local

**File:** `apps/api/src/modules/sentence-practice/rate-limit.guard.ts`

The rate limiter uses an in-memory `Map`.

This works for a single API process, but each replica maintains its own counters. With multiple API instances, the effective limit can be multiplied by the replica count and counters reset on restart.

**Fix:** Keep this for local development or single-instance MVP only. Before horizontally scaling, use a shared store such as Redis or a gateway-level rate limiter.

### P2 — Swagger is mounted unconditionally

**File:** `apps/api/src/main.ts`  
**Lines:** 55–77

Swagger is created and mounted on `/docs` with no production environment guard.

This is not automatically a data breach, but it unnecessarily exposes the API surface in production.

**Fix:** Gate Swagger behind a non-production condition or an explicit environment flag. If production access is required, protect it.

### P2 — Idempotency header mismatch is silently ignored

**File:** `apps/api/src/modules/practice/practice.controller.ts`  
**Lines:** 41–65

The API documentation says the `Idempotency-Key` header must match `dto.idempotencyKey`, but the controller does not reject a missing or mismatched header:

```typescript
if (headerKey && headerKey !== dto.idempotencyKey) {
  // header is advisory
}
```

The service uses the body field for idempotency, so this does not currently bypass the body-based unique key, but the contract and implementation disagree.

**Fix:** Either require and compare the header, returning `400` on mismatch, or remove the claim that the header is mandatory and advisory semantics are intentional.

### P2 — Client wrappers expose sentence endpoints not implemented by the controller

**File:** `apps/web/src/features/sentence-practice/services/sentence-api.ts`

The service exports wrappers for:

- `GET /sentence-practice/sessions`
- `POST /sentence-practice/sessions/:sessionId/complete`

The inspected `SentencePracticeController` implements session creation, get-by-ID, characters, progress, per-character completion and sync, but no matching list-sessions or whole-session-complete controller route.

The wrappers appear unused by the current frontend, so this is not currently on the critical path. It is still an API-contract mismatch and dead surface area.

**Fix:** Implement the routes and their ownership tests, or remove the unused wrappers/exported functions until needed.

### P2 — E2E checks can pass without exercising the behavior they claim to test

**File:** `apps/web/e2e/sentence-practice.spec.ts`

Some assertions are conditional:

- Japanese character-click navigation only runs if the Kanji card happens to be visible.
- Unsupported-character checks only assert the badge if one is found.
- Navigation tests conditionally skip the expected menu/link checks.

This can produce a green result while the key behavior is absent.

**Fix:**

- Use deterministic fixtures and known test characters.
- Assert the relevant elements are present.
- Fail when a required card/menu is missing.
- Keep optional-content tests separate from required-flow tests.
- Add assertions for the new route and sentence-position progress.

### P2 — Implementation report contradicts itself

**File:** `IMPLEMENTATION_REPORT.md`

The report says E2E is **9/9 passing** in one section, but another section says **4/9 fail**. It also contains counts and release claims that do not match the present asset inventory.

**Fix:** Regenerate the report from one CI run. Include commit hash, Node version, command, test totals and timestamp. Do not manually maintain competing test-status summaries.

---

## 4. Dataset inventory observed in the ZIP

Counting distinct character JSON assets under `apps/api/public/strokes/`:

| Script variant | Distinct character assets observed | Notes |
|---|---:|---|
| Japanese Kanji | 127 | 125 KanjiVG + 2 hanzi-writer-data sourced assets |
| Chinese Simplified | 131 | hanzi-writer-data |
| Chinese Traditional | 10 | hanzi-writer-data; provenance files incomplete |
| Hiragana | 0 dedicated assets | Not currently supported for stroke practice |
| Katakana | 0 dedicated assets | Not currently supported for stroke practice |

These are counts of static JSON assets in the supplied archive, not a claim that all assets are published/verified in the database.

The backend resolver intentionally exposes only `VERIFIED` stroke sets as `AVAILABLE`. That is the correct fail-closed behavior. Keep the rule.

---

## 5. Test/quality verification performed for this review

### Static verification

Confirmed by source inspection:

- The new sentence-character route exists.
- `SentenceAnalysis` now navigates to that route.
- Sentence submit invokes `evaluateAttempt`.
- Completion is gated on `PASSED`.
- Authenticated completion checks attempt ownership, character match and result.
- Repository character lookup includes script variant.
- Practiceability requires verified stroke data.
- Previous/next navigation is derived from practiceable positions.
- `prisma/migrations/` is absent.
- E2E route assertions still reference the old route.
- The sidebar current-character marker compares array index to token position.
- Public stroke manifest/license files omit Traditional Chinese despite assets being present.

### Runtime verification limitation

I attempted `npm ci --ignore-scripts --no-audit --no-fund`, but it did not finish within the 180-second execution limit.

The available runtime was Node `v22.16.0`. The lockfile includes packages whose engine declarations require a later Node 22 patch or Node 24. The repository's CI workflow explicitly selects Node 24, while the root `package.json` currently advertises `node >=20`.

No `tsc`, Playwright or Vitest binaries became available after the interrupted install. Therefore:

- I have **not** claimed a successful build.
- I have **not** claimed the test suite passes.
- The E2E mismatch finding is based on direct comparison of the current route implementation and the checked-in test expectation.

Recommended environment alignment:

- Set the repository's documented Node engine/version to the actual supported CI runtime.
- Add `.nvmrc`, Volta or an equivalent pin.
- Re-run install, Prisma generation, typecheck, lint, unit/integration tests, E2E and production build on that exact runtime.

---

## 6. Remediation order

### PR 1 — Fix sentence-practice UI and E2E alignment

1. Update E2E URL expectations to the sentence-character route.
2. Fix active character highlighting to compare `char.position`.
3. Fix the displayed character ordinal.
4. Make E2E character selection deterministic.
5. Add tests for punctuation/whitespace position gaps.

### PR 2 — Harden evaluation contract

1. Require complete stroke result coverage for `PASSED`.
2. Reject gaps/duplicates in stroke indices.
3. Validate score/result consistency from the full expected stroke set.
4. Decide whether evaluation is client-authoritative or server-authoritative.
5. Do not count guest client claims as trusted mastery.
6. Add API tests with forged `PASSED` payloads.

### PR 3 — Data coverage and licensing

1. Add Hiragana assets.
2. Add Katakana assets.
3. Complete Traditional Chinese manifest/license/notice.
4. Verify every asset's source, version, license and quality status.
5. Add dataset integrity checks to CI.

### PR 4 — Database and session lifecycle

1. Create initial Prisma migration.
2. Switch deployment to `migrate deploy`.
3. Hash guest tokens.
4. Add guest-session expiry and cleanup.
5. Add session deletion and retention behavior.
6. Test guest-to-account adoption and authorization.

### PR 5 — Production hardening

1. Move rate limiting to a shared store before multi-instance deployment.
2. Gate Swagger in production.
3. Align Node version policy across `package.json`, Docker and CI.
4. Fix idempotency header contract.
5. Remove or implement unused API wrappers.
6. Regenerate implementation report from actual CI evidence.

---

## 7. Final verdict

The latest version is materially better than the previous ZIP. The previous P0 application-flow defects have largely been corrected.

However, it should not yet be treated as a production-ready public learning platform. The next engineering milestone should be to make the sentence-practice path testable and reliable, make evaluation claims honest and robust, complete the shipped dataset's provenance, and establish a reproducible database deployment process.

**Recommended next milestone:** complete PR 1 and PR 2 first. Those directly protect the core promise of the product: learners can paste a sentence, practice the correct character in the correct position, and receive an evaluation that means what the UI says it means.
