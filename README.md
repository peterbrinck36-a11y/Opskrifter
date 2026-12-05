# Opskrifter

A self-hosted recipe vault for the recipes you actually cook. Import from a URL,
a cookbook photo, a YouTube video, or type one in by hand — everything is stored in
one database shape and rendered by the same calm, distraction-free layout.

Built for a single household and deployed as one container with Dockge. The
interface is available in English and Danish, with a light and dark theme; kitchen
units always stay Danish (`g`, `dl`, `spsk`, `tsk`, `stk`, `°C`).

## Features

- **One unified recipe layout.** Blog imports, photo OCR, PDF imports, YouTube imports, AI
  variants, and manual recipes all use the same cards, detail page, and Cook Mode.
- **URL import.** Readability extracts the page text and DeepSeek structures the
  recipe. Scraped HTML is never stored or rendered.
- **Blocked-site fallback.** If a site rejects direct fetches with Cloudflare or
  similar bot protection, the import retries in a sandboxed headless Chromium.
  If that also fails, a Wayback Machine snapshot is used with an explicit,
  dated warning that the page may have changed.
- **Photo & cookbook OCR.** Upload a JPEG, PNG, WebP, GIF, or AVIF photo and edit
  the extracted recipe before saving.
- **PDF import.** Upload a cookbook or recipe PDF. Text PDFs are read directly; scanned pages are rendered and sent to DeepSeek vision. Up to 20 MB, 40 text pages, or 6 rendered scan pages.
- **YouTube import.** Uses captions when available and falls back to the video
  description with an explicit warning.
- **Local image archive.** Hero images are re-encoded to WebP (1600 px + 640 px
  thumbnail) and stored in `data/images`. Dead source links cannot break a recipe.
- **One-click photo changes.** Add, replace, or remove a recipe's photo directly
  on its page. Uploads are re-encoded to WebP and old files are cleaned up when
  no linked variant still uses them.
- **Danish kitchen units.** US imports are converted on ingest (`cups → dl`,
  `oz/lb → g`, `tbsp/tsp → spsk/tsk`, `°F → °C`). Amounts use fractions and a
  decimal comma (`2,4 dl`, `1½ tsk`).
- **Serving scaler.** ½×, 1×, 2×, 3×, or a custom 0.1–20 factor. Ingredient
  amounts and inline amounts inside steps update live.
- **Cook Mode.** Fullscreen, extra-large type, Wake Lock, ingredient/step
  check-offs persisted per session, progress counter, and clickable duration pills.
- **Multi-timer dock.** Start timers from any step; pause, reset, or remove them.
  A Web Audio chime and browser notification fire when a timer finishes. Timers
  keep running in a compact dock when Cook Mode is closed.
- **Modify with AI.** Ask for a dairy-free version, an air-fryer adaptation, or a
  substitution; review the proposed changes and save the result as a linked variant.
- **Kitchen notes & rating.** Personal notes and a 1–5 star rating per recipe.
- **Smart Fridge Search.** Describe what you have; DeepSeek ranks saved recipes and
  shows matched and missing ingredients.
- **Auto-tags & macros.** Imported recipes are enriched with tags, cuisine, meal
  type, times, and per-serving nutrition when those fields are missing. AI macros
  are visibly marked as AI-estimated; source-provided nutrition wins.
- **Controlled tags.** Every recipe carries at most five tags from a fixed
  cuisine / meal / diet / method / dish-type vocabulary (`src/lib/tags.ts`).
  Aliases such as `aftensmad`, `glutenfri` or `one pan` collapse into their
  canonical English tag; ingredients, difficulty, seasons and mood words are
  dropped instead of becoming filters. Cards show three tags, detail pages five,
  and the home filter row shows the eight most-used tags plus a compact
  **More filters** disclosure.
- **Light & dark theme.** A warm paper theme and a warm charcoal/forest dark theme.
  The Sun/Moon toggle in the header remembers your choice; first visits follow
  your operating system preference.
- **English & Danish interface.** The EN/DA header toggle translates all UI
  chrome — navigation, forms, hints, empty states, Cook Mode, import, fridge,
  notes and dialogs. Your recipes, tags, notes and AI output stay exactly as
  stored, and quantities keep Danish units and the decimal comma.
- **Optional shared-password gate.** Set `APP_PASSWORD` to protect the whole vault.

## Stack

| Concern | Choice |
| --- | --- |
| Framework | Next.js 16 App Router, React 19, TypeScript 5.9 |
| Styling | Tailwind CSS 4 (CSS-first, class-based dark mode) |
| Interface | Typed English/Danish dictionaries, client provider + server helpers |
| Theme | `.dark` on `<html>`, cookie + localStorage, system default |
| Database | SQLite via `better-sqlite3` + Drizzle ORM |
| Validation | Zod 4 |
| AI | Official `openai` SDK → DeepSeek `deepseek-flash` |
| Scraping | `cheerio`, `@mozilla/readability`, `jsdom`, `undici` |
| Images | `sharp` → local WebP |
| Tests | Vitest + Playwright |

The app is a single Next.js process. SQLite and images live under `DATA_DIR`
(`/app/data` in Docker); there is no separate database service.

## Theme and language

Both preferences are per-browser and need no account:

- **Theme** is stored in the `opskrifter_theme` cookie (1 year) and mirrored to
  `localStorage`. The root layout reads the cookie so the correct `.dark` class is
  already on `<html>` in the server HTML; a tiny pre-paint script reconciles
  `localStorage`/`prefers-color-scheme` so the first visit never flashes.
- **Language** is stored in the `opskrifter_lang` cookie (1 year) and mirrored to
  `localStorage`. The server layout sets `<html lang="en|da">`; the header toggle
  updates the cookie and calls `router.refresh()` so server components re-render
  in the new language.

Translation only affects interface copy. Recipe titles, descriptions, ingredients,
steps, tags, personal notes and AI output are never translated. Kitchen units and
numbers stay Danish in both languages (`2,4 dl`, `180 °C`, `spsk`).

## Local development

Requirements: Node.js 22+ and npm.

The blocked-site fallback uses Playwright's Chromium. Install it once for local
development; the Docker image installs it automatically:

```bash
npx playwright install chromium
```

```bash
git clone https://github.com/peterbrinck36-a11y/Opskrifter.git
cd Opskrifter
npm install
cp .env.example .env.local
```

Edit `.env.local`:

```dotenv
DEEPSEEK_API_KEY=sk-your-key
DATA_DIR=./data
PORT=3000
```

Then create the database and load the sample recipes:

```bash
npm run db:migrate
npm run db:seed
npm run dev
```

Open <http://localhost:3000>. The seed is idempotent; `npm run db:seed -- --force`
deletes all recipes and reseeds the three samples.

Existing tag rows are canonicalized automatically on the first database access
after a deploy or restart when the vault has recipes. This runs inside the
standalone server after migrations, needs no `src/`, `tsx`, or dev dependency,
and is idempotent: a second access finds nothing to change. The automatic pass is intentionally
destructive only for tag rows — it rewrites only `tags` and never touches
recipes, ingredients, steps, images, notes, variants, or auth. If cleanup fails,
the server logs the error and keeps the existing tags so health and startup are
not blocked.

The CLI remains available for dry-run inspection and manual cleanup:

```bash
npm run db:tags:cleanup
npm run db:tags:cleanup -- --apply
```

The dry-run prints each recipe's before/after tags and the dropped values without
writing. The apply run creates `data/recipes.db.bak-before-tag-cleanup` before
rewriting the `tags` table in one transaction, and keeps an existing backup
rather than overwriting it. A backup from the earlier local cleanup already
exists at that path.

`data/` and `.env.local` are gitignored. Your personal recipes and API key never
belong in Git.

### AI key

Create a key at <https://platform.deepseek.com>. It is read only on the server.
Never rename it to `NEXT_PUBLIC_*`.

Without a key the vault still works for manual recipes, browsing, scaling, Cook
Mode, and timers. URL imports, photo OCR, YouTube extraction, AI variants, fridge
search, and enrichment return a clear `503 AI_NOT_CONFIGURED` error instead of
failing silently.

## Docker Compose (local or any Docker host)

```bash
cp .env.example .env
# edit .env and set DEEPSEEK_API_KEY (and optionally APP_PASSWORD)
docker compose up -d --build
```

Open <http://localhost:3000>. The health endpoint is
<http://localhost:3000/api/health>.

The container:

- runs the Next.js standalone server on port `3000`;
- persists `./data` to `/app/data` (SQLite + images);
- builds native modules (`better-sqlite3`, `sharp`) in the build stages only;
- ships headless Chromium (a few hundred MB) for sites that block plain HTTP
  imports;
- starts as root just long enough to fix ownership of the bind mount, then drops
  to the unprivileged `nextjs` user;
- includes a Docker `HEALTHCHECK` against `/api/health`.

To stop:

```bash
docker compose down
```

`docker compose down -v` is not needed and will not remove the bind-mounted
`./data` directory.

## Deploy with Dockge

Dockge runs each stack from its own directory. This compose file builds from the
repository (`build: .`), so the stack directory must contain the source code,
`Dockerfile`, and `drizzle/` — not just `compose.yaml`.

### 1. Put the repository in the Dockge stacks directory

On the Docker host (the default Dockge stacks path is `/opt/stacks`):

```bash
cd /opt/stacks
git clone https://github.com/peterbrinck36-a11y/Opskrifter.git opskrifter
cd opskrifter
cp .env.example .env
```

Edit `.env`:

```dotenv
DEEPSEEK_API_KEY=sk-your-key
APP_PASSWORD=a-long-shared-password
SESSION_SECRET=a-random-32-plus-character-string
```

Generate a session secret with:

```bash
openssl rand -hex 32
```

`SESSION_SECRET` is recommended when `APP_PASSWORD` is set; if it is empty the
password itself is used to sign the cookie. Changing either value invalidates
existing sessions.

### 2. Add the stack in Dockge

1. Open Dockge and choose **New Stack**.
2. Name it `opskrifter`.
3. If Dockge offers to scan an existing directory, point it at
   `/opt/stacks/opskrifter`; otherwise paste the contents of `compose.yaml` below.
4. Confirm the compose path is `/opt/stacks/opskrifter/compose.yaml`.
5. Click **Deploy**.

The included compose file:

```yaml
services:
  opskrifter:
    build:
      context: .
      dockerfile: Dockerfile
    image: opskrifter:latest
    container_name: opskrifter
    restart: unless-stopped
    init: true
    ports:
      - "3000:3000"
    environment:
      DATA_DIR: /app/data
      PORT: 3000
      DEEPSEEK_API_KEY: ${DEEPSEEK_API_KEY:-}
      APP_PASSWORD: ${APP_PASSWORD:-}
      SESSION_SECRET: ${SESSION_SECRET:-}
    volumes:
      - ./data:/app/data
    healthcheck:
      test:
        - CMD
        - node
        - -e
        - "fetch('http://127.0.0.1:3000/api/health').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"
      interval: 30s
      timeout: 5s
      retries: 3
      start_period: 20s
    stop_grace_period: 20s
```

Dockge places the persisted database and images in
`/opt/stacks/opskrifter/data/`. Back that directory up.

### 3. First start

Open `http://<host>:3000`. If `APP_PASSWORD` is set, you will be asked to unlock
the vault. The cookie is HTTP-only, SameSite=Lax, and lasts 30 days. Use the lock
button in the header to sign out.

If something fails, check:

```bash
docker compose logs -f opskrifter
curl http://127.0.0.1:3000/api/health
```

A healthy response looks like:

```json
{"status":"ok","database":"ok","aiConfigured":true,"version":"0.1.0","latencyMs":1}
```

### Updating

```bash
cd /opt/stacks/opskrifter
git pull
docker compose up -d --build
```

Migrations run automatically at first database access. Existing recipes and
images stay in `./data`.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DEEPSEEK_API_KEY` | For AI features | Server-side DeepSeek key. Never exposed to the browser. |
| `DATA_DIR` | No | SQLite + image directory. Default `./data` locally, `/app/data` in Docker. |
| `PORT` | No | HTTP port. Default `3000`. |
| `APP_PASSWORD` | No | Enables the shared-password login wall when non-empty. |
| `SESSION_SECRET` | Recommended with auth | HMAC secret for the 30-day session cookie. Falls back to `APP_PASSWORD`. |
| `IMPORT_BROWSER_DISABLED` | No | Set to `1` to skip the headless-Chromium fallback and go straight to the archived-copy fallback. |

Do not commit `.env`, `.env.local`, or `data/`.

## Data, backup, and restore

Everything personal lives in `DATA_DIR`:

```
data/
  recipes.db          SQLite database (WAL mode)
  recipes.db-wal
  recipes.db-shm
  images/             archived WebP heroes and thumbnails
```

Stop the container before copying for the cleanest backup:

```bash
docker compose stop opskrifter
tar -czf opskrifter-backup-$(date +%F).tar.gz data
docker compose start opskrifter
```

Restore by stopping the stack, replacing `data/` with the backup contents, and
starting again. Keep the `images/` directory with the database — recipes reference
image filenames.

## Tests and verification

```bash
npm run typecheck   # tsc --noEmit
npm run lint        # ESLint flat config
npm run test        # Vitest: units, scaling, timers, SSRF, import, AI parsing, auth
npm run build       # production build
npm run verify      # typecheck + unit tests + build
```

End-to-end tests run against a **standalone production server** on port `3100`
with an isolated `.e2e-data` directory. They never touch your personal `data/`.

```bash
npx playwright install chromium   # once
npm run test:e2e                  # builds, seeds, starts :3100, runs 8 tests x 2 viewports
```

The E2E suite covers the library/search/tags, scaling, inline step amounts, Cook
Mode check-offs and persistence, timer start/pause/reset/remove, manual
create/edit/delete, import-page validation, missing-key error handling, theme
toggling/persistence (including a system-dark first visit), English/Danish
switching with recipe content left untranslated, and horizontal-overflow/
console-error checks at 1440×900 and 390×844.

## Project structure

```
src/app/                 App Router pages and API route handlers
src/components/          RecipeCard, RecipeView, RecipeInteractive, forms, modals,
                         I18nProvider, ThemeToggle, LocaleToggle
src/db/                  Drizzle schema, lazy SQLite, queries, seed, migrations
src/lib/schemas/         Zod contracts (request/AI/domain single source of truth)
src/lib/ai/              DeepSeek client, extraction, enrichment, modification, fridge
src/lib/import/          SSRF-safe fetch, Readability, images, URL/YouTube/photo
src/lib/                 Units, scaling, timers, step ingredients, auth, formatting,
                         i18n.ts/i18n-server.ts, theme.ts
drizzle/                 Generated SQL migrations (copied into the image)
data/                    Runtime data, gitignored
```

## Security notes

- `DEEPSEEK_API_KEY` is server-only and never sent to the browser.
- URL imports are SSRF-guarded: http(s) only, DNS resolved and validated at
  connection time, private/loopback/link-local addresses rejected, redirects
  re-validated, and response size/time capped.
- PDF uploads are capped at 20 MB and checked for the `%PDF-` signature before
  MuPDF parses them; page counts and extracted text are capped.
- Uploaded images are magic-byte sniffed, size-limited, re-encoded with `sharp`,
  and served through an allowlisted filename route. SVG is rejected.
- Scraped HTML is never rendered; all recipe text is stored as structured data
  and escaped by React.
- The auth cookie is HTTP-only. For access outside a trusted LAN, put the
  container behind HTTPS (Caddy, Traefik, Nginx Proxy Manager, or similar).

## Known limitations

- **PDF scans use vision.** Text PDFs are read directly; scanned PDFs require
  DeepSeek and render only the first 6 pages for extraction.
- **Wake Lock and notifications require a secure context.** They work on
  `localhost` and HTTPS, but are blocked on plain-HTTP LAN addresses. Cook Mode
  still works; the badge reports the wake-lock state.
- **YouTube captions are not always available.** YouTube often returns empty
  auto-generated caption bodies. The importer then uses the description and shows
  a warning in the preview.
- **Blocked sites use more resources.** The container includes Chromium, so the
  image is larger and a browser import uses more memory and time than a normal
  fetch. Set `IMPORT_BROWSER_DISABLED=1` to skip it. The archived-copy fallback
  can return an outdated page; the import preview shows the snapshot date and
  asks you to review it.
- **AI nutrition is an estimate.** It is labeled AI-estimated and can be edited.
- **Single-user by design.** There are no accounts, sharing, or per-user data
  isolation.
- **Only the interface is translated.** Recipe content and AI output stay in the
  language they were saved in; units and quantities remain Danish in both UI
  languages.
- **SQLite is single-process.** Run one container only; do not scale replicas
  against the same database file.
