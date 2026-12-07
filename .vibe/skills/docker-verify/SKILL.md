---
name: docker-verify
description: Load when building, running, verifying or debugging the Opskrifter Docker image, compose stack or Dockge deployment on this Windows machine. Covers the local harness in "docker test", the Low-integrity sandbox workarounds (DOCKER_HOST, DOCKER_CONFIG, TMP), and the expected pass criteria.
---

# Verify the Opskrifter container locally

Run this before claiming any Docker, compose or deployment change works, and
before saying the image is tested. Never report success without a real build and
run.

## Why this is not a plain `docker build`

Vibe's shell runs at **Low mandatory integrity** on this machine. Docker
Desktop's named pipe and the WSL service both refuse low-integrity callers, so:

- the engine is reached over `tcp://localhost:2375` (Docker Desktop → Settings →
  General → "Expose daemon on tcp://localhost:2375 without TLS");
- everything Docker writes must go inside the writable harness folder
  `C:\Users\peter\Documents\docker test`, because `~\.docker` and `%TEMP%` are
  medium-integrity and reject writes.

## Environment for every command

```bash
D=/c/Users/peter/AppData/Local/Programs/DockerDesktop/resources/bin/docker.exe
export DOCKER_HOST=tcp://localhost:2375
export DOCKER_CONFIG="/c/Users/peter/Documents/docker test/.docker"
export TMP="C:/Users/peter/Documents/docker test/tmp"
export TEMP="C:/Users/peter/Documents/docker test/tmp"
```

Check the endpoint first: `curl -s http://localhost:2375/_ping` returns `OK`.
No answer means the setting is off — ask the user to enable it, and tell them to
disable it again afterwards (unauthenticated root-equivalent access for any
local process, browser pages included).

## The stack that matters

`C:\Users\peter\Documents\docker test\compose.yaml` mirrors the Dockge stack on
the TrueNAS server: `context: https://github.com/peterbrinck36-a11y/Opskrifter.git#main`,
`pull_policy: build`, `.env` passthrough, `./data:/app/data`, port 3000. Verify
with that file, not with the repo's `compose.yaml`, so the deployment path is what
gets tested.

```bash
cd "/c/Users/peter/Documents/docker test"
$D compose up -d --build 2>&1 | tee dockge-mirror.log
$D compose down
```

BuildKit prints the cloned commit (`#2 00de61c3… refs/heads/main`). If it differs
from `git log --oneline -1` in the repo, the change is not pushed — say so, since
`pull_policy: build` deploys `main` only.

A quick build-only check of the working tree:

```bash
cd /c/Users/peter/Documents/GitHub/Opskrifter
$D build --progress=plain -t opskrifter:local-test . 2>&1 | tee "/c/Users/peter/Documents/docker test/build.log"
```

## Pass criteria

Do not stop at "container started". Check all of these:

1. `$D inspect --format '{{.State.Health.Status}}' opskrifter` → `healthy`
   (the healthcheck has `start_period: 40s`; wait it out).
2. `curl -s localhost:3000/api/health` → `{"status":"ok","database":"ok"}` and
   `aiConfigured` matching whether `.env` carries a key.
3. `ls data/` → `recipes.db` and `images/` on the host: persistence works.
   Tables: `$D exec opskrifter node -e "const D=require('better-sqlite3');…"`
   should list `recipes, ingredients, steps, tags, recipe_variants,
   __drizzle_migrations`.
4. Native deps in the runner, not just in the builder:
   `$D exec opskrifter node -e "require('sharp')({create:{width:8,height:8,channels:3,background:'#1f4d3a'}}).webp().toBuffer().then(b=>console.log(b.length))"`
   and `POST /api/import/pdf` on a page-less PDF returning `400 INVALID_PDF`.
5. Playwright present: `$D exec opskrifter sh -c 'ls /app/.playwright'`.
6. With `APP_PASSWORD` set: `/` → `307 /login`, `/api/recipes` → `401`, wrong
   password → `303 /login?error=1`, correct password → `303 /` plus an
   `HttpOnly` cookie, then `/` renders `200`.
7. A real AI call when a key is configured — `POST /api/recipes/{id}/ai-modify`
   with `{"prompt":"…"}` returns a proposal. It needs a recipe first
   (`POST /api/recipes`, and a session cookie when auth is on).

Never print the API key, `APP_PASSWORD` or `SESSION_SECRET`: write `.env` with
`umask 077`, mask values with `sed -E 's/=.*/=<hidden>/'`, and keep the file out
of the repo.

## Traps that look like bugs but are not

- **`open C:\Users\peter\.docker\buildx\.lock: Access is denied`** — low integrity.
  The redirected `DOCKER_CONFIG` must also hold the plugins: `docker-buildx.exe`
  and `docker-compose.exe` copied from
  `…\DockerDesktop\resources\cli-plugins\` into `.docker/cli-plugins/`, or `docker
  build` silently falls back to the legacy builder and rejects `--progress`.
- **`open C:\Users\…\Temp\.tmp-compose-build-metadataFile-…: Access is denied`** —
  compose failed *after* a successful build. Set `TMP`/`TEMP` as above.
- **`unknown shorthand flag: 'f' in -f`** — the `docker` shell wrapper mangles
  `compose` flags under Git Bash. Call `docker.exe` directly.
- **`DATA_DIR` becomes `C:/Users/…/Git/app/data`** — MSYS path conversion rewrote
  `-e VAR=/container/path`. Use `MSYS_NO_PATHCONV=1`.
- **`require('mupdf')` → `ERR_REQUIRE_ASYNC_MODULE`** — it is ESM with top-level
  await; probe it with `import()`. The app already does.
- **Ownership inside a Windows bind mount shows the Windows user** and `chown` is
  a no-op there; ownership matters only for paths baked into the image.

## Clean up

`$D compose down` (and `$D rm -f <name>` for ad-hoc containers), then confirm the
port is released. Leave `data/`, `build.log`, `dockge-mirror.log` in the harness
folder; delete session cookies. Remind the user to switch the 2375 exposure off.
