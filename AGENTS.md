# AGENTS.md — Opskrifter Recipe Vault

Authoritative project context. Read this before changing code. Keep it current when
architecture or conventions change.

## 1. Product

A self-hosted, single-user recipe vault. Every recipe — scraped from a URL, a photo,
a YouTube video, AI-forked, or typed by hand — is normalized into the same database
shape and rendered by the same UI components. Deployed as one container via Dockge.

Non-negotiables:

- One unified recipe layout and visual language. No per-source templates.
- Scraped HTML is **never** rendered. Only structured text is stored and displayed.
- Scaling, unit conversion, timer detection, and step/ingredient linking are
  **deterministic** — never AI calls.
- `src/db/schema.ts` is the only persistence shape.
  `src/lib/schemas/recipe.ts` is the only external/AI/request shape.
  Shared enums/constants live in `recipe.ts` and are imported by `schema.ts`.
- `DEEPSEEK_API_KEY` stays server-side. Never prefix it with `NEXT_PUBLIC_`.
- Personal data (`data/`, `*.db`, `.env*`) must never be committed.

## 2. Stack (verified Dec 2026)

| Concern | Version / choice |
| --- | --- |
| Framework | Next.js 16.4.6, App Router, Node runtime, Turbopack build |
| UI | React 19.3.1, Tailwind CSS 4.3.5 (CSS-first, `@tailwindcss/postcss`), class-based dark mode |
| Language | TypeScript 5.9.3 (pinned; do NOT jump to TS 7 yet) |
| Interface | Typed JSON dictionaries in `src/lib/i18n.ts`; English + Danish |
| Theme | `.dark` class on `<html>`; cookie + localStorage, system default |
| DB | SQLite + better-sqlite3 13.2.0 + Drizzle ORM 0.45.4, drizzle-kit 0.31.11 |
| Validation | Zod 4.6.7 (`z.toJSONSchema`, `safeParse`, `z.flattenError`) |
| AI | Official `openai` 7.66.0 SDK, `baseURL: https://api.deepseek.com`, model `deepseek-flash` |
| Assets | `sharp` → WebP hero (1600px) + thumbnail (640px) |
| Scraping & PDF | `cheerio`, `@mozilla/readability`, `jsdom`, `mupdf` |
| Tests | Vitest (units/engines), Playwright (E2E, Phase 5) |
| Runtime | Node 22 LTS in Docker (local Node 26 is fine) |

Next.js 16 specifics:

- `params` and `searchParams` are Promises. Always `await props.params`.
- `next lint` is removed. Use `npm run lint` (ESLint flat config).
- `output: "standalone"`; mark `better-sqlite3`, `jsdom`, `sharp` as
  `serverExternalPackages`.
- Do not add `middleware.ts`; if auth is needed, use `src/proxy.ts`.

## 3. Commands

```bash
npm run dev          # local dev
npm run db:generate  # regenerate SQL migration after schema change
npm run db:migrate   # apply migrations to DATA_DIR/recipes.db
npm run db:seed      # idempotent seed (3 sample recipes); --force resets
npm run db:tags:cleanup  # canonicalize existing tags (dry-run; -- --apply writes)
npm run typecheck    # tsc --noEmit
npm run test         # vitest run
npm run build        # production build (must not touch DB or AI)
npm run verify       # typecheck + tests + build
```

### Docker verification (local, mirrors Dockge)

Verify the image and the Dockge stack on this machine before deploying; an
untested container is not done. The harness lives outside the repo in
`C:\Users\peter\Documents\docker test` — its `README.md` is the long form, and
the `docker-verify` project skill (`.vibe/skills/`) holds the same runbook.

Vibe's shell runs at Low mandatory integrity, so Docker Desktop is reached over
TCP and every file Docker writes must stay inside that harness folder:

```bash
D=/c/Users/peter/AppData/Local/Programs/DockerDesktop/resources/bin/docker.exe
export DOCKER_HOST=tcp://localhost:2375      # Docker Desktop → Settings → General
export DOCKER_CONFIG="/c/Users/peter/Documents/docker test/.docker"
export TMP="C:/Users/peter/Documents/docker test/tmp"
export TEMP="C:/Users/peter/Documents/docker test/tmp"
cd "/c/Users/peter/Documents/docker test"
$D compose up -d --build                     # builds main from GitHub, like Dockge
curl -s localhost:3000/api/health
$D compose down
```

`compose.yaml` there mirrors the Dockge stack (`context: …Opskrifter.git#main`,
`pull_policy: build`, `.env` passthrough, `./data` mount), so a passing run proves
the deployment path, not the working tree. Turn the 2375 exposure back off
afterwards: it is unauthenticated root-equivalent access for any local process.

## 4. Architecture map

```
src/app/                    App Router pages + API route handlers
src/components/             Shared UI (RecipeCard, RecipeView, RecipeInteractive,
                            ModifyRecipeButton, RecipeNotesPanel, FridgeSearch, forms)
                            + I18nProvider, ThemeToggle, LocaleToggle, SiteHeader/Footer
src/db/
  schema.ts                 Drizzle tables — persistence SSOT
  index.ts                  Lazy SQLite singleton (WAL, FK, migrate-once,
                            automatic one-time tag cleanup)
  recipes.ts                All recipe read/write queries
  tag-cleanup.ts            Shared tag cleanup core (server + CLI)
  cleanup-tags.ts           CLI dry-run/--apply wrapper around the core
  seed.ts                   Idempotent sample data
  migrate.ts                CLI migrator
src/lib/
  schemas/recipe.ts         Zod contracts — request/AI/domain SSOT
  units.ts                  Unit registry, density table, conversion, fractions
  scaling.ts                Serving scaling + display formatting
  timers.ts                 Duration detection in instruction text
  step-ingredients.ts       Ingredient mentions inside steps
  tags.ts                   Controlled tag taxonomy + alias canonicalization
  recipe-form.ts            Pure form types/initializers (client-safe)
  format.ts                 Dates, minutes, servings, class names
  i18n.ts                   UI dictionary, `t`/`tCount`, locale + cookie constants
  i18n-server.ts            Server locale/translator helpers (`next/headers`)
  theme.ts                  Theme type, cookie/localStorage keys, pre-paint script
  images.ts                 Local image URL helper
  fridge.ts                 Fridge ranking validation + catalog attach (client-safe)
  ai/                       DeepSeek client + recipe extraction, enrichment,
                            modification, fridge ranking (server-only)
  import/                   SSRF-safe fetch, Readability, normalize,
                            image archiving, URL/YouTube/photo/PDF importers,
                            headless-browser + Wayback fallback for blocked sites
drizzle/                    Generated SQL migrations (copied into Docker image)
data/                       Runtime only, gitignored (SQLite + images)
```

Server-only boundaries: `src/db/**`, `src/lib/ai/**` + `src/lib/import/**`.
Import them only from Server Components or route handlers.
Client components may import `src/lib/schemas/**`, `src/lib/units.ts`,
`src/lib/scaling.ts`, `src/lib/timers.ts`, `src/lib/step-ingredients.ts`,
`src/lib/tags.ts`, `src/lib/recipe-form.ts`, `src/lib/fridge.ts`,
`src/lib/i18n.ts`, `src/lib/theme.ts` and `src/lib/format.ts`. Never import
`i18n-server.ts` from a client component.

## 5. Data model

All ids are UUID text. All timestamps are `timestamp_ms` integers. FKs cascade
except `recipes.parent_recipe_id` (`set null`).

- `recipes` — title, description, source_type (`url|photo|pdf|youtube|manual|ai_fork`),
  source_url, source_name, video_url, image_path, image_thumb_path, servings,
  serving_label, prep/cook/total_minutes, cuisine, meal_type, difficulty, notes,
  rating (1–5), calories/protein_g/carbs_g/fat_g, nutrition_source (`ai|manual`),
  parent_recipe_id, created_at, updated_at.
- `ingredients` — recipe_id, position, group_name, amount_numeric, amount_max,
  unit, item, prep_note, raw_text, optional, amount_estimated (AI suggested the
  amount because the source never stated one; shown as `ca.`).
- `steps` — recipe_id, position, group_name, instruction, timer_seconds (hint only).
- `tags` — recipe_id, name, category (`cuisine|meal|diet|method|other`),
  unique `(recipe_id, name)`. Names must come from the controlled vocabulary in
  `src/lib/tags.ts`; at most five per recipe. Ingredients, difficulty, seasons
  and mood words are not tags.
- `recipe_variants` — parent_recipe_id, recipe_id, label, ai_prompt, created_at.

Variants are **full recipe copies** linked by `parent_recipe_id`; they render through
the same `RecipeView`. Saving a variant is one transaction.

## 6. Coding conventions

- Server Components by default. Add `"use client"` only for interactive islands.
- Every API boundary parses input with a Zod schema and returns:
  `{ error: { code, message, details? } }` with an appropriate HTTP status.
- Schema changes require `npm run db:generate` and a committed migration.
- Never duplicate enums or field lists. Import from `recipe.ts`.
- Never trust AI or scraped values: parse → Zod → normalize → persist.
- `getDb()` is lazy. Never open SQLite or read env at module top level.
- Use `export const dynamic = "force-dynamic"` on DB-backed pages so `next build`
  does not query the database.
- Timestamps are set explicitly (`new Date()`) on create/update.
- Use `node:crypto.randomUUID()` for ids.
- UI: warm editorial system — paper `#f7f3ea`, ink `#1f2a24`,
  forest `#1f4d3a`, terracotta `#c2603c`; serif display headings; system font
  stack (no network font fetch, so offline Docker builds work).
- Units are **Danish kitchen units**: g, kg, ml, dl, l, spsk, tsk, stk, fed,
  knivspids, dåse, skive, kvist, bundt, efter smag. Temperatures are °C with a
  space (`180 °C`); decimals use a comma (`2,4 dl`). Interface copy is localized
  (English/Danish); units, quantities and recipe content are not. Imported US
  recipes are normalized to Danish units; there is no US display mode.
- Mobile-first, no horizontal overflow at 390px. All interactive elements ≥44px.
- **One dictionary.** Every static UI string lives in `src/lib/i18n.ts`. Never
  add per-component string ternaries or duplicate an English sentence. Server
  components use `getTranslator()`/`getLocale()` from `src/lib/i18n-server.ts`;
  client components use `useI18n()`. Recipe titles, descriptions, ingredients,
  steps, tags, notes and AI output are stored content and are never translated.
- **Theme tokens.** `src/app/globals.css` defines light tokens in `@theme` and
  dark overrides under `.dark`. Use token utilities (`bg-paper`, `text-ink`,
  `border-line`, `bg-forest`, `text-terracotta`…) instead of hard-coded colors
  so every surface, form, modal and Cook Mode stays intentional in both themes.
  The root layout reads the theme cookie; a tiny `next/script` bootstrap honours
  localStorage/system preference before paint.

## 7. AI conventions (DeepSeek V4.1 Flash)

- Verified: model id `deepseek-flash`, 1M context, text+image input, JSON mode.
- The model emits `reasoning_content` and bills reasoning tokens. `message.content`
  can be empty with `finish_reason: "length"` if the budget is too small. Treat
  that as a retryable truncation error, not as invalid JSON.
- Extraction/normalization: `reasoning_effort: "low"`, `temperature: 0.2`,
  `max_tokens >= 8000`. Modification/reasoning: `high`, `max_tokens >= 16000`.
- Always send `response_format: { type: "json_object" }` **and** the explicit JSON
  schema (`z.toJSONSchema`) in the system prompt.
- Parse with `JSON.parse` → `safeParse`; on failure do **exactly one** repair retry
  that includes the Zod issues. Then throw a typed error.
- Ignore `reasoning_content`. Validate image imports with magic bytes, max 10 MB.
- AI-only endpoints return `503 AI_NOT_CONFIGURED` when `DEEPSEEK_API_KEY` is
  missing. URL import still works deterministically without AI.
- Import enrichment is best-effort: only runs when tags/cuisine/meal/nutrition are
  missing, never overwrites source-provided nutrition, and turns failures into a
  preview warning instead of blocking the import.
- Enrichment tags must come from the `src/lib/tags.ts` vocabulary, at most five;
  the prompt lists the allowlist and any unknown AI tag is dropped before merge.
- YouTube amount estimation: spoken recipes often quantify nothing, so after
  extraction `estimateMissingAmounts()` asks for one amount per unquantified
  ingredient. It is a suggestion only — `applyAmountEstimates()` accepts an
  answer only for an ingredient without an amount, only for a unit in the
  `src/lib/units.ts` registry, only within 0–10 000, and only as a whole count
  when unitless. Accepted amounts are converted to Danish units and flagged
  `amountEstimated`, which renders as `ca.` plus a legend; a human typing an
  amount in the edit form clears the flag for that row.
- Modification returns a proposal only. The user must confirm **Save as Variant**;
  the server ignores any client-supplied `parentRecipeId` and links the copy to the
  original group inside one transaction.
- Fridge ranking validates every returned recipe id against the live catalog and
  strips duplicates/hallucinated ids before responding.

## 8. Deterministic engines

- Unit registry: canonical keys (`cup`, `tbsp`, `tsp`, `fl_oz`, `oz`, `lb`, `g`,
  `kg`, `ml`, `dl`, `l`, `qt`, `each`, `pinch`, `clove`, `can`, `slice`,
  `sprig`, `bunch`, `to_taste`) normalize imported data; **display is always
  Danish**: `spsk`, `tsk`, `g`, `kg`, `ml`, `dl`, `l`, `stk`, `fed`,
  `knivspids`, `dåse`, `skive`, `kvist`, `bundt`, `efter smag`.
- US volume/mass is converted on ingest/display: cups → dl (or g for dry staples
  with a known density), oz/lb → g/kg, °F → °C. No US toggle in the UI.
- Display numbers use Danish conventions: vulgar fractions for kitchen amounts
  (`0.5 → ½`), decimal comma otherwise (`2,4 dl`), °C with a space.
- Ingredient density table covers common staples in English and Danish (flour/mel
  120 g/cup, sugar/sukker 200, brown sugar 220, butter/smør 227, milk/mælk 240,
  oil/olie 224, honey/honning 340, rice/ris 185, oats/havregryn 90, cocoa/kakao 85).
- Timers: detect `15 minutes`, `25–30 mins`, `1 hour`; ranges use the lower bound.
- Inline step amounts are computed client-side from the current scale/unit state,
  so they update live without a server round-trip.
- Tags: `src/lib/tags.ts` is the only taxonomy. `canonicalizeTag` maps English
  and Danish aliases (case, hyphen/space, singular/plural) to a fixed allowlist;
  `normalizeTagList` dedupes, orders cuisine→meal→diet→method→dish type and caps
  at five. Unknown values are dropped, never stored as `other`. Cards show at
  most three; detail pages at most five; the home filter row shows the top eight
  by usage with the rest behind a `More filters` disclosure.
- Existing tags: `getDbState()` runs `cleanupRecipeTags()` once per process after
  migrations, on first database access, only when recipes exist. It rewrites only
  the `tags` table in a transaction when something changes and swallows/logs
  failures so startup and health checks continue. The CLI
  (`npm run db:tags:cleanup`) calls the same core with `apply: false` for dry-run
  inspection, so it must open the DB with `skipTagCleanup: true`.

## 9. Deployment rules (Dockge)

- `compose.yaml`: single service, `3000:3000`, volume `./data:/app/data`,
  `DEEPSEEK_API_KEY` from env, healthcheck hitting `/api/health`.
- `DATA_DIR=/app/data` in the container. SQLite file `/app/data/recipes.db`,
  images `/app/data/images/`.
- Multi-stage Dockerfile: build tools for native deps in builder only; runner is
  `node:22-bookworm-slim`; standalone output; copy `drizzle/`; non-root user with
  a writable `/app/data` (entrypoint fixes volume ownership then drops privileges).
- `/api/health` checks the DB with `select 1`, reports `aiConfigured` boolean,
  never returns secret values.
- Wake Lock and Notifications require a secure context: works on localhost and
  HTTPS, not plain-HTTP LAN. Show a status badge and document the limitation.
- The stack is verified locally by building the same git context Dockge builds,
  so `main` on GitHub is what gets tested. Unpushed commits are never deployed:
  compare `git log --oneline -1` with `git ls-remote origin main` before a deploy.
  Commands and the sandbox caveats: §3 "Docker verification".

## 10. Phase plan and gates

1. **Foundation & DB** — scaffold, AGENTS/.gitignore, schema, migrations, seed,
   design tokens, library/detail/manual CRUD, units/scaling/timer engines + tests.
   Gate: fresh migration, seed renders, typecheck, tests, build.
2. **Scraping & DeepSeek import** — fetch guard + SSRF protection, Readability
   text extraction, AI JSON client with retry, image archiving, YouTube,
   photo OCR, PDF text/scan import, editable import preview.
3. **Unified UI, Cook Mode & Scaling** — final RecipeView, scale state, Danish
   unit display, live inline amounts, clickable timers, wake lock, check-offs,
   multi-timer bar. Gate: Playwright at 1440×900 and 390×844, zero overflow/console
   errors.
4. **AI superpowers** — Modify with AI → variants, notes/rating, fridge search,
   auto-tags/macros with AI-estimated badge.
5. **Docker/Dockge & E2E** — Dockerfile, entrypoint, compose, README, healthcheck,
   Playwright suite against the production server.

## 11. Security invariants

- SSRF guard on every user-supplied URL: http(s) only, reject loopback/private/
  link-local/multicast addresses, cap redirects, timeout + size limit.
- Image uploads: magic-byte sniffing, allowlist JPEG/PNG/WebP/GIF, 10 MB cap,
  reject SVG, re-encode with sharp.
- Image route: allowlisted filenames, no path separators, correct content type,
  immutable caching.
- Escape all rendered text. No `dangerouslySetInnerHTML` anywhere.
- Never log the API key or full AI request bodies containing secrets.

## 12. Current status

Phase 1 complete. Phase 2 complete. Phase 3 complete. Phase 4 complete.
Phase 5 complete (gate passed 2026-12-01):

- **Phase 4:** Modify with AI returns a proposal only; saving creates a full linked
  variant (same image, `ai_fork`, `recipe_variants`) in one transaction and the
  detail page switches between Original and variants. Notes/rating use
  `PATCH /api/recipes/[id]/meta`; `/fridge` sends the saved catalog to DeepSeek and
  validates returned ids before rendering matched/missing chips; imports are
  enriched with tags, cuisine, meal, times, and AI macros when missing (source
  nutrition wins). Live checks covered dairy-free/spicier variant saves, notes,
  fridge ranking, and photo-enrichment.
- **Packaging:** multi-stage `Dockerfile` on `node:22-bookworm-slim` with
  `output: "standalone"`, native build tools only in the builder, migrations and
  `public/` copied into the runner, non-root `nextjs` user, and an entrypoint that
  fixes bind-mount ownership before dropping privileges. `compose.yaml` is a single
  `opskrifter` service on `3000:3000` with `./data:/app/data`, env passthrough, and
  a Node `HEALTHCHECK` against `/api/health`. `README.md` covers local dev, env,
  Docker, Dockge deployment, backups, auth, HTTPS/Wake Lock, YouTube fallback, and
  tests. `.dockerignore` keeps source, migrations, and public assets while excluding
  personal data, env files, tests, and artifacts.
- **Optional auth:** `APP_PASSWORD` enables a login wall through `src/proxy.ts`.
  `src/lib/auth.ts` issues a 30-day HMAC-SHA256 cookie signed with
  `SESSION_SECRET || APP_PASSWORD`; `/login`, `/api/auth/login`, `/api/auth/logout`,
  `/api/health`, and static assets stay public. API calls without a session return
  `401 UNAUTHORIZED`; pages redirect to `/login?next=...`. `/login` is
  `force-dynamic` so runtime auth config is respected.
- **E2E:** Playwright runs the standalone production build on port 3100 with a
  disposable `.e2e-data` database and 3 seed recipes, at 1440×900 and 390×844.
  8 tests × 2 projects pass **16/16**, covering library/search/tags, scaling and
  inline amounts, Cook Mode check-offs and persistence, timer controls, manual
  create/edit/delete, import validation, missing-key errors, theme persistence
  (including system-dark first paint), English/Danish switching, recipe content
  staying untranslated, overflow, and console errors.
- **Gate:** 74 Vitest tests in 12 files; `npm run typecheck`, `npm run lint`,
  `npm run test`, `npm run build`, and `npm run test:e2e` pass. Auth smoke against
  the standalone server verified public health, login redirect, `401` API,
  wrong-password rejection, successful cookie login, and authenticated library.
- **PDF import (post-Phase 5):** `/api/import/pdf` accepts a 20 MB PDF,
  validates `%PDF-`, extracts up to 40 pages / 120k characters with MuPDF.js, and
  uses DeepSeek text extraction when meaningful text exists. Scanned/image-only
  PDFs render up to 6 pages at 150 DPI, re-encode with sharp, and go to DeepSeek
  vision. It is a first-class import tab and saves through the same editable
  preview. `pdf-text` and `pdf-ocr` methods; `sourceType: "pdf"`. Typecheck, lint,
  74 Vitest tests, production build, and 16/16 Playwright E2E pass. Live AI
  extraction was blocked at the time by an expired key returning 401; the AI path
  itself is verified (see "Live deployment check" below).
- **Theme & language (post-Phase 5):** class-based dark mode with a warm charcoal/
  forest palette overrides every design token; the root layout reads
  `opskrifter_theme` so server HTML already has `.dark`, and a pre-paint script
  reconciles localStorage/`prefers-color-scheme`. A 44px Sun/Moon toggle writes
  the cookie + localStorage. `src/lib/i18n.ts` holds typed English/Danish
  dictionaries and `t`/`tCount`; `I18nProvider` + `useI18n` cover client islands,
  `getTranslator()` covers server components, the header has a 44px EN/DA toggle,
  and `<html lang>` follows `opskrifter_lang`. All chrome, forms, Cook Mode,
  import, fridge, notes, AI dialog, login, error and 404 copy is localized;
  recipe content and AI output stay exactly as stored. Unit formatting stays
  Danish in both languages.
- **Controlled tags (follow-up):** `src/db/tag-cleanup.ts` is the shared core.
  `getDbState()` runs it automatically once per process after migrations and
  before the first database access when recipes exist, rewriting only the
  `tags` table in a transaction when rows change. The automatic pass needs only
  the standalone runtime (no `src/`, `tsx`, or devDependencies) and catches/logs
  failures so startup and `/api/health` keep working. The CLI
  `npm run db:tags:cleanup` opens the DB with `skipTagCleanup: true`, prints the
  dry-run, and creates `data/recipes.db.bak-before-tag-cleanup` before apply.
  The local vault already has that backup from the earlier manual run.
- **Blocked-site import fallback (post-Phase 5):** `fetchImportPage()` in
  `src/lib/import/page.ts` tries a direct SSRF-safe fetch, then headless Chromium
  through a local CONNECT/HTTP guard proxy (`browser.ts`, `guard-proxy.ts`) that
  validates DNS once and blocks private addresses, then a Wayback Machine
  snapshot (`archive.ts`) with a dated warning. Challenge detection lives in
  `blocked.ts`; `SITE_BLOCKED` maps to 502. Playwright/Chromium is bundled in the
  Docker runner under `/app/.playwright`; `IMPORT_BROWSER_DISABLED=1` skips the
  browser. Live checks: gourministeriet.dk imported via Chromium with 14
  ingredients/6 steps, and via archive-only with the 2026-07-16 warning. 101
  Vitest tests in 17 files; typecheck, lint, and build pass.
- **PDF render hardening (post-Phase 5):** `pdfRenderScale()` in
  `src/lib/import/pdf.ts` clamps the render scale so a single page's pixmap stays
  within `MAX_RENDER_PIXELS` (12 Mpx, ~36 MB as DeviceRGB) before
  `page.toPixmap()`. The page box comes from the uploaded PDF, so the old fixed
  `150/72` factor let a few-KB crafted file force multi-gigabyte pixmap and
  `asPNG()` allocations across the six rendered pages. A4/Letter/A3/A2 still
  render at 150 DPI, larger boxes are downscaled instead of rejected, degenerate
  boxes are skipped, and the upload stays capped at 20 MB. The image import paths
  already had sharp's `limitInputPixels: 40_000_000`. 104 Vitest tests in 18
  files; typecheck, lint, and the new `pdf.test.ts` pass. Production build
  unverified locally: a stale `.next/node_modules` artifact makes `next build`
  fail with EPERM until `.next` is removed.
- **Live deployment check (2026-12-07):** the image is now built and run locally,
  on Windows 11 with Docker Desktop (Engine 29.10.1, Compose v5.8.1, buildx
  v0.39.0, Linux containers). `docker build` from the repo and
  `docker compose up -d --build` from the Dockge-shaped stack both pass; BuildKit
  cloned `main` at `00de61c`, i.e. the deployment path, not the working tree.
  Verified: `HEALTHCHECK` reaches `healthy`; `/api/health` reports
  `database: "ok"` and `aiConfigured: true`; migrations create every table on the
  bind mount; the entrypoint drops to `nextjs` and writes `/app/data`; `sharp`
  encodes WebP in the runner; `mupdf` loads through `import()` so
  `POST /api/import/pdf` returns `400 INVALID_PDF` for a page-less PDF rather than
  a module error; Chromium and the headless shell are present under
  `/app/.playwright`. With `APP_PASSWORD` set, `/` redirects `307` to `/login`,
  `/api/recipes` returns `401`, a wrong password returns `/login?error=1`, and the
  correct one sets a 30-day `HttpOnly` cookie and renders `200`. A live
  `POST /api/recipes/[id]/ai-modify` returned a proposal in ~3.2 s
  (`mælk` → `laktosefri mælk`), so the DeepSeek key and model path work.
- **YouTube captions (post-Phase 5):** YouTube stopped serving
  `/api/timedtext` to non-browser clients — it answers `200` with an empty body
  and `text/html` unless the player attaches a proof-of-origin token, so every
  import fell back to the description with a "captions could not be downloaded"
  warning. `src/lib/import/youtube.ts` now reads the transcript panel through
  `youtubei/v1/get_panel` (`panelId: "PAmodern_transcript_view"`) and walks the
  response for `transcriptSegmentViewModel.simpleText`. The endpoint's `params`
  is protobuf (field 149 wrapping `{1: videoId, 3: 4}`) and is built from the
  video id by `transcriptPanelParams()`, so captions work even when the watch
  page itself is blocked; the client key/version come from the page with
  hard-coded fallbacks. `safeFetch` gained `method`/`body` for the POST, still
  behind the SSRF guard. Caption failures now produce one warning instead of
  two. 107 Vitest tests in 17 files; typecheck, lint, and build pass; a live
  `/api/import/youtube` call returned `method: "youtube-captions"` with no
  warnings.
- **YouTube amount estimation (post-Phase 5):** the reported gap was a real
  one — a video whose description lists bare ingredients and whose host measures
  by eye ("lidt smør", "sådan cirka"). The extractor correctly returned nulls, so
  the fix is a second pass: `estimateMissingAmounts()` (label `amount estimate`,
  `reasoning_effort: low` by default, 2 000 tokens) proposes one amount per gap,
  and `src/lib/import/estimate-amounts.ts` decides what survives (see §7). The
  flag lives in `ingredients.amount_estimated` (migration
  `0001_curvy_rattler`), survives `recipeToInput`/variant copies, and is cleared
  per row when a human edits the amount in the form. `formatIngredientAmount()`
  prefixes `ca.`, the ingredients panel shows the `view.amountsEstimated` legend
  when any row is estimated, and the import preview warns
  `N amounts were estimated by AI`. Verified: 116 Vitest tests in 18 files,
  typecheck, lint; the working tree builds in Docker (`docker build -t
  opskrifter:local-test .`), the migration adds the column on a fresh bind mount,
  and a live `importRecipeFromYoutube` on the reported video returned 7 estimated
  amounts with one warning. Editing 200 → 250 in the browser cleared that row's
  `ca.` while the untouched row kept it.
- Project tree is committed and in sync with `origin/main`; `data/`,
  `.e2e-data/`, `.env*` stay ignored.


<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
