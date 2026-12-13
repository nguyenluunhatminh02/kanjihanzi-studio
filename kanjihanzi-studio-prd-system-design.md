# KANJIHANZI STUDIO
## Product Requirements Document (PRD) & System Design

**Document version:** 1.0  
**Status:** Proposed — MVP  
**Product type:** Public learning web application  
**Languages:** Japanese Kanji + Chinese Hanzi  
**Frontend:** Next.js App Router + TypeScript  
**Backend:** NestJS + TypeScript  
**Database:** PostgreSQL + Prisma  
**Writing engine:** HTML Canvas API + SVG  
**Architecture:** Modular monolith + REST API  
**Audience:** Public learners, from beginner to advanced  
**Last updated:** 2026-12-12

---

# Table of Contents

- [1. Executive Summary](#1-executive-summary)
- [2. Product Vision and Principles](#2-product-vision-and-principles)
- [3. Problem Statement and Target Users](#3-problem-statement-and-target-users)
- [4. Goals, Non-Goals and Success Metrics](#4-goals-non-goals-and-success-metrics)
- [5. Product Scope](#5-product-scope)
- [6. Curriculum and Language Model](#6-curriculum-and-language-model)
- [7. Feature Tree](#7-feature-tree)
- [8. Information Architecture and Routes](#8-information-architecture-and-routes)
- [9. User Journeys](#9-user-journeys)
- [10. Wireframe Specifications](#10-wireframe-specifications)
- [11. Functional Requirements](#11-functional-requirements)
- [12. Non-Functional Requirements](#12-non-functional-requirements)
- [13. UX and Accessibility Requirements](#13-ux-and-accessibility-requirements)
- [14. High-Level Architecture](#14-high-level-architecture)
- [15. Frontend Architecture](#15-frontend-architecture)
- [16. Canvas Writing Engine](#16-canvas-writing-engine)
- [17. Stroke Evaluation Algorithm](#17-stroke-evaluation-algorithm)
- [18. Backend Architecture](#18-backend-architecture)
- [19. Data Model and ERD](#19-data-model-and-erd)
- [20. API Design and Contracts](#20-api-design-and-contracts)
- [21. Data Ingestion, Provenance and Licensing](#21-data-ingestion-provenance-and-licensing)
- [22. Authentication, Authorization and Security](#22-authentication-authorization-and-security)
- [23. Guest Learning and Progress Synchronization](#23-guest-learning-and-progress-synchronization)
- [24. Progress, Mastery and Spaced Repetition](#24-progress-mastery-and-spaced-repetition)
- [25. Observability and Analytics](#25-observability-and-analytics)
- [26. Performance and Scalability](#26-performance-and-scalability)
- [27. Deployment and Infrastructure](#27-deployment-and-infrastructure)
- [28. Testing Strategy](#28-testing-strategy)
- [29. Admin and Content Operations](#29-admin-and-content-operations)
- [30. MVP Backlog](#30-mvp-backlog)
- [31. Implementation Roadmap](#31-implementation-roadmap)
- [32. Release Plan and Definition of Done](#32-release-plan-and-definition-of-done)
- [33. Risks and Mitigations](#33-risks-and-mitigations)
- [34. Architecture Decision Records](#34-architecture-decision-records)
- [35. Open Questions and Future Extensions](#35-open-questions-and-future-extensions)
- [Appendix A. Example Domain Types](#appendix-a-example-domain-types)
- [Appendix B. Example Environment Variables](#appendix-b-example-environment-variables)
- [Appendix C. Glossary](#appendix-c-glossary)

---

# 1. Executive Summary

KanjiHanzi Studio is a web-based learning platform that helps people learn, recognize, understand, memorize and write Japanese Kanji and Chinese Hanzi.

The central product experience is an interactive handwriting workspace. Learners watch a character's stroke order, trace the reference, write from memory, and receive feedback based on validated stroke geometry.

The product has two independent learning programs built on a shared platform:

- **Japanese:** Kanji learning mapped to JLPT-oriented levels N5–N1. Hiragana and Katakana may be included later as supporting content, but are not the focus of the first release.
- **Chinese:** Simplified and Traditional Hanzi, from beginner to advanced, with curriculum mappings that can support HSK or other learning frameworks.

The MVP uses **stroke-based evaluation**, not AI handwriting recognition. It evaluates the sequence and geometry of user-drawn strokes against reference data. It should explain specific errors rather than merely display a score.

The platform supports guest learning so that a visitor can start practicing without registering. Registered users can synchronize progress across devices.

## 1.1 Product Summary

| Area | Decision |
|---|---|
| Product | Public learning web application |
| Core value | Learn and practice writing Kanji and Hanzi interactively |
| Languages | Japanese and Chinese |
| Chinese scripts | Simplified and Traditional |
| Japanese curriculum | JLPT-oriented N5–N1 mapping |
| Chinese curriculum | Beginner–Advanced with configurable HSK mapping |
| Input | Mouse, touch and stylus through Pointer Events |
| Evaluation | Stroke order, direction, endpoints and trajectory similarity |
| Guest mode | Yes |
| Account mode | Yes; progress synchronization |
| Frontend | Next.js + TypeScript |
| Backend | NestJS + TypeScript |
| Database | PostgreSQL + Prisma |
| Drawing | Canvas API; SVG for reference geometry where appropriate |
| Architecture | Modular monolith |
| AI handwriting recognition | Out of MVP scope |

## 1.2 Product Differentiator

The platform is not just a character dictionary or a flashcard application. Its main differentiator is the complete learning loop:

1. Understand the character.
2. See how it is written.
3. Trace the reference.
4. Write it without the reference.
5. Receive stroke-level feedback.
6. Review the character later.

## 1.3 Key Product Constraint

Japanese Kanji, Chinese Simplified Hanzi and Chinese Traditional Hanzi must not be assumed to share the same stroke data. Even when two variants use the same Unicode character, their readings, meanings, examples, writing conventions or reference assets may differ by language and script standard.

The data model therefore identifies a character by language, script variant, Unicode sequence and an applicable writing standard. Stroke geometry is versioned independently.

---

# 2. Product Vision and Principles

## 2.1 Product Vision

Help learners move from:

> I can recognize this character.

To:

> I understand its meaning and reading, know how it is constructed, and can write it independently with a reliable stroke sequence.

## 2.2 Product Mission

Make deliberate character-writing practice accessible, structured and measurable for Japanese and Chinese learners.

## 2.3 Product Principles

1. **Writing is central:** The handwriting workspace is the primary product experience.
2. **Explain mistakes:** Feedback must tell the learner what to improve.
3. **Respect script differences:** Japanese and Chinese variants have separate curriculum and writing metadata.
4. **Content quality matters:** Every published stroke set must have a source, version and quality status.
5. **Guest-first onboarding:** Users can begin learning without creating an account.
6. **Progress is multidimensional:** Lesson completion, recognition and writing mastery are separate signals.
7. **Responsive by design:** Writing must work on desktop, tablet and touch devices.
8. **No false precision:** The app must not claim to assess handwriting aesthetics or native-like penmanship when the algorithm only evaluates stroke geometry.
9. **Data rights are product requirements:** No character dataset or asset may be published without an approved license and attribution workflow.

---

# 3. Problem Statement and Target Users

## 3.1 Problems to Solve

| Problem | Current learner experience | Product response |
|---|---|---|
| Recognition without recall | Learner recognizes a character but cannot reproduce it | Freehand writing mode |
| Forgotten stroke order | Learner remembers the shape but not the sequence | Stroke animation and order feedback |
| Weak writing feedback | Learner does not know which part is wrong | Stroke-level error messages |
| Unstructured study | Learner picks random characters | Level-based tracks and lessons |
| Poor retention | Learner studies once and forgets | Review queue and spaced repetition |
| Script confusion | Similar Japanese and Chinese characters are treated as identical | Language- and script-specific records |
| Fragmented progress | Learner cannot see what is mastered | Character- and lesson-level progress |

## 3.2 Personas

### Persona A — Japanese Beginner

- Learning Japanese from the beginning.
- Needs to understand basic Kanji and readings.
- Wants short, guided lessons.
- Needs trace mode before freehand mode.

### Persona B — JLPT Learner

- Preparing for N5–N1.
- Wants a structured Kanji list and vocabulary context.
- Needs a way to identify weak characters.
- Wants to review mistakes efficiently.

### Persona C — Chinese Beginner

- Learning Mandarin and Simplified Hanzi.
- Needs Pinyin, meaning, radical and stroke sequence.
- May use a phone or tablet with touch input.

### Persona D — Chinese Intermediate Learner

- Already recognizes common characters.
- Wants to improve recall and writing accuracy.
- May need Traditional Chinese comparison later.

### Persona E — Advanced Learner

- Studies uncommon characters and more complex vocabulary.
- Needs search, related-character exploration and configurable curriculum levels.

## 3.3 User Needs

- Find characters by language, level, meaning, reading or glyph.
- Understand readings and meanings in context.
- Watch each stroke in order.
- Practice with or without a visual guide.
- Understand why an attempt did not pass.
- See learning progress and review due dates.
- Use the product without registration.
- Preserve progress when signing in later.

---

# 4. Goals, Non-Goals and Success Metrics

## 4.1 Product Goals

| ID | Goal |
|---|---|
| G01 | Users can browse Japanese and Chinese learning tracks |
| G02 | Users can locate a character and understand its information |
| G03 | Users can watch stroke-order animation |
| G04 | Users can trace a reference character |
| G05 | Users can write a character from memory |
| G06 | The app can provide useful stroke-based feedback |
| G07 | Users can track character and lesson progress |
| G08 | Registered users can synchronize progress across devices |
| G09 | Users can review characters that need practice |
| G10 | Admins can manage curriculum and validated character assets |

## 4.2 Non-Goals for MVP

- AI handwriting recognition or unrestricted OCR.
- Automatic grading of photographed notebook pages.
- Native iOS or Android applications.
- Real-time classroom or teacher management.
- Social network, user-generated public lessons or leaderboards.
- Subscription billing and payment processing.
- Speech recognition or AI pronunciation evaluation.
- An AI tutor that generates curriculum without editorial review.
- Certified examination scoring.

## 4.3 Success Metrics

Targets below are initial hypotheses for product validation, not established results.

| Metric | Definition | Initial target |
|---|---|---:|
| Activation | Visitors who complete their first writing exercise | 60% of new learners |
| Lesson completion | Started lessons completed | 65% |
| Writing pass rate | Attempts passed after practice | 70% |
| D1 retention | Learners returning the next day | 25% |
| D7 retention | Learners returning within seven days | 15% |
| Stroke-data coverage | Published MVP characters with validated stroke assets | 100% |
| Canvas responsiveness | Smooth input on supported devices | Target 55–60 FPS |
| Error feedback usefulness | Learners who retry or correct after feedback | Establish baseline, then improve |

## 4.4 Analytics Events

- `language_selected`
- `track_selected`
- `level_opened`
- `lesson_started`
- `lesson_completed`
- `character_opened`
- `stroke_animation_played`
- `trace_started`
- `freehand_started`
- `writing_attempt_submitted`
- `writing_attempt_passed`
- `writing_attempt_failed`
- `hint_requested`
- `review_started`
- `review_completed`
- `guest_progress_synced`
- `user_registered`

Analytics must not collect unnecessary personally identifiable information or raw handwriting traces by default.

---

# 5. Product Scope

## 5.1 MVP Scope

| Feature | Priority | MVP |
|---|---|---|
| Landing page | P0 | Yes |
| Japanese track | P0 | Yes |
| Chinese track | P0 | Yes |
| JLPT-oriented level mapping | P0 | Yes |
| Configurable Chinese levels | P0 | Yes |
| Simplified/Traditional distinction | P0 | Data-model support; content can be staged |
| Character dictionary | P0 | Yes |
| Character detail page | P0 | Yes |
| Stroke-order animation | P0 | Yes |
| Trace mode | P0 | Yes |
| Freehand mode | P0 | Yes |
| Stroke-based evaluation | P0 | Yes |
| Stroke-level feedback | P0 | Yes |
| Guest learning | P0 | Yes |
| Account registration/login | P0 | Yes |
| Progress tracking | P0 | Yes |
| Basic review queue | P1 | Yes, simplified |
| Basic admin content tools | P1 | Yes |
| AI handwriting recognition | P2 | No |
| Audio pronunciation | P2 | No |
| AI tutor | P2 | No |
| Social features | P2 | No |
| Payment | P2 | No |

## 5.2 Suggested Initial Content Size

A practical MVP should prioritize a small, fully validated content set over a large, inconsistent dictionary.

Proposed initial launch target:

- Japanese: 100–150 beginner Kanji records.
- Chinese: 100–150 beginner Simplified Hanzi records.
- Traditional Chinese: schema and variant support from day one; publish an initial subset only after data validation.
- Each published character: complete readings/meanings needed by its track, stroke count, compatible stroke asset, source, license metadata and validation status.

These counts are planning assumptions. The final count depends on the availability and licensing of high-quality datasets.

## 5.3 Explicitly Out of Scope

The MVP must not claim that:

- Its score is equivalent to a teacher's handwriting assessment.
- It can judge aesthetic penmanship.
- Every character has one universal stroke order across all countries and writing standards.
- Every character variant shares the same geometry.
- A user passed an official JLPT or HSK exam.

---

# 6. Curriculum and Language Model

## 6.1 Japanese Track

The Japanese learning program is organized around Kanji and may include Hiragana/Katakana as supporting modules in a later iteration.

| Level | Learning focus | Example characters |
|---|---|---|
| N5-oriented | Numbers, days, people, directions, basic concepts | 日 月 火 水 木 金 土 人 大 小 |
| N4-oriented | Daily activities, places, common verbs and adjectives | 会 社 員 住 所 使 作 思 |
| N3-oriented | Common abstract vocabulary and social contexts | 意 味 経 験 発 展 説 明 |
| N2-oriented | News, work, society and more abstract vocabulary | 状 況 判 断 政 策 技 術 |
| N1-oriented | Advanced written vocabulary and less common forms | 概 念 論 証 膨 脹 憂 慮 |

These levels are curated learning mappings, not an official exhaustive Kanji allocation. The JLPT does not publish a definitive post-2010 list of Kanji, vocabulary and grammar items. Content should be labeled as a learning pathway rather than an official JLPT syllabus.

### Japanese Character Information

- Glyph and Unicode sequence.
- Meaning or meanings.
- Onyomi readings.
- Kunyomi readings.
- Reading notes and usage context.
- Radical.
- Stroke count.
- Example vocabulary.
- Example sentences.
- Learning-level mappings.
- Stroke-data standard and provenance.

## 6.2 Chinese Track

The Chinese program supports two script variants:

- Simplified Chinese.
- Traditional Chinese.

Proposed learning levels:

| Level | Learning focus |
|---|---|
| Beginner | Basic strokes, radicals and common characters |
| Elementary | Daily life, family, time and common activities |
| Pre-Intermediate | Frequently used words and everyday contexts |
| Intermediate | Work, education, society and compound vocabulary |
| Upper-Intermediate | Complex characters and longer texts |
| Advanced | Less common characters and academic vocabulary |

The curriculum should support mapping to HSK or other standards using a versioned mapping table. Do not hardcode a six-level assumption into the core character model. A curriculum version must identify which standard and edition it represents.

### Chinese Character Information

- Glyph and Unicode sequence.
- Script variant.
- Pinyin, including tone marks.
- Optional Zhuyin in a later release.
- Meaning or meanings.
- Radical.
- Stroke count.
- Example vocabulary.
- Example sentences.
- Level and curriculum mapping.
- Stroke-data standard and provenance.

## 6.3 Cross-Language Character Comparison

A future comparison feature can show related forms, for example:

| Japanese | Simplified Chinese | Traditional Chinese |
|---|---|---|
| 学 | 学 | 學 |
| 国 | 国 | 國 |
| 体 | 体 | 體 |

This is a cross-reference feature, not a rule that the glyphs or meanings are interchangeable. Model relationships explicitly rather than assuming Unicode equality implies linguistic equivalence.

## 6.4 Curriculum Data Rules

1. A level belongs to a curriculum track.
2. A lesson belongs to a level.
3. A lesson may contain characters in a specified order.
4. One character can appear in multiple lessons or learning tracks.
5. A character's language/script identity is independent of its curriculum level.
6. A character may have multiple curriculum mappings.
7. Published curriculum content must be versioned.
8. Character and stroke data can be updated without silently rewriting historical practice records.

---

# 7. Feature Tree

```text
KanjiHanzi Studio
|
+-- 1. Public Platform
|   +-- Landing Page
|   +-- Product Overview
|   +-- Learning Tracks
|   +-- Character Explorer
|   +-- Search
|   +-- Public Learning Content
|
+-- 2. Japanese Learning
|   +-- Kanji
|   |   +-- JLPT N5-oriented
|   |   +-- JLPT N4-oriented
|   |   +-- JLPT N3-oriented
|   |   +-- JLPT N2-oriented
|   |   +-- JLPT N1-oriented
|   |   +-- Onyomi
|   |   +-- Kunyomi
|   |   +-- Meanings
|   |   +-- Radicals
|   |   +-- Vocabulary
|   |   +-- Example Sentences
|   +-- Hiragana (future/supporting)
|   +-- Katakana (future/supporting)
|
+-- 3. Chinese Learning
|   +-- Simplified Chinese
|   +-- Traditional Chinese
|   +-- Beginner
|   +-- Elementary
|   +-- Intermediate
|   +-- Advanced
|   +-- HSK Mapping
|   +-- Pinyin
|   +-- Radicals
|   +-- Meanings
|   +-- Vocabulary
|   +-- Example Sentences
|
+-- 4. Learning Engine
|   +-- Character Detail
|   +-- Stroke Animation
|   +-- Writing Canvas
|   +-- Trace Mode
|   +-- Freehand Mode
|   +-- Stroke Evaluation
|   +-- Feedback Engine
|
+-- 5. Learning Management
|   +-- User Dashboard
|   +-- Learning Path
|   +-- Lesson Completion
|   +-- Character Progress
|   +-- Learning History
|   +-- Review Queue
|   +-- Spaced Repetition
|
+-- 6. Account Management
|   +-- Guest Mode
|   +-- Registration
|   +-- Login
|   +-- Logout
|   +-- Profile
|   +-- Progress Synchronization
|
+-- 7. Administration
    +-- User Management
    +-- Language Management
    +-- Character Management
    +-- Lesson Management
    +-- Stroke Data Import
    +-- Data Validation
    +-- Content Publishing
```

---

# 8. Information Architecture and Routes

## 8.1 Route Structure

```text
/
|
+-- /learn
|   +-- /learn/japanese
|   |   +-- /learn/japanese/n5
|   |   +-- /learn/japanese/n4
|   |   +-- /learn/japanese/n3
|   |   +-- /learn/japanese/n2
|   |   +-- /learn/japanese/n1
|   |
|   +-- /learn/chinese
|       +-- /learn/chinese/beginner
|       +-- /learn/chinese/elementary
|       +-- /learn/chinese/intermediate
|       +-- /learn/chinese/advanced
|
+-- /characters
|   +-- /characters/[characterId]
|
+-- /practice
|   +-- /practice/[characterId]
|
+-- /dashboard
+-- /review
+-- /profile
|
+-- /auth
    +-- /login
    +-- /register

/admin
+-- /admin/characters
+-- /admin/lessons
+-- /admin/stroke-data
+-- /admin/users
```

Use stable opaque IDs in application routes. Do not rely on glyphs as the only route identifier because a displayed character may have script-specific records and variant metadata.

## 8.2 Main Navigation

```text
KANJIHANZI

Learn
  Japanese
  Chinese

Explore
  Character Dictionary
  Radicals

Practice
  Writing Practice
  Review Queue

My Learning
  Dashboard
  Progress

Account
  Profile
  Settings
```

## 8.3 Page Access

| Page | Guest | Registered user | Admin |
|---|---:|---:|---:|
| Landing | Yes | Yes | Yes |
| Public track | Yes | Yes | Yes |
| Character detail | Yes | Yes | Yes |
| Writing practice | Yes | Yes | Yes |
| Guest-local progress | Yes | N/A | N/A |
| Synced dashboard | Limited/local | Yes | Yes |
| Review queue | Local/basic | Yes | Yes |
| Admin CMS | No | No | Yes |

---

# 9. User Journeys

## 9.1 Guest Learner Journey

**Goal:** Start learning without registration.

```mermaid
flowchart TD
    A[Visit Landing Page] --> B[Select Language]
    B --> C{Language}
    C -->|Japanese| D[Select Japanese Track]
    C -->|Chinese| E[Select Chinese Track]
    D --> F[Select Learning Level]
    E --> F
    F --> G[Browse Lessons]
    G --> H[Open Lesson]
    H --> I[Study Character]
    I --> J[Watch Stroke Animation]
    J --> K[Trace Practice]
    K --> L[Freehand Practice]
    L --> M[View Result]
    M --> N[Save Progress Locally]
    N --> O[Continue Learning]
```

Acceptance criteria:

- Guest can browse public content.
- Guest can complete writing exercises.
- Guest progress is saved locally.
- Guest can navigate away and return without immediately losing local progress.
- Guest sees a clear invitation to register for cross-device synchronization.
- Guest learning does not require account creation before drawing.

## 9.2 Registered Learner Journey

**Goal:** Continue learning across devices.

```mermaid
flowchart TD
    A[Open Website] --> B[Login]
    B --> C[Load User Progress]
    C --> D[Open Dashboard]
    D --> E[Continue Learning]
    E --> F[Complete Writing Exercise]
    F --> G[Save Attempt]
    G --> H[Update Character Progress]
    H --> I[Update Review Schedule]
    I --> J[Return to Dashboard]
```

Acceptance criteria:

- User sees the latest synchronized progress.
- User sees mastered and unmastered characters.
- User can continue an unfinished learning path.
- Attempts are associated with the authenticated user.
- Duplicate API submissions are idempotent.

## 9.3 Writing Practice Journey

```mermaid
flowchart TD
    A[Open Character] --> B[Read Meaning and Reading]
    B --> C[Watch Animation]
    C --> D[Trace Mode]
    D --> E[Freehand Mode]
    E --> F[Evaluate Strokes]
    F --> G{Result}
    G -->|Passed| H[Update Progress]
    G -->|Needs Improvement| I[Show Specific Feedback]
    I --> J[Retry or Show Hint]
    J --> E
    H --> K[Next Character]
```

Acceptance criteria:

- User can play, pause and replay the reference animation.
- User can trace or write without a guide.
- User can undo or clear current input.
- User receives errors for individual strokes where available.
- User can retry without navigating away.
- A result is saved after a completed attempt when an account is available.

## 9.4 Guest-to-Account Conversion Journey

1. Guest completes one or more lessons.
2. App displays a non-blocking sign-up prompt.
3. Guest creates an account or signs in.
4. App requests permission/confirmation to merge local learning progress.
5. Backend validates the submitted progress payload.
6. Server merges it with existing progress using deterministic rules.
7. Client clears or marks the local data as synchronized only after success.

---

# 10. Wireframe Specifications

These are functional wireframes, not final visual designs.

## 10.1 Landing Page

```text
+-------------------------------------------------------+
| LOGO                         Learn      Login        |
+-------------------------------------------------------+
|                                                       |
|              Master Every Stroke                     |
|                                                       |
|  Learn Japanese Kanji and Chinese Hanzi               |
|  from beginner to advanced.                           |
|                                                       |
|                 [ Start Learning ]                    |
|                                                       |
+-------------------------------------------------------+
|                    CHOOSE LANGUAGE                    |
|                                                       |
|  +---------------------+  +----------------------+    |
|  |       日本語        |  |         中文         |    |
|  |   Japanese Kanji    |  |   Chinese Hanzi      |    |
|  |   JLPT-oriented     |  |   Beginner–Advanced  |    |
|  | [Start Learning]    |  | [Start Learning]     |    |
|  +---------------------+  +----------------------+    |
|                                                       |
+-------------------------------------------------------+
| How It Works: Learn -> Watch -> Write -> Improve      |
+-------------------------------------------------------+
```

Requirements:

- Explain the product in one screen.
- Offer direct entry into both learning programs.
- Explain the stroke-practice differentiator.
- Support guest onboarding.

## 10.2 Dashboard

```text
+-------------------------------------------------------+
| KANJIHANZI                                  Profile   |
+-------------------------------------------------------+
| Welcome back!                                         |
|                                                       |
| Japanese Progress              Chinese Progress      |
| N5-oriented: 35%               Beginner: 20%           |
| [=========---]                 [======------]         |
|                                                       |
+-------------------------------------------------------+
| Continue Learning                                     |
| Japanese | N5-oriented | Lesson 04                    |
| [ Continue ]                                          |
+-------------------------------------------------------+
| Today's Review                                        |
| Due characters: 12                                    |
| [ Start Review ]                                      |
+-------------------------------------------------------+
| Recently Practiced: 日 月 火 水 人                     |
+-------------------------------------------------------+
```

Requirements:

- Display progress independently for each track.
- Show a recommended next lesson.
- Show review workload.
- Show recently practiced characters.
- Separate lesson completion from writing mastery.

## 10.3 Learning Path

```text
+-------------------------------------------------------+
| Japanese > N5-oriented                                |
+-------------------------------------------------------+
| Characters learned: 32 / 100                          |
| Progress: 32%                                         |
+-------------------------------------------------------+
| UNIT 01 - Numbers                                     |
| [✓] Lesson 01 - 一 二 三 四 五                         |
| [✓] Lesson 02 - 六 七 八 九 十                         |
| [ ] Lesson 03 - 百 千 万                              |
+-------------------------------------------------------+
| UNIT 02 - Time                                        |
| [ ] Lesson 04 - 日 月 年 時                           |
| [ ] Lesson 05 - 分 今 午 前                           |
+-------------------------------------------------------+
```

## 10.4 Character Detail

```text
+-------------------------------------------------------+
| Japanese > N5-oriented > Lesson 01                    |
+-------------------------------------------------------+
|                         日                            |
|                   Sun / Day                           |
+-------------------------------------------------------+
| Readings                                              |
| Onyomi: ニチ, ジツ                                    |
| Kunyomi: ひ, か                                       |
| Stroke Count: 4                                       |
| Radical: 日                                           |
+-------------------------------------------------------+
| Vocabulary                                            |
| 日本      にほん       Japan                          |
| 今日      きょう       Today                          |
| 日曜日    にちようび   Sunday                         |
+-------------------------------------------------------+
| [ Watch Animation ]       [ Practice Writing ]        |
+-------------------------------------------------------+
```

## 10.5 Writing Practice Workspace

```text
+-------------------------------------------------------+
| Lesson 01                              Character 1/5  |
+-------------------------------------------------------+
| Character: 日                                         |
| Meaning: Sun / Day                                    |
|                                                       |
|          +--------------------------+                 |
|          |                          |                 |
|          |         WRITING          |                 |
|          |          GRID            |                 |
|          |                          |                 |
|          +--------------------------+                 |
|                                                       |
| Mode: [Trace] [Freehand]                              |
|                                                       |
| [Show Hint] [Replay] [Undo] [Clear]                    |
| Stroke: 2 / 4                                         |
|                                                       |
|                       [Submit]                        |
+-------------------------------------------------------+
```

Requirements:

- Use a square or near-square drawing area.
- Work with mouse, touch and stylus.
- Keep drawing coordinates independent of screen resolution.
- Provide undo and clear.
- Show the current stroke number when appropriate.
- Prevent unintended page scrolling while drawing.
- Preserve input during responsive resizing.

## 10.6 Writing Result

```text
+-------------------------------------------------------+
|                  PRACTICE RESULT                      |
+-------------------------------------------------------+
|                         日                            |
|                    86 / 100                           |
+-------------------------------------------------------+
| Stroke Order       Passed                             |
| Stroke Direction   Passed                             |
| Shape Similarity   Needs Improvement                  |
+-------------------------------------------------------+
| Feedback                                              |
| Stroke 1: Correct                                     |
| Stroke 2: Correct                                     |
| Stroke 3: Adjust the ending position                  |
| Stroke 4: Correct                                     |
+-------------------------------------------------------+
| [Retry]                       [Next Character]        |
+-------------------------------------------------------+
```

The displayed result should explain that the score reflects the application's stroke-geometry model, not a human aesthetic assessment.

---

# 11. Functional Requirements

## 11.1 Learning Path Management

- **FR-001:** System supports multiple languages.
- **FR-002:** Japanese and Chinese learning tracks are independent.
- **FR-003:** A track contains levels, units and lessons.
- **FR-004:** A lesson contains an ordered collection of characters.
- **FR-005:** A user has progress per character and per lesson.
- **FR-006:** Admin can create, update, publish and archive lessons.
- **FR-007:** Curriculum mappings are versioned.

## 11.2 Character Management

- **FR-008:** Every character record has a stable internal ID.
- **FR-009:** A character has a Unicode sequence.
- **FR-010:** A character supports multiple readings.
- **FR-011:** A character supports one or more meanings.
- **FR-012:** A character may have a radical and stroke count.
- **FR-013:** Character identity includes language and script variant.
- **FR-014:** Character data records its source and version.
- **FR-015:** A character can belong to multiple learning mappings.

## 11.3 Stroke Animation

- **FR-016:** Display strokes in the defined order.
- **FR-017:** Display stroke numbers.
- **FR-018:** Pause and replay animation.
- **FR-019:** Adjust animation speed.
- **FR-020:** Gracefully handle missing stroke assets.
- **FR-021:** Distinguish verified direction data from incomplete data.

## 11.4 Writing Practice

- **FR-022:** Provide Trace Mode.
- **FR-023:** Provide Freehand Mode.
- **FR-024:** Capture pointer movements as distinct strokes.
- **FR-025:** Normalize drawing coordinates.
- **FR-026:** Compare user strokes with reference data.
- **FR-027:** Detect stroke order errors.
- **FR-028:** Detect direction errors when direction metadata is verified.
- **FR-029:** Evaluate endpoints and trajectory similarity.
- **FR-030:** Display stroke-level feedback.
- **FR-031:** Allow retry, undo and clear.
- **FR-032:** Save completed attempt summaries.

## 11.5 Progress Tracking

- **FR-033:** Track lesson completion.
- **FR-034:** Track character progress.
- **FR-035:** Track writing attempts.
- **FR-036:** Track evaluation outcomes.
- **FR-037:** Provide dashboard summaries.
- **FR-038:** Store guest progress locally.
- **FR-039:** Synchronize guest progress after authentication.

## 11.6 Review Management

- **FR-040:** Identify characters that are due for review.
- **FR-041:** Schedule a future review after an attempt.
- **FR-042:** Prioritize characters with recurring errors.
- **FR-043:** Allow users to complete review exercises.
- **FR-044:** Display review statistics.

## 11.7 Administration

- **FR-045:** Admin can manage character metadata.
- **FR-046:** Admin can manage lessons and curriculum mappings.
- **FR-047:** Admin can import stroke assets.
- **FR-048:** Admin can validate source, license and asset compatibility.
- **FR-049:** Admin can preview a stroke animation before publishing.
- **FR-050:** Admin can publish an immutable asset version.

---

# 12. Non-Functional Requirements

## 12.1 Performance

Initial targets for a small public MVP:

- Public content pages should be cacheable.
- Character metadata should return quickly under normal load.
- Canvas pointer input should feel immediate.
- Evaluation for a typical character should complete locally without a noticeable pause.
- Static stroke assets should be delivered through CDN or browser caching.
- API endpoints must use pagination for unbounded collections.

Specific latency objectives should be validated in the target deployment environment rather than treated as universal guarantees.

## 12.2 Reliability

- API errors must be structured and actionable.
- Practice submissions must be idempotent.
- Database migrations must be repeatable and version controlled.
- Published stroke assets must be immutable and checksummed.
- User progress must not be lost on a transient API failure.
- Client-side attempts should queue for retry when appropriate, without generating duplicates.

## 12.3 Scalability

- Frontend and API deploy independently.
- API instances remain stateless where possible.
- PostgreSQL is the system of record.
- Static content is served separately from dynamic API traffic.
- Redis is optional until a measured need exists.
- Background jobs can be added for large imports, analytics aggregation or future notifications.

## 12.4 Maintainability

- Use domain-oriented modules.
- Keep Canvas evaluation independent from curriculum rules.
- Keep source ingestion independent from user-facing API contracts.
- Use TypeScript strict mode.
- Use automated tests for domain logic.
- Document API schemas with OpenAPI.

## 12.5 Compatibility

Support current stable versions of major desktop and mobile browsers. Test real devices, especially touch input and pointer cancellation. The product should provide a clear fallback message for unsupported browser features.

---

# 13. UX and Accessibility Requirements

- Every drawing control must have an accessible label.
- Important instructions must not rely on color alone.
- Provide keyboard-accessible controls for play, pause, replay, undo, clear and submit.
- Respect reduced-motion preferences for animations.
- Provide sufficient text contrast.
- Keep the writing area usable at common tablet and mobile sizes.
- Show clear focus indicators.
- Do not block browser zoom globally.
- Ensure the canvas has a textual character description and controls outside the canvas.
- Where practical, offer a non-canvas way to inspect stroke order.
- Avoid flashing or rapidly changing feedback.

---

# 14. High-Level Architecture

## 14.1 Architecture Decision

Use a **Modular Monolith** for the MVP. Do not start with microservices.

Reasons:

- The core domains are relatively cohesive.
- Learning, character and writing modules share relational data.
- A single backend deployment reduces operational complexity.
- PostgreSQL transactions can coordinate attempt persistence and progress updates.
- Modules can be extracted later if real scaling or team ownership requirements justify it.

## 14.2 System Context

```mermaid
flowchart TB
    U[Public Users]
    A[Admin / Content Editor]

    subgraph WEB[Next.js Application]
      LP[Landing and Public Content]
      LE[Learning Experience]
      WC[Writing Canvas]
      DB[Dashboard and Review]
      AD[Admin UI]
    end

    API[NestJS REST API]

    subgraph DATA[Data Layer]
      PG[(PostgreSQL)]
      OBJ[Object Storage]
      CDN[CDN]
    end

    U --> LP
    U --> LE
    U --> WC
    U --> DB
    A --> AD
    LP --> API
    LE --> API
    WC --> API
    DB --> API
    AD --> API
    API --> PG
    API --> OBJ
    OBJ --> CDN
    WC --> CDN
```

## 14.3 Component Responsibilities

| Component | Responsibility |
|---|---|
| Next.js | Rendering, routing and user experience |
| Learning UI | Tracks, lessons and navigation |
| Canvas Engine | Capture and render strokes |
| Evaluation Engine | Compare user and reference strokes |
| NestJS | Business logic, authorization and persistence |
| PostgreSQL | Durable application data |
| Prisma | ORM, queries and migrations |
| Object storage | Versioned stroke data and media assets |
| CDN | Delivery of static character assets |
| Redis (optional) | Cache, rate limit storage or background job support when justified |

## 14.4 Request Flow — Load Character

```mermaid
sequenceDiagram
    participant U as User
    participant W as Next.js
    participant A as NestJS API
    participant P as PostgreSQL
    participant C as CDN/Object Storage

    U->>W: Open character detail
    W->>A: GET /characters/:id
    A->>P: Query character and readings
    P-->>A: Character metadata
    A-->>W: Character detail + stroke asset metadata
    W->>C: Fetch immutable stroke asset
    C-->>W: Stroke data
    W-->>U: Render character detail and animation controls
```

## 14.5 Request Flow — Submit Practice Result

```mermaid
sequenceDiagram
    participant U as User
    participant C as Canvas Engine
    participant E as Evaluation Engine
    participant W as Next.js
    participant A as NestJS API
    participant P as PostgreSQL

    U->>C: Draw character
    C->>E: Provide normalized strokes
    E-->>C: Evaluation result
    C-->>U: Display feedback
    U->>W: Submit result
    W->>A: POST /practice/attempts
    A->>P: Validate and save attempt
    A->>P: Update progress and review schedule
    P-->>A: Commit transaction
    A-->>W: Saved attempt response
    W-->>U: Show saved status
```

## 14.6 Deployment Topology

```text
                    Internet
                       |
                  HTTPS / CDN
                       |
              +--------+--------+
              |                 |
              v                 v
          Next.js App       Static Assets
              |
              v
          NestJS API
              |
         +----+-----+
         |          |
         v          v
     PostgreSQL  Object Storage
```

Frontend, API, database and asset storage should be independently deployable. Database must not be publicly accessible.

---

# 15. Frontend Architecture

## 15.1 Technology Stack

| Technology | Use |
|---|---|
| Next.js App Router | Application framework |
| React | UI components |
| TypeScript | Type safety |
| Tailwind CSS | Styling |
| shadcn/ui | Reusable UI primitives |
| HTML Canvas API | User drawing and rendering |
| SVG | Reference geometry and stroke visualization |
| TanStack Query | Server state and API caching |
| Zustand | Local practice-session state |
| Zod | Client-side validation |

These are recommendations. The essential requirements are Next.js, TypeScript and Canvas API.

## 15.2 Suggested Frontend Structure

```text
apps/
  web/
    src/
      app/
        (marketing)/
          page.tsx
          about/
        (learning)/
          learn/
          characters/
          practice/
          dashboard/
          review/
        (auth)/
          login/
          register/
        admin/

      components/
        layout/
        navigation/
        character/
        learning/
        practice/
        dashboard/

      features/
        auth/
        learning/
        characters/
        writing/
        progress/
        review/

      canvas/
        engine/
        renderers/
        evaluators/
        geometry/
        hooks/
        types/

      lib/
        api/
        auth/
        utils/

      stores/
        learning.store.ts
        practice.store.ts

      types/
```

## 15.3 Frontend Domain Modules

### Authentication

- Register, login and logout.
- Session state.
- Guest-to-account progress merge.

### Learning

- Track selection.
- Level and lesson navigation.
- Lesson completion state.

### Character

- Character details.
- Readings and meanings.
- Vocabulary and related characters.
- Search and filters.

### Writing

- Canvas lifecycle.
- Pointer input.
- Stroke recording.
- Animation.
- Evaluation.
- Feedback.

### Progress

- Dashboard summaries.
- Character mastery.
- Learning history.
- Review queue.

## 15.4 State Management Rules

Separate state into:

- **Server state:** character metadata, lesson lists, account progress and review queue. Use TanStack Query or an equivalent server-state solution.
- **Session state:** current practice character, current mode, current stroke, undo history and temporary result. Use a local store or component state.
- **Persistent guest state:** local progress and pending synchronization records. Use IndexedDB where the data size and transactional requirements justify it; localStorage may be used for small preferences only.

Do not put every pointer event into global application state. Keep high-frequency drawing data inside the Canvas Engine to avoid unnecessary React renders.

---

# 16. Canvas Writing Engine

## 16.1 Design Goals

The writing engine must:

1. Render the reference character.
2. Animate reference strokes in sequence.
3. Capture user drawing.
4. Separate individual user strokes.
5. Normalize coordinates.
6. Compare user strokes with reference geometry.
7. Evaluate sequence and shape.
8. Provide immediate visual feedback.

The engine must be independent of Japanese and Chinese curriculum logic. It accepts normalized character geometry and does not need to know whether a character belongs to a particular JLPT or HSK level.

## 16.2 Engine Architecture

```text
WritingCanvas
|
+-- CanvasRenderer
|   +-- GridRenderer
|   +-- CharacterRenderer
|   +-- ReferenceStrokeRenderer
|   +-- UserStrokeRenderer
|   +-- FeedbackRenderer
|
+-- InputController
|   +-- PointerDown
|   +-- PointerMove
|   +-- PointerUp
|   +-- PointerCancel
|   +-- Undo
|   +-- Clear
|
+-- StrokeManager
|   +-- StrokeCollector
|   +-- StrokeNormalizer
|   +-- StrokeResampler
|
+-- EvaluationEngine
|   +-- StrokeCountValidator
|   +-- StrokeOrderValidator
|   +-- DirectionValidator
|   +-- EndpointMatcher
|   +-- ShapeMatcher
|   +-- ScoreCalculator
|
+-- PracticeSession
    +-- SessionState
    +-- CurrentCharacter
    +-- CurrentStroke
    +-- Result
```

## 16.3 Canvas Layering

```text
Layer 5: Feedback
         - Success and error indicators

Layer 4: Active User Stroke
         - Current pointer path

Layer 3: Completed User Strokes
         - Previously drawn strokes

Layer 2: Reference Character
         - Optional faint outline or guide

Layer 1: Grid
         - Square background and guidelines
```

Implementation may use multiple Canvas elements or one canvas with separately managed rendering layers. Choose the simpler approach initially and profile before adding layers.

## 16.4 Input Capture

Use Pointer Events rather than separate mouse and touch event implementations.

```typescript
export interface PointerSample {
  x: number;
  y: number;
  timestamp: number;
  pressure?: number;
}

export interface UserStroke {
  id: string;
  points: PointerSample[];
  startedAt: number;
  endedAt: number;
}
```

Important implementation details:

- Use `setPointerCapture()` during an active stroke.
- Handle `pointercancel` and lost pointer capture.
- Use `touch-action: none` on the active drawing surface, not globally on the page.
- Use `ResizeObserver` to detect canvas dimension changes.
- Account for device pixel ratio while drawing.
- Store normalized points, not screen pixels.
- Use `requestAnimationFrame` for rendering.
- Do not send every pointer movement to the server.
- Do not make pressure mandatory.

## 16.5 Coordinate Normalization

Use a normalized coordinate space from 0 to 1.

```typescript
export interface NormalizedPoint {
  x: number; // 0..1
  y: number; // 0..1
}

export function normalizePoint(
  clientX: number,
  clientY: number,
  rect: DOMRect,
): NormalizedPoint {
  return {
    x: Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)),
    y: Math.min(1, Math.max(0, (clientY - rect.top) / rect.height)),
  };
}
```

The actual implementation should also reject invalid zero-size rectangles and decide whether to clamp or flag points outside the canvas.

All character assets must declare their coordinate system. Conversion between source coordinates and normalized coordinates must happen in a tested adapter.

## 16.6 Stroke Collection

A user stroke starts on `pointerdown`, collects samples on `pointermove`, and completes on `pointerup`.

A stroke should not be added if it contains too few meaningful points. The input controller should distinguish a tap from a genuine drawing gesture.

The engine should support:

- Undo last completed stroke.
- Clear all user strokes.
- Redo only if product scope justifies it.
- Replay reference animation.
- Pause and resume animation.
- Switch between Trace and Freehand modes.

## 16.7 Writing Modes

### Mode A — Animation

Purpose: Show the expected writing sequence.

Behavior:

1. Display the character or its outline.
2. Animate one stroke at a time.
3. Display the stroke number.
4. Continue through the full sequence.
5. Allow pause, replay and speed change.

### Mode B — Trace

Purpose: Introduce the path and shape.

Behavior:

- Display a faint reference outline or centerline.
- Let the learner draw over the guide.
- Compare the current user stroke with the expected reference stroke.
- Show a gentle hint when the path diverges significantly.

### Mode C — Freehand

Purpose: Test recall.

Behavior:

- Hide the reference outline.
- Display the writing grid.
- Record separate user strokes.
- Evaluate on submission.
- Reveal the reference and feedback after evaluation.

## 16.8 Stroke Data Format

The internal format must be independent of the source dataset.

```typescript
export type ScriptVariant =
  | "JAPANESE_KANJI"
  | "CHINESE_SIMPLIFIED"
  | "CHINESE_TRADITIONAL";

export interface CharacterStrokeData {
  characterId: string;
  scriptVariant: ScriptVariant;
  writingStandard: string;
  datasetVersion: string;
  coordinateSystem: {
    width: number;
    height: number;
  };
  strokeCount: number;
  strokes: ReferenceStroke[];
}

export interface ReferenceStroke {
  index: number;
  outlinePath?: string;
  centerline: NormalizedPoint[];
  startAnchor: NormalizedPoint;
  endAnchor: NormalizedPoint;
  directionVerified: boolean;
  qualityStatus: "VERIFIED" | "REVIEWED" | "UNVERIFIED";
}
```

The `centerline` is the reference trajectory used for directional evaluation. Some source datasets provide stroke outlines but not explicit centerlines. Any derived trajectory must be validated. An unverified approximation must not be presented as authoritative stroke direction.

---

# 17. Stroke Evaluation Algorithm

## 17.1 Evaluation Principles

The MVP evaluates drawing geometry against reference stroke data. It does not use an AI model.

| Dimension | Description |
|---|---|
| Stroke count | Number of user strokes compared with reference count |
| Stroke order | Whether strokes were entered in the expected sequence |
| Stroke direction | Whether the trajectory proceeds in the expected direction |
| Start point | Similarity of stroke starting location |
| End point | Similarity of stroke ending location |
| Shape similarity | Similarity of user and reference trajectory |
| Coverage | How much of the expected path was followed |

## 17.2 Evaluation Pipeline

```mermaid
flowchart TD
    A[Pointer Input] --> B[Capture User Points]
    B --> C[Normalize Coordinates]
    C --> D[Clean Noisy Samples]
    D --> E[Resample Trajectory]
    E --> F[Match Expected Stroke]
    F --> G[Calculate Geometric Metrics]
    G --> H[Apply Order and Direction Rules]
    H --> I[Calculate Result]
    I --> J[Generate Feedback]
    J --> K[Render Result]
```

## 17.3 Step 1 — Capture

Collect raw pointer samples in memory for the current attempt.

```typescript
const userStrokes: UserStroke[] = [];
```

## 17.4 Step 2 — Normalize

Transform the captured coordinates into the same normalized coordinate system as the reference data.

## 17.5 Step 3 — Clean

Remove redundant consecutive points when the distance is below a configurable threshold. Avoid removing meaningful corners or bends.

## 17.6 Step 4 — Resample

Resample reference and user trajectories at approximately equal arc-length intervals.

An initial implementation may use 32–64 points per stroke, configurable by character complexity and evaluation profile. This is a tuning parameter, not a fixed correctness rule.

## 17.7 Step 5 — Compare Geometry

Candidate techniques:

- Start and end point distance.
- Direction vector similarity.
- Normalized path length ratio.
- Dynamic Time Warping (DTW).
- Discrete Fréchet distance.
- Coverage of the reference centerline.

Do not rely exclusively on pixel-for-pixel image comparison. It is sensitive to rendering, anti-aliasing, stroke width and screen dimensions.

## 17.8 Step 6 — Validate Stroke Order

The expected stroke sequence is a hard correctness condition.

Example:

```text
Expected: 1 -> 2 -> 3 -> 4
User:     1 -> 3 -> 2 -> 4

Result: incorrect stroke order
```

The evaluator should identify the first unexpected stroke and show the expected next stroke. For a beginner experience, provide a helpful hint rather than only a failure label.

## 17.9 Step 7 — Calculate Scores

Proposed starting profile:

| Metric | Weight |
|---|---:|
| Trajectory similarity | 35% |
| Starting and ending positions | 25% |
| Direction similarity | 20% |
| Length similarity | 10% |
| Path coverage | 10% |
| Total | 100% |

Stroke order is a hard gate, not merely another weighted metric.

If direction metadata is not verified, exclude that component and renormalize the remaining weights. Do not penalize a user for missing or unreliable reference metadata.

Initial pass threshold: 70/100. This is a configurable hypothesis. It must be calibrated using real drawing samples from mouse, touch and stylus devices.

## 17.10 Step 8 — Feedback

```typescript
export type StrokeErrorCode =
  | "WRONG_ORDER"
  | "WRONG_DIRECTION"
  | "START_POINT_MISMATCH"
  | "END_POINT_MISMATCH"
  | "SHAPE_MISMATCH"
  | "STROKE_TOO_SHORT"
  | "STROKE_TOO_LONG"
  | "INSUFFICIENT_COVERAGE";

export interface StrokeEvaluation {
  strokeIndex: number;
  passed: boolean;
  score: number;
  errors: StrokeErrorCode[];
  metrics: {
    startDistance?: number;
    endDistance?: number;
    trajectoryDistance?: number;
    directionSimilarity?: number;
    lengthRatio?: number;
    coverage?: number;
  };
}
```

Example feedback:

```json
{
  "strokeIndex": 2,
  "passed": false,
  "score": 58,
  "errors": [
    "END_POINT_MISMATCH",
    "SHAPE_MISMATCH"
  ],
  "feedback": "The stroke is close, but its ending position needs improvement."
}
```

## 17.11 Evaluation Result Example

```text
Reference character: 4 strokes

Stroke 1: PASS
Stroke 2: FAIL - WRONG_DIRECTION
Stroke 3: PASS
Stroke 4: FAIL - SHAPE_MISMATCH

Overall: NEEDS_IMPROVEMENT
```

## 17.12 Evaluation Location

Run the MVP evaluation in the browser.

Advantages:

- Immediate feedback.
- Less API traffic.
- No need to upload every drawing point.
- Lower server computation.
- Better interaction on mobile devices.

Trade-off: client-side evaluation is not tamper-proof. It is suitable for personal learning progress, not competitive rankings or certified examinations. The server should validate the shape and bounds of submitted summaries but cannot independently prove the exact drawing if raw strokes are not transmitted.

## 17.13 Evaluation Calibration Plan

Before public launch:

1. Build a sample set of reference characters covering simple and complex stroke structures.
2. Collect test attempts drawn with mouse, finger and stylus.
3. Include different writing speeds and sizes.
4. Compare algorithm feedback with human review.
5. Tune thresholds per metric or character class.
6. Track false positives and false negatives.
7. Exclude unreliable stroke data from strict evaluation.
8. Keep algorithm version in every saved attempt.

---

# 18. Backend Architecture

## 18.1 Technology Stack

| Technology | Responsibility |
|---|---|
| NestJS | Backend framework |
| TypeScript | Programming language |
| Prisma | ORM and migrations |
| PostgreSQL | Persistent database |
| REST | API communication |
| Cookie session or JWT strategy | Authentication |
| Argon2id | Password hashing |
| Pino or equivalent | Structured logging |
| OpenAPI / Swagger | API documentation |

For a browser-first public app, secure HttpOnly cookies with server-managed sessions or a carefully implemented refresh-token flow are preferable to storing long-lived access tokens in localStorage.

## 18.2 NestJS Module Structure

```text
apps/api/src/
|
+-- app.module.ts
|
+-- common/
|   +-- guards/
|   +-- decorators/
|   +-- filters/
|   +-- interceptors/
|   +-- pipes/
|   +-- dto/
|   +-- errors/
|
+-- auth/
+-- users/
+-- languages/
+-- learning-tracks/
+-- levels/
+-- lessons/
+-- characters/
+-- stroke-data/
+-- practice/
+-- progress/
+-- review/
+-- vocabulary/
+-- admin/
+-- analytics/
+-- prisma/
```

## 18.3 Module Responsibilities

### AuthModule

- Registration.
- Login.
- Logout.
- Session/token refresh.
- Authentication guard.
- Password reset in a later release.

### UsersModule

- User profiles.
- User settings.
- Preferred language and script settings.

### LanguagesModule

- Japanese and Chinese metadata.
- Script metadata.

### LearningTracksModule

- Learning paths.
- Curriculum versions.
- Level management.

### LessonsModule

- Units and lessons.
- Lesson-character relationships.
- Completion state.

### CharactersModule

- Character details.
- Reading and meaning data.
- Search and filters.
- Related character relationships.

### StrokeDataModule

- Stroke asset metadata.
- Dataset versions.
- Source and licensing metadata.
- Data validation and publication.

### PracticeModule

- Attempt ingestion.
- Validation and idempotency.
- Practice history.
- Result summaries.

### ProgressModule

- Character mastery.
- Lesson progress.
- Track progress.
- Dashboard summaries.

### ReviewModule

- Review schedules.
- Due-character lists.
- Review outcomes.

### AdminModule

- Content management.
- Imports.
- Publishing workflows.
- Role-protected administrative endpoints.

## 18.4 Backend Layering

Within each module, use a clear separation:

```text
characters/
  characters.module.ts
  characters.controller.ts
  characters.service.ts
  repositories/
    characters.repository.ts
  dto/
    list-characters.query.ts
    character-response.dto.ts
  mappers/
    character.mapper.ts
```

Controllers handle transport and validation. Services implement business rules. Repositories encapsulate persistence queries where this improves testability. Avoid creating unnecessary abstraction layers for trivial modules.

---

# 19. Data Model and ERD

## 19.1 Database Principles

1. Use UUID primary keys for application entities.
2. Use foreign keys for relational integrity.
3. Use unique constraints for logical character identity.
4. Separate character metadata from stroke geometry assets.
5. Store data-source and license information.
6. Version published stroke data.
7. Keep historical attempt results stable when reference data changes.
8. Use JSONB for flexible diagnostics and asset metadata, not as a substitute for core relational columns.
9. Store timestamps in UTC.
10. Index real access patterns and verify with query plans.

## 19.2 Core Tables

### users

| Column | Type | Notes |
|---|---|---|
| id | UUID PK | User identifier |
| email | VARCHAR UNIQUE | Normalized email |
| password_hash | TEXT | Argon2id hash; never plaintext |
| display_name | VARCHAR | Public display name |
| role | ENUM | USER or ADMIN |
| status | ENUM | ACTIVE, DISABLED, etc. |
| created_at | TIMESTAMPTZ | Creation time |
| updated_at | TIMESTAMPTZ | Update time |

### languages

| Column | Type | Notes |
|---|---|---|
| id | UUID PK | Identifier |
| code | VARCHAR UNIQUE | `ja`, `zh` |
| name | VARCHAR | Japanese, Chinese |

### learning_tracks

| Column | Type | Notes |
|---|---|---|
| id | UUID PK | Identifier |
| language_id | UUID FK | Language |
| code | VARCHAR | `ja-jlpt`, `zh-hsk`, `zh-general` |
| name | VARCHAR | Display name |
| curriculum_version | VARCHAR | Curriculum edition |
| description | TEXT | Optional description |
| status | ENUM | DRAFT, PUBLISHED, ARCHIVED |

### learning_levels

| Column | Type | Notes |
|---|---|---|
| id | UUID PK | Identifier |
| track_id | UUID FK | Parent track |
| code | VARCHAR | N5, N4, BEGINNER, etc. |
| name | VARCHAR | Display name |
| sort_order | INTEGER | Ordering |
| description | TEXT | Optional |

### lessons

| Column | Type | Notes |
|---|---|---|
| id | UUID PK | Identifier |
| level_id | UUID FK | Parent level |
| title | VARCHAR | Lesson title |
| description | TEXT | Optional |
| sort_order | INTEGER | Ordering |
| estimated_minutes | INTEGER | Estimate |
| status | ENUM | DRAFT, PUBLISHED, ARCHIVED |
| created_at | TIMESTAMPTZ | Creation time |
| updated_at | TIMESTAMPTZ | Update time |

### characters

| Column | Type | Notes |
|---|---|---|
| id | UUID PK | Internal identifier |
| glyph | TEXT | Display glyph |
| unicode_sequence | VARCHAR | Code point sequence |
| language_code | VARCHAR | `ja` or `zh` |
| script_variant | ENUM | Japanese Kanji / Simplified / Traditional |
| meaning_summary | TEXT | Short meaning |
| radical | VARCHAR NULL | Radical representation |
| stroke_count | INTEGER | Expected stroke count for applicable standard |
| created_at | TIMESTAMPTZ | Creation time |
| updated_at | TIMESTAMPTZ | Update time |

Recommended logical uniqueness:

```text
UNIQUE(language_code, script_variant, unicode_sequence)
```

Do not assume one Unicode glyph means one linguistic character record. A Japanese and Chinese record may share a Unicode code point but require different meanings, readings, curriculum mappings or writing-standard assets.

### character_readings

| Column | Type | Notes |
|---|---|---|
| id | UUID PK | Identifier |
| character_id | UUID FK | Character |
| reading_type | ENUM | ONYOMI, KUNYOMI, PINYIN, ZHUYIN, OTHER |
| reading | VARCHAR | Reading text |
| sort_order | INTEGER | Display order |
| notes | TEXT NULL | Usage notes |

### character_meanings

Optional normalized table if each character needs multiple meanings and language-specific glosses.

| Column | Type | Notes |
|---|---|---|
| id | UUID PK | Identifier |
| character_id | UUID FK | Character |
| meaning | TEXT | Meaning/gloss |
| language | VARCHAR | Gloss language, e.g. en or vi |
| sort_order | INTEGER | Display order |

### dataset_sources

| Column | Type | Notes |
|---|---|---|
| id | UUID PK | Identifier |
| name | VARCHAR | Dataset/source name |
| source_url | TEXT | Source URL |
| license_name | VARCHAR | License identifier/name |
| license_url | TEXT | License text URL |
| copyright_notice | TEXT | Required attribution |
| version | VARCHAR | Source version |
| imported_at | TIMESTAMPTZ | Import time |

### character_stroke_sets

| Column | Type | Notes |
|---|---|---|
| id | UUID PK | Identifier |
| character_id | UUID FK | Character |
| source_id | UUID FK | Dataset source |
| writing_standard | VARCHAR | Standard or locale identifier |
| dataset_version | VARCHAR | Version identifier |
| stroke_count | INTEGER | Stroke count in this asset |
| coordinate_system | JSONB | Source geometry dimensions |
| asset_key | TEXT | Immutable object key |
| checksum | VARCHAR | Integrity check |
| direction_verified | BOOLEAN | Direction metadata reliability |
| quality_status | ENUM | UNVERIFIED, REVIEWED, VERIFIED, REJECTED |
| created_at | TIMESTAMPTZ | Import time |

### lesson_characters

| Column | Type | Notes |
|---|---|---|
| id | UUID PK | Identifier |
| lesson_id | UUID FK | Lesson |
| character_id | UUID FK | Character |
| sort_order | INTEGER | Order in lesson |
| is_required | BOOLEAN | Required or supplementary |

### user_enrollments

| Column | Type | Notes |
|---|---|---|
| id | UUID PK | Identifier |
| user_id | UUID FK | User |
| track_id | UUID FK | Track |
| level_id | UUID FK | Selected level |
| started_at | TIMESTAMPTZ | Start time |
| last_accessed_at | TIMESTAMPTZ | Last visit |
| status | ENUM | ACTIVE, PAUSED, COMPLETED |

### user_character_progress

| Column | Type | Notes |
|---|---|---|
| id | UUID PK | Identifier |
| user_id | UUID FK | User |
| character_id | UUID FK | Character |
| status | ENUM | NEW, LEARNING, REVIEW, MASTERED |
| practice_count | INTEGER | Attempts |
| successful_count | INTEGER | Successful attempts |
| mastery_score | DECIMAL | Derived metric |
| last_practiced_at | TIMESTAMPTZ | Last attempt |
| updated_at | TIMESTAMPTZ | Last update |

Unique constraint:

```text
UNIQUE(user_id, character_id)
```

### writing_attempts

| Column | Type | Notes |
|---|---|---|
| id | UUID PK | Identifier |
| user_id | UUID FK | User |
| character_id | UUID FK | Character |
| lesson_id | UUID NULL FK | Optional lesson context |
| attempt_mode | ENUM | TRACE, FREEHAND, REVIEW |
| dataset_version | VARCHAR | Reference asset version |
| algorithm_version | VARCHAR | Evaluator version |
| total_strokes | INTEGER | Reference or submitted count |
| passed_strokes | INTEGER | Passed strokes |
| mistake_count | INTEGER | Error count |
| overall_score | DECIMAL | Score |
| result | ENUM | PASSED, NEEDS_IMPROVEMENT, INCOMPLETE |
| duration_ms | INTEGER | Attempt duration |
| idempotency_key | VARCHAR | Client-generated request key |
| created_at | TIMESTAMPTZ | Submission time |

Unique constraint:

```text
UNIQUE(user_id, idempotency_key)
```

### writing_attempt_strokes

| Column | Type | Notes |
|---|---|---|
| id | UUID PK | Identifier |
| attempt_id | UUID FK | Parent attempt |
| stroke_index | INTEGER | Zero- or one-based convention; choose one globally |
| score | DECIMAL | Per-stroke score |
| passed | BOOLEAN | Result |
| error_codes | JSONB | Error codes |
| metrics | JSONB | Diagnostic metrics |

### review_schedules

| Column | Type | Notes |
|---|---|---|
| id | UUID PK | Identifier |
| user_id | UUID FK | User |
| character_id | UUID FK | Character |
| next_review_at | TIMESTAMPTZ | Due time |
| interval_days | INTEGER | Current interval |
| ease_factor | DECIMAL | Scheduling parameter |
| repetition_count | INTEGER | Successful repetitions |
| lapse_count | INTEGER | Failed reviews |
| updated_at | TIMESTAMPTZ | Last update |

Unique constraint:

```text
UNIQUE(user_id, character_id)
```

### curriculum_character_mappings

Recommended normalized mapping table so a character can belong to multiple curriculum standards.

| Column | Type | Notes |
|---|---|---|
| id | UUID PK | Identifier |
| character_id | UUID FK | Character |
| track_id | UUID FK | Curriculum track |
| level_id | UUID FK | Level |
| curriculum_version | VARCHAR | Curriculum edition |
| classification | VARCHAR | Required, supplementary, etc. |

## 19.3 Relationships

- A language has many learning tracks.
- A track has many levels.
- A level has many lessons.
- A lesson has many characters through `lesson_characters`.
- A character has many readings and meanings.
- A character has one or more versioned stroke sets.
- A dataset source provides one or more stroke sets.
- A user has enrollments, character progress, writing attempts and review schedules.
- A writing attempt has multiple stroke-level results.
- A character can appear in several curriculum mappings.

## 19.4 ERD

```mermaid
erDiagram
    USERS ||--o{ USER_ENROLLMENTS : has
    USERS ||--o{ USER_CHARACTER_PROGRESS : tracks
    USERS ||--o{ WRITING_ATTEMPTS : creates
    USERS ||--o{ REVIEW_SCHEDULES : receives

    LANGUAGES ||--o{ LEARNING_TRACKS : supports
    LEARNING_TRACKS ||--o{ LEARNING_LEVELS : contains
    LEARNING_LEVELS ||--o{ LESSONS : contains

    LESSONS ||--o{ LESSON_CHARACTERS : includes
    CHARACTERS ||--o{ LESSON_CHARACTERS : appears_in

    CHARACTERS ||--o{ CHARACTER_READINGS : has
    CHARACTERS ||--o{ CHARACTER_MEANINGS : has
    CHARACTERS ||--o{ CHARACTER_STROKE_SETS : has
    DATASET_SOURCES ||--o{ CHARACTER_STROKE_SETS : provides

    CHARACTERS ||--o{ CURRICULUM_CHARACTER_MAPPINGS : mapped_to
    LEARNING_TRACKS ||--o{ CURRICULUM_CHARACTER_MAPPINGS : includes
    LEARNING_LEVELS ||--o{ CURRICULUM_CHARACTER_MAPPINGS : classifies

    CHARACTERS ||--o{ USER_CHARACTER_PROGRESS : tracked_by
    CHARACTERS ||--o{ WRITING_ATTEMPTS : practiced_in
    CHARACTERS ||--o{ REVIEW_SCHEDULES : scheduled_for
    WRITING_ATTEMPTS ||--o{ WRITING_ATTEMPT_STROKES : contains

    USERS {
      uuid id PK
      string email
      string password_hash
      string display_name
    }
    LANGUAGES {
      uuid id PK
      string code
      string name
    }
    LEARNING_TRACKS {
      uuid id PK
      uuid language_id FK
      string code
      string curriculum_version
    }
    LEARNING_LEVELS {
      uuid id PK
      uuid track_id FK
      string code
    }
    LESSONS {
      uuid id PK
      uuid level_id FK
      string title
      int sort_order
    }
    CHARACTERS {
      uuid id PK
      string glyph
      string language_code
      string script_variant
      string unicode_sequence
      int stroke_count
    }
    CHARACTER_READINGS {
      uuid id PK
      uuid character_id FK
      string reading
      string reading_type
    }
    CHARACTER_STROKE_SETS {
      uuid id PK
      uuid character_id FK
      uuid source_id FK
      string dataset_version
      string asset_key
    }
    DATASET_SOURCES {
      uuid id PK
      string name
      string license_name
      string version
    }
    LESSON_CHARACTERS {
      uuid id PK
      uuid lesson_id FK
      uuid character_id FK
      int sort_order
    }
    USER_CHARACTER_PROGRESS {
      uuid id PK
      uuid user_id FK
      uuid character_id FK
      decimal mastery_score
    }
    WRITING_ATTEMPTS {
      uuid id PK
      uuid user_id FK
      uuid character_id FK
      decimal overall_score
      string result
    }
    WRITING_ATTEMPT_STROKES {
      uuid id PK
      uuid attempt_id FK
      int stroke_index
      decimal score
      boolean passed
    }
    REVIEW_SCHEDULES {
      uuid id PK
      uuid user_id FK
      uuid character_id FK
      datetime next_review_at
    }
    USER_ENROLLMENTS {
      uuid id PK
      uuid user_id FK
      uuid track_id FK
      uuid level_id FK
    }
    CURRICULUM_CHARACTER_MAPPINGS {
      uuid id PK
      uuid character_id FK
      uuid track_id FK
      uuid level_id FK
    }
```

## 19.5 Index Strategy

| Table | Index |
|---|---|
| users | UNIQUE(email) |
| characters | UNIQUE(language_code, script_variant, unicode_sequence) |
| characters | (language_code, script_variant) |
| character_readings | (character_id, reading_type) |
| lessons | (level_id, sort_order) |
| lesson_characters | UNIQUE(lesson_id, character_id) and (lesson_id, sort_order) |
| user_character_progress | UNIQUE(user_id, character_id) |
| writing_attempts | (user_id, created_at DESC) |
| writing_attempts | UNIQUE(user_id, idempotency_key) |
| review_schedules | (user_id, next_review_at) |
| character_stroke_sets | (character_id, dataset_version) |
| curriculum_character_mappings | (track_id, level_id, character_id) |

Run `EXPLAIN ANALYZE` against real queries before adding more indexes. Avoid indexing every column by default.

---

# 20. API Design and Contracts

## 20.1 API Conventions

Base URL:

```text
/api/v1
```

Conventions:

- JSON request and response bodies.
- UUID identifiers.
- ISO-8601 UTC timestamps.
- DTO validation at API boundaries.
- Consistent errors.
- Cursor pagination for larger lists.
- Authentication for personal resources.
- Rate limiting for authentication, search and write-heavy endpoints.
- OpenAPI documentation generated from DTOs.

### Standard Success Response

```json
{
  "data": {},
  "meta": {}
}
```

### Standard Error Response

```json
{
  "statusCode": 400,
  "code": "VALIDATION_ERROR",
  "message": "Invalid request",
  "details": [
    {
      "field": "characterId",
      "message": "characterId must be a valid UUID"
    }
  ],
  "timestamp": "2026-12-12T04:00:00.000Z",
  "path": "/api/v1/practice/attempts"
}
```

## 20.2 Authentication APIs

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| POST | `/auth/register` | Public | Create account |
| POST | `/auth/login` | Public | Authenticate |
| POST | `/auth/refresh` | Cookie/session | Refresh session |
| POST | `/auth/logout` | Authenticated | End session |
| GET | `/users/me` | Authenticated | Current profile |
| PATCH | `/users/me` | Authenticated | Update profile |

### Register Request

```json
{
  "email": "learner@example.com",
  "password": "ExamplePassword123!",
  "displayName": "Learner"
}
```

### Register Response

```json
{
  "data": {
    "user": {
      "id": "UUID",
      "email": "learner@example.com",
      "displayName": "Learner"
    }
  }
}
```

Do not return password hashes. Apply password policy, email normalization and abuse protection.

## 20.3 Learning Track APIs

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/tracks` | List tracks |
| GET | `/tracks/:id` | Track detail |
| GET | `/tracks/:id/levels` | List levels |
| GET | `/levels/:id/lessons` | List lessons |
| GET | `/lessons/:id` | Lesson detail |
| POST | `/lessons/:id/complete` | Mark lesson complete |

Example request:

```http
GET /api/v1/tracks?language=ja
```

Example response:

```json
{
  "data": [
    {
      "id": "TRACK_ID",
      "code": "ja-jlpt",
      "name": "Japanese Kanji",
      "language": "ja",
      "levels": [
        { "code": "N5", "name": "Beginner" },
        { "code": "N4", "name": "Elementary" }
      ]
    }
  ]
}
```

## 20.4 Character APIs

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/characters` | Search/filter characters |
| GET | `/characters/:id` | Character detail |
| GET | `/characters/:id/stroke-data` | Stroke asset metadata |
| GET | `/characters/:id/vocabulary` | Related vocabulary |
| GET | `/characters/:id/related` | Related characters |

Example:

```http
GET /api/v1/characters?language=ja&level=N5&limit=20
```

Example response:

```json
{
  "data": [
    {
      "id": "CHARACTER_ID",
      "glyph": "日",
      "language": "ja",
      "scriptVariant": "JAPANESE_KANJI",
      "strokeCount": 4,
      "meanings": ["sun", "day"],
      "readings": {
        "onyomi": ["ニチ", "ジツ"],
        "kunyomi": ["ひ", "か"]
      }
    }
  ],
  "page": {
    "nextCursor": null
  }
}
```

The example readings and meanings are illustrative and must be reviewed against the production content source.

## 20.5 Stroke Data API

```http
GET /api/v1/characters/:id/stroke-data
```

Example response:

```json
{
  "data": {
    "characterId": "CHARACTER_ID",
    "scriptVariant": "JAPANESE_KANJI",
    "writingStandard": "JAPANESE_STANDARD",
    "datasetVersion": "2026.01",
    "strokeCount": 4,
    "directionVerified": true,
    "qualityStatus": "VERIFIED",
    "coordinateSystem": {
      "width": 109,
      "height": 109
    },
    "assetUrl": "https://cdn.example.com/strokes/character-data.json",
    "checksum": "sha256:example"
  }
}
```

The URL and checksum above are placeholders. The asset should be immutable and cacheable. Do not expose private bucket URLs or long-lived credentials.

## 20.6 Practice APIs

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| POST | `/practice/attempts` | Optional for guest; required for sync | Save attempt |
| GET | `/practice/attempts` | Required | Attempt history |
| GET | `/practice/attempts/:id` | Required | Attempt details |
| GET | `/practice/characters/:id/history` | Required | Character history |

### Create Attempt Request

```http
POST /api/v1/practice/attempts
Idempotency-Key: 7e1a2de9-6f2f-48d5-8e2a-123456789abc
```

```json
{
  "idempotencyKey": "7e1a2de9-6f2f-48d5-8e2a-123456789abc",
  "characterId": "CHARACTER_ID",
  "lessonId": "LESSON_ID",
  "mode": "FREEHAND",
  "datasetVersion": "2026.01",
  "algorithmVersion": "stroke-eval-1.0.0",
  "totalStrokes": 4,
  "passedStrokes": 3,
  "mistakeCount": 1,
  "overallScore": 86,
  "durationMs": 12000,
  "result": "NEEDS_IMPROVEMENT",
  "strokeResults": [
    {
      "strokeIndex": 0,
      "score": 100,
      "passed": true,
      "errors": []
    },
    {
      "strokeIndex": 1,
      "score": 100,
      "passed": true,
      "errors": []
    },
    {
      "strokeIndex": 2,
      "score": 58,
      "passed": false,
      "errors": ["END_POINT_MISMATCH"]
    },
    {
      "strokeIndex": 3,
      "score": 100,
      "passed": true,
      "errors": []
    }
  ]
}
```

### Create Attempt Response

```json
{
  "data": {
    "id": "ATTEMPT_ID",
    "result": "NEEDS_IMPROVEMENT",
    "overallScore": 86,
    "saved": true
  }
}
```

Server validation:

- Authenticated user ID comes from the session, never from the request body.
- Character and optional lesson must exist and be published.
- Attempt mode must be allowed.
- Numeric values must be within valid ranges.
- Stroke indexes must be unique and within expected bounds.
- Submitted dataset version must be known or explicitly accepted as historical.
- Result must be consistent with the API contract.
- Request must be idempotent.
- The server should not trust client input for privileged rewards or rankings.

The MVP stores summaries and stroke diagnostics, not raw pointer trajectories by default.

## 20.7 Progress APIs

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/progress/summary` | Dashboard summary |
| GET | `/progress/tracks/:id` | Track progress |
| GET | `/progress/characters` | Character progress |
| GET | `/progress/lessons` | Lesson completion |
| POST | `/progress/sync` | Import guest progress |

Example:

```http
GET /api/v1/progress/summary
```

```json
{
  "data": {
    "japanese": {
      "completedLessons": 4,
      "totalLessons": 20,
      "charactersLearning": 12,
      "charactersMastered": 20
    },
    "chinese": {
      "completedLessons": 2,
      "totalLessons": 15,
      "charactersLearning": 8,
      "charactersMastered": 10
    },
    "reviewDue": 12
  }
}
```

## 20.8 Review APIs

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/review/due` | Due characters |
| POST | `/review/complete` | Submit review result |
| GET | `/review/stats` | Review statistics |

Example:

```http
GET /api/v1/review/due?limit=20
```

Response should include character summary, due time, current interval and a suggested action. Do not reveal another user's review data.

## 20.9 Admin APIs

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/admin/characters` | Create character |
| PATCH | `/admin/characters/:id` | Update character |
| POST | `/admin/lessons` | Create lesson |
| PATCH | `/admin/lessons/:id` | Update lesson |
| POST | `/admin/stroke-data/import` | Import stroke dataset |
| POST | `/admin/stroke-data/:id/validate` | Validate asset |
| POST | `/admin/stroke-data/:id/publish` | Publish immutable version |

All admin endpoints require role-based authorization and audit logging.

## 20.10 API Pagination

Use cursor pagination for character search, attempts and review queues.

Example:

```http
GET /api/v1/characters?limit=20&cursor=opaque-cursor
```

Response:

```json
{
  "data": [],
  "page": {
    "limit": 20,
    "nextCursor": "opaque-cursor-or-null"
  }
}
```

## 20.11 API Versioning and Compatibility

- Prefix routes with `/api/v1`.
- Add fields compatibly where possible.
- Avoid changing the meaning of existing fields.
- Deprecate fields before removing them.
- Keep OpenAPI schema in source control.
- Generate or validate frontend API types from the schema when practical.

---

# 21. Data Ingestion, Provenance and Licensing

Character content and stroke assets are foundational dependencies. Poor source data will undermine the writing engine even if the algorithm is well implemented.

## 21.1 Data Categories

- Character glyphs and Unicode sequences.
- Japanese readings and meanings.
- Chinese Pinyin and meanings.
- Radicals and stroke counts.
- Stroke outlines or centerlines.
- Example vocabulary.
- Example sentences.
- Curriculum mappings.

## 21.2 Data Source Requirements

Before importing any source, record:

- Dataset name.
- Source URL.
- Version or release date.
- License name and URL.
- Attribution text.
- Redistribution conditions.
- Whether derivative data is permitted.
- Whether commercial use is permitted if monetization is planned.
- Whether share-alike requirements apply.
- Import date and transformation version.

Do not assume that data available online is free to redistribute. Legal review is required before publishing the resulting dataset. A dataset's code license may differ from its data or asset license.

## 21.3 Import Pipeline

```mermaid
flowchart TD
    A[Acquire Approved Source] --> B[Record License and Provenance]
    B --> C[Parse Source Format]
    C --> D[Normalize Character Identity]
    D --> E[Normalize Coordinate System]
    E --> F[Validate Stroke Count and Geometry]
    F --> G[Validate Direction Metadata]
    G --> H[Generate Preview Assets]
    H --> I[Editorial Review]
    I --> J{Approved?}
    J -->|Yes| K[Publish Immutable Version]
    J -->|No| L[Reject or Repair]
```

## 21.4 Data Quality Checks

- Unicode sequence is valid.
- Character language and script variant are present.
- Asset stroke count matches character metadata for the specified standard.
- Every stroke has valid geometry.
- Coordinates are within declared bounds or are explicitly normalized.
- No empty or malformed path exists.
- Direction metadata has a confidence/verification status.
- Asset can be rendered in the preview tool.
- Source and license metadata are complete.
- Character glyph and asset identity match.

## 21.5 Data Versioning

Published assets should be immutable:

```text
/strokes/{scriptVariant}/{characterId}/{datasetVersion}/{checksum}.json
```

A corrected asset creates a new version. Historical attempts retain the dataset version and evaluator version they used.

## 21.6 Editorial Review

At least one validation pass should be performed before publishing an asset used in strict evaluation. For high-risk or disputed writing standards, require a second reviewer or an explicit standard label.

---

# 22. Authentication, Authorization and Security

## 22.1 Authentication

MVP capabilities:

- Guest browsing and local progress.
- Registration with email and password.
- Login and logout.
- Secure session handling.
- Session expiration and renewal.

Recommended browser model:

- Use Secure, HttpOnly cookies in production.
- Use SameSite settings appropriate to deployment.
- Add CSRF protection where cookie-based cross-site requests are possible.
- Avoid storing long-lived bearer tokens in localStorage.
- Hash passwords with Argon2id.
- Rate-limit login and registration.
- Avoid revealing whether an email exists in account recovery flows.

## 22.2 Authorization

Roles:

```text
USER
ADMIN
```

Rules:

- Public users may read published curriculum and character content.
- Users may read and modify only their own profile and progress.
- Users may submit attempts only for themselves.
- Admins may manage content and data assets.
- Admin access must be checked server-side on every privileged endpoint.

## 22.3 Security Controls

- Input validation with DTOs.
- Output encoding and safe rendering of imported content.
- Parameterized database access through Prisma.
- Rate limiting.
- CORS allowlist.
- Security headers.
- CSRF protection where relevant.
- Secure cookies.
- Password hashing.
- Secrets stored outside source control.
- Dependency scanning.
- Audit logs for content publishing and admin actions.
- Backups and restore tests.
- No public access to the database.

## 22.4 Abuse and Resource Protection

- Limit request body sizes.
- Limit character search frequency.
- Rate-limit authentication endpoints.
- Apply reasonable practice-attempt submission limits.
- Validate uploaded asset sizes and file types.
- Keep raw handwriting data out of the API by default.
- Prevent users from referencing unpublished assets.

## 22.5 Privacy

- Collect only data needed for accounts, progress and product analytics.
- Provide a privacy policy before public launch.
- Provide account deletion and data export processes in accordance with applicable requirements.
- Define retention periods for logs and analytics.
- Do not store raw handwriting recordings unless a later feature has a clear consent and retention policy.

---

# 23. Guest Learning and Progress Synchronization

## 23.1 Guest Storage

Use IndexedDB for structured local progress when necessary. Store a versioned local payload.

Example:

```typescript
export interface GuestProgressRecord {
  schemaVersion: number;
  characterId: string;
  practiceCount: number;
  successfulCount: number;
  bestScore: number;
  lastPracticedAt: string;
  lessonCompleted: boolean;
}
```

Do not treat guest data as authoritative proof of an assessment. It is a learner convenience and may be modified locally.

## 23.2 Sync Flow

1. User signs in.
2. Client reads locally stored guest records.
3. Client displays a merge confirmation.
4. Client sends a bounded batch to `/progress/sync`.
5. Backend validates IDs and payload limits.
6. Backend merges progress with existing records.
7. Backend returns canonical progress.
8. Client marks the local batch as synchronized.

## 23.3 Merge Rules

Suggested deterministic rules:

- `practiceCount`: sum only if records have not previously been synchronized; use client-generated stable record IDs to prevent duplicate import.
- `successfulCount`: same deduplication rule.
- `bestScore`: maximum of existing and imported values.
- `lastPracticedAt`: latest valid timestamp, subject to server bounds.
- `lessonCompleted`: true if either source says completed, subject to current lesson publication state.
- Review schedule: recalculate from server-side policy rather than trusting arbitrary client intervals.

A raw aggregate without unique attempt identifiers cannot be safely summed multiple times. Include client-generated event IDs or sync batch IDs for deduplication.

## 23.4 Offline Behavior

MVP can support a simple offline queue:

- Cache recently opened public character data.
- Persist incomplete progress locally.
- Queue attempt summaries for authenticated users during temporary network loss.
- Retry with idempotency keys.
- Show pending/synced states.

Do not promise full offline support until asset caching and synchronization conflicts are tested.

---

# 24. Progress, Mastery and Spaced Repetition

## 24.1 Separate Progress Concepts

The product should keep these concepts distinct:

- **Viewed:** Character detail opened.
- **Learned:** Learner completed the introduction.
- **Practiced:** At least one writing attempt exists.
- **Needs review:** Learner should revisit the character.
- **Mastered:** Learner meets a defined product threshold over multiple attempts.

A character should not be marked mastered after one successful attempt.

## 24.2 Initial Mastery Rule

Proposed simple rule for MVP:

- At least three completed practice attempts.
- At least two recent passing attempts.
- Average of the last three eligible scores meets a configurable threshold.
- No unresolved stroke-order failure in the latest attempt.

This is a product rule to validate, not a research-validated mastery model. Keep it configurable.

## 24.3 Basic Spaced Repetition

MVP may use a simplified interval model:

| Review outcome | Suggested next interval |
|---|---|
| Failed | Same day or next day |
| Difficult | 1 day |
| Good | 3 days |
| Easy | 7 days |

After successful reviews, increase the interval according to a configurable rule. The algorithm should be versioned so scheduling behavior can change without corrupting prior history.

A future release may adopt a more sophisticated established scheduling algorithm after usability and retention data are available.

## 24.4 Review Prioritization

Prioritize:

1. Overdue characters.
2. Characters with repeated failed attempts.
3. Characters with a low mastery score.
4. Characters not practiced for a long time.

Ensure one language track does not completely crowd out the other in mixed review sessions. Offer language-specific filters.

---

# 25. Observability and Analytics

## 25.1 Application Logs

Use structured logs containing:

- Timestamp.
- Log level.
- Request ID.
- Route and HTTP status.
- Module name.
- Error code.
- Latency.

Do not log passwords, session tokens, full email contents, or raw handwriting traces.

## 25.2 Metrics

Track:

- API request count and latency.
- API error rate.
- Database query duration.
- Character asset fetch failures.
- Canvas initialization failures.
- Evaluation execution time.
- Practice save failures.
- Guest sync failures.
- Review completion rates.

## 25.3 Product Analytics

Track funnel steps:

```text
Landing Visit
  -> Language Selected
  -> Track Opened
  -> Lesson Started
  -> Character Opened
  -> Writing Started
  -> Attempt Submitted
  -> Lesson Completed
  -> Return Visit
```

Use pseudonymous analytics IDs where possible and provide appropriate notice/consent based on applicable privacy requirements.

## 25.4 Error Reporting

Use an error-reporting service or equivalent tooling for:

- Frontend exceptions.
- API exceptions.
- Failed asset loads.
- Canvas errors.
- Unexpected evaluation inputs.

Scrub personal data from error payloads.

---

# 26. Performance and Scalability

## 26.1 Frontend Performance

- Prefer server rendering or static generation for public content where appropriate.
- Load the Canvas Engine only on practice pages.
- Lazy-load non-critical character assets.
- Cache immutable assets with long-lived cache headers.
- Avoid re-rendering React components on every pointer event.
- Use Canvas drawing at device pixel ratio.
- Keep stroke assets compact.
- Use route-level code splitting.

## 26.2 Backend Performance

- Use pagination.
- Avoid N+1 queries.
- Select only required Prisma fields.
- Cache published, immutable content where appropriate.
- Use database transactions for attempt and progress updates.
- Keep large stroke geometry out of common character metadata responses.
- Use a CDN/object store for static assets.

## 26.3 Database Scalability

Initial deployment can use a managed PostgreSQL instance. Add read replicas or partitioning only when measured load requires them.

Potential future optimizations:

- Aggregate daily learning statistics.
- Materialize dashboard summaries.
- Partition large writing attempt tables by time.
- Archive old detailed diagnostic rows.
- Add Redis for hot metadata or review queue caching.

Do not introduce these optimizations before observing actual usage.

## 26.4 Asset Caching

- Use immutable asset keys with version and checksum.
- Return asset metadata separately from character metadata.
- Use CDN cache headers.
- Keep a fallback for unavailable assets.
- Invalidate by publishing a new asset version rather than overwriting an existing one.

---

# 27. Deployment and Infrastructure

## 27.1 Environments

| Environment | Purpose |
|---|---|
| Local | Developer environment |
| Development | Shared integration environment |
| Staging | Pre-production validation |
| Production | Public service |

Each environment must use separate database credentials and secrets. Production data must not be copied into local environments without appropriate anonymization and authorization.

## 27.2 Suggested Deployment Components

- Next.js web application.
- NestJS API service.
- Managed PostgreSQL.
- Object storage for versioned assets.
- CDN for static asset delivery.
- DNS and TLS termination.
- Centralized logs and error reporting.
- Automated database backups.

## 27.3 Docker Compose for Local Development

```yaml
services:
  postgres:
    image: postgres:16-alpine
    container_name: kanjihanzi-postgres
    restart: unless-stopped
    environment:
      POSTGRES_DB: kanjihanzi
      POSTGRES_USER: app
      POSTGRES_PASSWORD: local_dev_password
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U app -d kanjihanzi"]
      interval: 5s
      timeout: 5s
      retries: 10

volumes:
  postgres_data:
```

This Compose file is for local development only. Do not use the example password in production.

## 27.4 CI/CD Pipeline

```mermaid
flowchart TD
    A[Push / Pull Request] --> B[Install Dependencies]
    B --> C[Lint and Typecheck]
    C --> D[Unit Tests]
    D --> E[Integration Tests]
    E --> F[Build Web and API]
    F --> G[Container or Artifact Scan]
    G --> H{Main Branch?}
    H -->|No| I[Report Checks]
    H -->|Yes| J[Deploy to Staging]
    J --> K[Smoke Tests]
    K --> L[Manual or Approved Release]
    L --> M[Deploy Production]
```

## 27.5 Database Migration Process

1. Create migration in development.
2. Review generated SQL.
3. Run migration against a disposable database.
4. Run integration tests.
5. Apply to staging.
6. Back up production before risky changes.
7. Apply production migration using a controlled deployment job.
8. Verify application health.

Use expand-and-contract migrations for changes that must support rolling deployment.

## 27.6 Backup and Recovery

- Enable automated database backups.
- Define a recovery point objective and recovery time objective before launch.
- Test restore procedures periodically.
- Back up or version important source and asset files.
- Store backups separately from the primary database failure domain.

---

# 28. Testing Strategy

## 28.1 Testing Pyramid

```text
             E2E Tests
          /             \
      Integration Tests
     /                   \
          Unit Tests
```

## 28.2 Unit Tests

### Backend

- Character identity rules.
- Curriculum mapping rules.
- Attempt validation.
- Progress aggregation.
- Mastery calculation.
- Review scheduling.
- Guest progress merge rules.
- Authorization policies.

### Frontend

- Coordinate normalization.
- Stroke collection.
- Resampling.
- Distance metrics.
- Evaluation rules.
- Practice state transitions.
- Result formatting.

## 28.3 Integration Tests

- Register and login.
- Load tracks and lessons.
- Load character detail.
- Load stroke metadata.
- Submit a practice attempt.
- Update character progress.
- Create and fetch review schedules.
- Merge guest progress.
- Admin publishes a validated asset.

Use a real test database or isolated database container for repository integration tests.

## 28.4 End-to-End Tests

Recommended Playwright scenarios:

1. Guest selects Japanese and opens a beginner lesson.
2. Guest opens a character and plays stroke animation.
3. Guest completes trace practice.
4. Guest completes freehand practice.
5. Result feedback identifies a deliberately incorrect stroke.
6. Guest registers and synchronizes progress.
7. User signs in on a fresh browser context and sees progress.
8. User opens Chinese and practices a Simplified Hanzi character.
9. Admin imports, previews and publishes an asset.

## 28.5 Canvas Test Matrix

Test combinations:

| Device/input | What to verify |
|---|---|
| Desktop mouse | Coordinates and stroke completion |
| Laptop trackpad | Small and slow movement |
| Tablet stylus | Pressure optional; stable pointer capture |
| Tablet finger | No unwanted page scroll |
| Mobile finger | Responsive drawing area |
| High-DPI display | Correct visual scale |
| Browser resize | Strokes remain aligned |
| Pointer cancellation | Incomplete stroke handled safely |
| Network interruption | Local attempt not silently lost |

## 28.6 Evaluation Test Data

Maintain a test corpus that includes:

- Correct stroke order and direction.
- Correct shape drawn at different sizes.
- Slightly imperfect endpoints.
- Reversed direction.
- Incorrect stroke order.
- Missing stroke.
- Extra stroke.
- Fragmented stroke.
- Very short tap.
- Highly noisy pointer path.
- Mouse, touch and stylus samples.

Evaluation tests must check both correctness and user experience. A technically strict algorithm that rejects reasonable handwriting is not acceptable.

## 28.7 Content Quality Tests

- No published character without a source.
- No published asset without license metadata.
- No published asset with invalid geometry.
- No duplicate logical character identity.
- Stroke count is consistent with the applicable writing standard.
- Every published asset renders in preview.
- Readings and meanings have the appropriate language/script metadata.

---

# 29. Admin and Content Operations

## 29.1 Admin Capabilities

MVP admin interface:

- Search characters.
- Create and edit character metadata.
- Manage readings and meanings.
- Create and edit tracks, levels and lessons.
- Assign characters to lessons.
- Import stroke data.
- Inspect source and license information.
- Preview stroke animation.
- Run validation checks.
- Publish or reject an asset.

## 29.2 Publishing Workflow

```text
DRAFT
  |
  v
IMPORTED
  |
  v
VALIDATING
  |
  +---- failure ----> REJECTED
  |
  v
REVIEWED
  |
  v
PUBLISHED
  |
  v
SUPERSEDED (when a newer version is published)
```

Published records should not be destructively overwritten. A new asset version should supersede the old version.

## 29.3 Admin Audit Log

Record:

- Admin user ID.
- Action.
- Entity ID.
- Previous and new version IDs where relevant.
- Timestamp.
- Reason or change note.

Avoid recording secrets or unnecessary personal details.

---

# 30. MVP Backlog

Priorities:

- **P0:** Required to launch the core learning loop.
- **P1:** Important for a usable public MVP, but can follow the core writing flow.
- **P2:** Future release.

Effort points are relative planning estimates, not guaranteed delivery times.

## 30.1 Epic E01 — Project Foundation

| ID | Task | Priority | Estimate | Acceptance criteria |
|---|---|---:|---:|---|
| E01-01 | Create monorepo or separated app repositories | P0 | 2 | Web and API build independently |
| E01-02 | Configure TypeScript strict mode | P0 | 1 | Typecheck passes |
| E01-03 | Setup Next.js application | P0 | 2 | App starts and builds |
| E01-04 | Setup NestJS application | P0 | 2 | API starts and health route works |
| E01-05 | Setup PostgreSQL and Prisma | P0 | 2 | Migration and seed work |
| E01-06 | Configure lint, format and test scripts | P0 | 2 | CI can run checks |

## 30.2 Epic E02 — Public Platform and Curriculum

| ID | Task | Priority | Estimate | Acceptance criteria |
|---|---|---:|---:|---|
| E02-01 | Landing page | P0 | 2 | Shows both languages and entry points |
| E02-02 | Track listing | P0 | 2 | Japanese and Chinese tracks visible |
| E02-03 | Level listing | P0 | 2 | Levels show in configured order |
| E02-04 | Lesson listing | P0 | 3 | Lessons show characters and status |
| E02-05 | Lesson detail | P0 | 3 | Character sequence is correct |
| E02-06 | Responsive navigation | P0 | 2 | Desktop and mobile navigation work |

## 30.3 Epic E03 — Character Dictionary

| ID | Task | Priority | Estimate | Acceptance criteria |
|---|---|---:|---:|---|
| E03-01 | Character schema and API | P0 | 3 | Supports language and script variants |
| E03-02 | Character search | P0 | 3 | Search by glyph and supported filters |
| E03-03 | Character detail UI | P0 | 3 | Readings, meanings and stroke count displayed |
| E03-04 | Japanese reading display | P0 | 2 | Onyomi and Kunyomi display correctly |
| E03-05 | Chinese Pinyin display | P0 | 2 | Pinyin and tones display correctly |
| E03-06 | Related vocabulary | P1 | 3 | Vocabulary links to character |

## 30.4 Epic E04 — Stroke Data Pipeline

| ID | Task | Priority | Estimate | Acceptance criteria |
|---|---|---:|---:|---|
| E04-01 | Define internal stroke format | P0 | 3 | Format documented and versioned |
| E04-02 | Dataset source registry | P0 | 2 | License and provenance stored |
| E04-03 | Import tool | P0 | 5 | Approved source converts to internal format |
| E04-04 | Geometry validation | P0 | 5 | Invalid assets are rejected |
| E04-05 | Stroke preview tool | P0 | 3 | Admin can inspect sequence |
| E04-06 | Publish immutable asset | P0 | 3 | Version and checksum are saved |
| E04-07 | Initial content curation | P0 | Variable | Every launch character has approved data |

## 30.5 Epic E05 — Writing Engine

| ID | Task | Priority | Estimate | Acceptance criteria |
|---|---|---:|---:|---|
| E05-01 | Canvas component | P0 | 3 | Draws on supported browsers |
| E05-02 | Pointer input controller | P0 | 3 | Mouse, touch and stylus supported |
| E05-03 | Coordinate normalization | P0 | 2 | Output is resolution-independent |
| E05-04 | Grid and reference renderer | P0 | 3 | Correct visual alignment |
| E05-05 | Stroke animation | P0 | 3 | Play, pause, replay and speed control |
| E05-06 | Trace mode | P0 | 3 | User can trace guide |
| E05-07 | Freehand mode | P0 | 2 | User can draw without guide |
| E05-08 | Undo and clear | P0 | 2 | Current attempt can be edited |
| E05-09 | Stroke evaluator v1 | P0 | 8 | Order and geometric comparison work |
| E05-10 | Feedback UI | P0 | 3 | Error is shown per stroke |
| E05-11 | Evaluation calibration | P0 | 5 | Test corpus and thresholds reviewed |

## 30.6 Epic E06 — Authentication and Guest Progress

| ID | Task | Priority | Estimate | Acceptance criteria |
|---|---|---:|---:|---|
| E06-01 | Registration | P0 | 3 | User can create account |
| E06-02 | Login/logout | P0 | 3 | Secure session lifecycle works |
| E06-03 | Current user endpoint | P0 | 1 | Profile is returned safely |
| E06-04 | Guest local progress | P0 | 3 | Progress survives reload |
| E06-05 | Guest-to-account merge | P1 | 5 | Duplicate sync is prevented |
| E06-06 | Profile page | P1 | 2 | User can view basic profile |

## 30.7 Epic E07 — Attempts and Progress

| ID | Task | Priority | Estimate | Acceptance criteria |
|---|---|---:|---:|---|
| E07-01 | Attempt API | P0 | 3 | Attempt is validated and saved |
| E07-02 | Idempotency | P0 | 2 | Duplicate request does not duplicate attempt |
| E07-03 | Stroke-level diagnostics | P0 | 2 | Per-stroke results are stored |
| E07-04 | Character progress aggregation | P0 | 3 | Progress updates transactionally |
| E07-05 | Lesson completion | P0 | 2 | Completion rule is enforced |
| E07-06 | Dashboard summary | P1 | 3 | Japanese and Chinese shown separately |
| E07-07 | Practice history | P1 | 3 | User can review prior attempts |

## 30.8 Epic E08 — Review System

| ID | Task | Priority | Estimate | Acceptance criteria |
|---|---|---:|---:|---|
| E08-01 | Review schedule schema | P1 | 2 | One schedule per user/character |
| E08-02 | Basic scheduling rule | P1 | 3 | Outcomes produce valid next due time |
| E08-03 | Due queue API | P1 | 2 | Returns only user's due characters |
| E08-04 | Review UI | P1 | 3 | User can practice due characters |
| E08-05 | Review statistics | P2 | 2 | Basic review metrics shown |

## 30.9 Epic E09 — Admin CMS

| ID | Task | Priority | Estimate | Acceptance criteria |
|---|---|---:|---:|---|
| E09-01 | Admin authorization | P0 | 2 | Non-admin cannot access admin routes |
| E09-02 | Character management | P1 | 5 | Admin can edit metadata |
| E09-03 | Lesson management | P1 | 5 | Admin can edit curriculum |
| E09-04 | Asset import UI | P1 | 5 | Admin can import approved assets |
| E09-05 | Validation and publish UI | P1 | 5 | Admin can preview and publish |
| E09-06 | Audit log | P1 | 3 | Publishing actions are recorded |

## 30.10 Epic E10 — Production Readiness

| ID | Task | Priority | Estimate | Acceptance criteria |
|---|---|---:|---:|---|
| E10-01 | Structured logging | P0 | 2 | Request ID and errors are logged |
| E10-02 | API rate limiting | P0 | 2 | Critical endpoints are protected |
| E10-03 | Error reporting | P1 | 2 | Frontend/API errors are captured |
| E10-04 | CI/CD pipeline | P0 | 3 | Main branch deploys to staging |
| E10-05 | Database backups | P0 | 2 | Backup and restore tested |
| E10-06 | Security review | P0 | 3 | High-risk findings resolved |
| E10-07 | E2E tests | P0 | 5 | Core user journey passes |
| E10-08 | Accessibility review | P1 | 3 | Major accessibility issues addressed |

## 30.11 MVP Release Gate

Do not launch publicly until:

- A learner can enter either language track.
- A learner can open a published character.
- The character has a valid, licensed, versioned stroke asset.
- Animation works.
- Trace mode works.
- Freehand mode works.
- Evaluation returns useful feedback.
- Guest progress persists locally.
- Registered progress saves correctly.
- Core user journey passes E2E tests.
- Security and backup checks pass.

---

# 31. Implementation Roadmap

This is an indicative sequence for a small team or a solo full-stack developer. Actual duration depends heavily on the availability, licensing and curation of stroke datasets. Content preparation should run in parallel with application development.

## Phase 0 — Discovery and Technical Spike

**Indicative duration:** 3–5 working days.

Tasks:

- Confirm product scope.
- Choose the first Japanese and Chinese curriculum mappings.
- Evaluate candidate stroke-data sources and licenses.
- Define internal stroke format.
- Prototype Canvas input with mouse and touch.
- Prototype a single-character stroke evaluator.

Exit criteria:

- Approved data-source direction.
- Working Canvas prototype.
- Internal stroke schema documented.
- Known limitations documented.

## Phase 1 — Foundation and Curriculum

**Indicative duration:** 1–2 weeks.

Tasks:

- Repository setup.
- Next.js and NestJS setup.
- PostgreSQL and Prisma schema.
- Seed Japanese and Chinese tracks.
- Landing page.
- Track, level and lesson pages.
- Initial character dictionary API.

Exit criteria:

- User can navigate both programs.
- API returns tracks, levels, lessons and characters.
- Database migrations and seed scripts work.

## Phase 2 — Character Data and Stroke Assets

**Indicative duration:** 1–2 weeks, in parallel with Phase 1.

Tasks:

- Source and license review.
- Build import/normalization pipeline.
- Define versioned asset storage.
- Validate stroke counts and geometry.
- Create admin preview workflow.
- Curate the initial character dataset.

Exit criteria:

- Initial launch characters have reviewed metadata.
- Each launch character has a usable stroke asset.
- Every asset has provenance and license metadata.

## Phase 3 — Writing Engine

**Indicative duration:** 2 weeks.

Tasks:

- Canvas renderer.
- Pointer input controller.
- Coordinate normalization.
- Animation mode.
- Trace mode.
- Freehand mode.
- Undo and clear.
- Evaluation engine v1.
- Feedback UI.

Exit criteria:

- Learner can write on desktop and touch devices.
- Evaluation handles expected and incorrect sequences.
- Test corpus passes agreed acceptance thresholds.

## Phase 4 — Accounts and Progress

**Indicative duration:** 1–2 weeks.

Tasks:

- Registration and authentication.
- Guest local progress.
- Attempt APIs.
- Progress aggregation.
- Dashboard.
- Guest-to-account merge.

Exit criteria:

- Attempts save correctly.
- Progress is available after login.
- Duplicate requests do not create duplicate attempts.

## Phase 5 — Review and Admin Workflow

**Indicative duration:** 1–2 weeks.

Tasks:

- Basic review schedule.
- Due queue.
- Review screen.
- Admin character management.
- Admin lesson management.
- Import and publish tools.

Exit criteria:

- User can review due characters.
- Admin can update content safely.

## Phase 6 — Hardening and Public Launch

**Indicative duration:** 1 week or more.

Tasks:

- E2E test suite.
- Security review.
- Accessibility review.
- Performance checks.
- Production deployment.
- Backup and restore test.
- Analytics funnel.
- Launch checklist.

Exit criteria:

- Core user journey is reliable.
- Production monitoring is active.
- Backup/restore has been tested.
- All published content has approved licensing and quality metadata.

## Suggested Milestone Sequence

| Milestone | Deliverable |
|---|---|
| M0 | Technical prototype and data-source decision |
| M1 | Learning path and character dictionary |
| M2 | Stroke asset pipeline |
| M3 | Working writing engine |
| M4 | Accounts and progress |
| M5 | Review queue and admin tools |
| M6 | Public MVP launch |

---

# 32. Release Plan and Definition of Done

## 32.1 Release Strategy

1. Internal prototype with a small number of characters.
2. Closed testing with learners using mouse, finger and stylus.
3. Public beta with a limited but complete beginner curriculum.
4. Expand character coverage after quality and retention are measured.

Do not optimize for the largest possible dictionary at launch. Optimize for a complete, trustworthy learning loop.

## 32.2 Definition of Done — Feature

A feature is complete when:

- Acceptance criteria pass.
- Type checking and linting pass.
- Unit tests cover important business rules.
- Integration tests cover relevant persistence behavior.
- UI supports responsive layouts.
- Loading, empty and error states exist.
- Authorization rules are tested.
- API documentation is updated.
- Logging does not expose sensitive information.
- Product analytics events are added where required.

## 32.3 Definition of Done — Character Asset

A character asset is publishable when:

- Character identity is correct.
- Language and script variant are set.
- Applicable writing standard is identified.
- Stroke count is validated.
- Geometry is valid.
- Direction information has a quality status.
- Animation preview works.
- Source and license metadata are complete.
- Asset version and checksum exist.
- Editorial review has passed.

---

# 33. Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Inconsistent stroke data | Incorrect teaching and evaluation | Source review, versioning and preview validation |
| Dataset licensing issue | Legal and product risk | Record licenses and obtain review before publication |
| Different regional stroke conventions | Confusing feedback | Store writing-standard metadata and allow variant-specific assets |
| False rejection by evaluator | Learner frustration | Calibrate thresholds using real device samples |
| Canvas input differences | Poor mobile experience | Test mouse, finger and stylus separately |
| Large content scope | Delayed MVP | Launch with a smaller validated character set |
| Guest progress loss | Reduced activation | Use versioned local persistence and sync confirmation |
| Duplicate attempt submissions | Incorrect progress | Idempotency keys and database uniqueness |
| Client-side score tampering | Misleading results if used competitively | Treat scores as learning feedback, not credentials |
| Low user retention | Weak product adoption | Review scheduling and useful lesson progression |
| Inaccurate curriculum labels | Misleading learners | Clearly label curated mappings and version standards |
| Admin publishing error | Bad content reaches learners | Preview, validation and audit log |

---

# 34. Architecture Decision Records

## ADR-001 — Modular Monolith Instead of Microservices

**Status:** Accepted.

**Decision:** Build one NestJS application with domain modules.

**Context:** MVP domains share data and deployment is handled by a small team.

**Consequences:** Simpler development and operations. Future extraction remains possible if justified.

## ADR-002 — Browser-Based Stroke Evaluation

**Status:** Accepted for MVP.

**Decision:** Evaluate locally in the browser and send summaries to the API.

**Context:** The application prioritizes immediate feedback and does not issue certification or competitive rankings.

**Consequences:** Low latency and low server load. Scores are not tamper-proof and cannot be treated as authoritative assessments.

## ADR-003 — Versioned External Stroke Assets

**Status:** Accepted.

**Decision:** Store stroke geometry as immutable versioned assets in object storage/CDN. Store metadata and provenance in PostgreSQL.

**Context:** Geometry is relatively large and should be cached independently from common character metadata.

**Consequences:** Efficient delivery and historical reproducibility. Requires an asset import and publication pipeline.

## ADR-004 — Guest-First Learning

**Status:** Accepted.

**Decision:** Allow public practice and local progress before registration.

**Context:** Registration should not block the core learning experience.

**Consequences:** Better onboarding potential. Requires reliable local persistence and deduplicated synchronization.

## ADR-005 — Explicit Script Variant Identity

**Status:** Accepted.

**Decision:** Identify characters using language, script variant and Unicode sequence rather than Unicode alone.

**Context:** Japanese, Simplified Chinese and Traditional Chinese may require different readings, meanings, curriculum mappings and writing assets.

**Consequences:** More reliable content modeling and fewer accidental data collisions.

## ADR-006 — No AI Handwriting Recognition in MVP

**Status:** Accepted.

**Decision:** Use geometric stroke comparison against curated reference paths.

**Context:** The main MVP need is structured stroke practice, not unrestricted OCR or photographic recognition.

**Consequences:** Smaller scope and deterministic feedback. The product must clearly communicate the limits of its evaluation model.

---

# 35. Open Questions and Future Extensions

## 35.1 Product Questions to Resolve Before Implementation

1. Which Chinese curriculum edition should the first public track map to?
2. Should Traditional Chinese launch with a complete beginner subset or follow after Simplified Chinese?
3. Which learner interface language should launch first: Vietnamese, English or both?
4. Should Japanese vocabulary readings use furigana in the first release?
5. Should a user be able to select a preferred regional writing standard when multiple assets exist?
6. What exact source datasets can legally be redistributed with the intended product model?
7. Should the first release include a public character explorer outside lessons?
8. What data-retention policy applies to account deletion and diagnostic records?

## 35.2 Future Features

### Learning

- Hiragana and Katakana writing course.
- Radical-first learning path.
- Character component decomposition.
- Character comparison across Japanese, Simplified and Traditional Chinese.
- More vocabulary and example sentences.
- Search by meaning, reading, radical and stroke count.

### Writing

- Per-character difficulty profiles.
- More robust trajectory matching.
- Stylus pressure visualization.
- Adaptive hints.
- Writing speed and rhythm feedback.
- Optional AI handwriting recognition after a privacy and quality assessment.

### Personalization

- Advanced spaced repetition.
- Adaptive learning paths.
- Weak-character recommendations.
- Personal study goals.
- Weekly learning reports.

### Platform

- PWA support.
- Offline lesson packs.
- Audio pronunciation.
- Teacher/classroom features.
- Subscription tiers.
- Native mobile clients.

---

# Appendix A. Example Domain Types

## A.1 Character Identity

```typescript
export type LanguageCode = "ja" | "zh";

export type ScriptVariant =
  | "JAPANESE_KANJI"
  | "CHINESE_SIMPLIFIED"
  | "CHINESE_TRADITIONAL";

export interface CharacterIdentity {
  id: string;
  glyph: string;
  unicodeSequence: string;
  languageCode: LanguageCode;
  scriptVariant: ScriptVariant;
  writingStandard?: string;
}
```

## A.2 Character Reading

```typescript
export type ReadingType =
  | "ONYOMI"
  | "KUNYOMI"
  | "PINYIN"
  | "ZHUYIN"
  | "OTHER";

export interface CharacterReading {
  id: string;
  characterId: string;
  type: ReadingType;
  value: string;
  sortOrder: number;
  notes?: string;
}
```

## A.3 Practice Attempt

```typescript
export type PracticeMode = "TRACE" | "FREEHAND" | "REVIEW";

export type PracticeResult =
  | "PASSED"
  | "NEEDS_IMPROVEMENT"
  | "INCOMPLETE";

export interface PracticeAttemptSummary {
  idempotencyKey: string;
  characterId: string;
  lessonId?: string;
  mode: PracticeMode;
  datasetVersion: string;
  algorithmVersion: string;
  totalStrokes: number;
  passedStrokes: number;
  mistakeCount: number;
  overallScore: number;
  durationMs: number;
  result: PracticeResult;
}
```

## A.4 Progress Status

```typescript
export type CharacterProgressStatus =
  | "NEW"
  | "LEARNING"
  | "REVIEW"
  | "MASTERED";
```

---

# Appendix B. Example Environment Variables

The following names are illustrative. Use a secret manager or protected deployment variables in production.

```dotenv
# Application
NODE_ENV=development
WEB_URL=http://localhost:3000
API_URL=http://localhost:4000
NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1

# PostgreSQL
DATABASE_URL=postgresql://app:local_dev_password@localhost:5432/kanjihanzi

# Authentication
SESSION_SECRET=replace-with-a-long-random-secret
COOKIE_DOMAIN=localhost
COOKIE_SECURE=false

# Object Storage
STORAGE_ENDPOINT=
STORAGE_BUCKET=kanjihanzi-assets
STORAGE_REGION=
STORAGE_ACCESS_KEY_ID=
STORAGE_SECRET_ACCESS_KEY=
PUBLIC_ASSET_BASE_URL=

# Observability
LOG_LEVEL=debug
ERROR_REPORTING_DSN=

# Optional Redis
REDIS_URL=
```

Production requirements:

- Use a strong random secret.
- Set secure cookies under HTTPS.
- Restrict CORS to the actual web origin.
- Do not expose storage secrets to the browser.
- Avoid committing `.env` files.
- Rotate credentials when necessary.

---

# Appendix C. Glossary

| Term | Definition |
|---|---|
| Kanji | Chinese-derived characters used in Japanese writing |
| Hanzi | Chinese characters used in Chinese writing |
| Simplified Chinese | A standardized simplified character set used in Mainland China and some other contexts |
| Traditional Chinese | Traditional character forms used in Taiwan, Hong Kong and other contexts |
| Onyomi | Sino-Japanese reading of a Kanji |
| Kunyomi | Native Japanese reading associated with a Kanji |
| Pinyin | Romanization system for Mandarin pronunciation |
| Zhuyin | Phonetic notation used for Mandarin instruction in some regions |
| Radical | A component used in character classification and dictionary lookup |
| Stroke | A continuous writing movement used to construct a character |
| Stroke order | The expected sequence in which strokes are written |
| Centerline | A trajectory representing the direction and path of a stroke |
| Stroke outline | The visible geometry of a rendered stroke |
| Trace Mode | Writing with a visible reference guide |
| Freehand Mode | Writing without a visible reference guide |
| Spaced repetition | Scheduling reviews at increasing or adaptive intervals |
| Curriculum mapping | Association between a character and a learning standard or level |
| Dataset provenance | Information describing the origin, version and license of data |

---

# Final Product Recommendation

Build KanjiHanzi Studio around one complete, high-quality loop:

**Choose a language → Learn a character → Watch its strokes → Trace it → Write from memory → Receive feedback → Review later.**

Do not begin by trying to import every Kanji and Hanzi. First prove that the writing engine works with a small, carefully validated set of characters across Japanese and Chinese. Once the data pipeline and evaluation quality are reliable, expanding the curriculum becomes a content operation rather than a new architecture problem.

**Recommended MVP architecture:** Next.js + NestJS modular monolith + PostgreSQL/Prisma + Canvas API + versioned stroke assets on object storage/CDN.
