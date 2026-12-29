# End-to-end test profiles

Audience: Frontend developers and testers.
Status: active.
Applies to: TPF Workbench Next.js frontend.
Last verified: 2026-12-28 (access walk area by area, accessibility of the admin frame, `ownAdmin.ts`); 2026-12-24 (accessibility profile: whole public page, `color-contrast` blocks, `e2e/a11y/styles.spec.ts` puts every public web style on a page or on the reasoned list); 2026-12-23 (CI jobs run on `ubuntu-latest`; workflows pin Redis 8; Node of `setup-node` is 26); 2026-12-23 (named spec replaces the folder; the empty `plugin` profile is gone; a request of two seconds or more is logged as `[slow request]`; the test database is MySQL 8.4, D345); 2026-12-22 (`e2e:up` opens no windows, drops an untrusted `next dev` cache, stops when the helpers run away); 2026-12-19 (access walk verbs `tick` and `untick`); 2026-12-17 (debug and Xdebug off); 2026-12-15 (own opcache per stack); 2026-12-10 (access walk: screens by `canOpenAdminScreen`, the language switch exception; earlier: kept-alive stack isolated from the profile runs; exclusive start, honest stop, console-rule self-test; profile build excludes `.next/dev`).
Source of truth: `scripts/e2e-stack.mjs` (`PROFILES`, `up`, `down`), `scripts/e2e-playwright-args.mjs`, `scripts/php-server-router.php`, `scripts/e2e-stack-lifecycle.mjs`, `scripts/e2e-stack-shared.mjs`, `scripts/test-dev.mjs`, `e2e/utils/shots.ts`, `package.json`, `e2e/`.

Every Playwright suite runs through one harness, `scripts/e2e-stack.mjs`. It starts the test services, resets the test database, starts the backend and the built frontend, runs the suite and stops everything again. A profile is a spec folder plus one line in `PROFILES` plus one npm script. For a quick look at a screen while you work, the same harness also keeps a stack alive between runs (next section).

| Profile | Command | Folder | What it proves |
| --- | --- | --- | --- |
| golden | `npm run test:golden` | `e2e/golden` | The form → action → job golden flow |
| a11y | `npm run test:a11y` | `e2e/a11y` | axe-core accessibility of the four core screens, the admin frame and every public web style |
| visual | `npm run test:visual` | `e2e/visual` | Visual regression against the committed Linux baselines |
| admin | `node scripts/e2e-stack.mjs admin` | `e2e/admin` | Admin screens |
| access | `npm run test:access` | `e2e/access` | Least privilege: restricted people see and open only what their rights allow |

Name one spec to run only that: `npm run test:golden -- e2e/golden/form-list.spec.ts`. A request of two seconds or more is written to the backend log as `[slow request]`.

## The accessibility profile

`npm run test:a11y` runs `e2e/a11y`. Public pages are audited whole (`expectNoSeriousA11yViolationsWhole`); admin pages still audit `main`, except the frame test, which audits the whole document. `color-contrast` blocks. Serious and critical findings fail the run.

`e2e/a11y/a11y.spec.ts` checks the login page, the QA form page, the admin page editor, the plugin manager, and the frame of the admin: the three menu layouts, open and collapsed, light and dark, in every colour, with drafts on and the list at the name open.

`e2e/a11y/styles.spec.ts` reads the public web styles from `@tpfwb/shared/registry`, creates one published `qa_` page per style category through the admin API, opens each page as a guest, and deletes the pages. Nested styles sit inside their parent; form inputs sit inside `form-log`. A style that cannot stand on a public page is listed in `CANNOT_STAND_ALONE` with its reason. A new public web style that is in no page and not on that list fails the spec. The same file also checks the skip-link keyboard path, video captions with a transcript, and the publish warning for images without alternative text.

Overrides (ports, external stack, skipping steps) are listed at the top of `scripts/e2e-stack.mjs`. The backend is found at `TPFWB_BACKEND_DIR`, else the sibling `../tpfwb-backend`. If port 3000 is taken (for example by `next dev`), set `TPFWB_E2E_FRONTEND_PORT`.

Workers: the `access` profile always runs one Playwright worker, and the `golden` profile does on Windows. The backend of the stack there is the single-threaded `php -S`, which answers one request at a time; the default of about nine workers makes sign-ins, saves and live notices time out, and a failing test of a serial group hides the tests after it (the run then reports many "did not run", F325). Elsewhere the backend serves four requests at once and CI sets one worker, so Playwright's own default applies. `-- --workers=N` after the profile overrides the choice.

## The access profile (least-privilege walk)

`e2e/access/least-privilege.spec.ts` signs in as the seeded restricted QA personas (backend `QaBaselineFixture` and `QaAccessPersonaFixture`; password from `QA_USER_PASSWORD`) through the real login form:

- One read-only person per distinct `admin.<area>.read` of the screen registry (`src/config/admin-screens.ts`): `qa.read.<area-with-dashes>@tpfwb.test`.
- `qa.readupdate@tpfwb.test`: every read and update right, the view bit only on the QA page `qa-feedback` and the QA group `qa_access_group`.

For each person the walk opens `/admin` (the only `page.goto`), waits until the admin menu is built (`AdminShell` sets `aria-busy` on its `Admin navigation` landmark while it still waits for the person's rights and the page list; F430), checks that the menu shows exactly the screens the person may open (`canOpenAdminScreen`: the screen's read right, and for Translations any one of its read rights, so every person with one of them also walks Translations), opens every one of them by clicking its menu entry, and fails when

- a screen is in the menu without its read right, or missing with it. The personas have the layout a new person starts with, the icon bar. An area's entries are in the document only while the area is shown, so the menu is read area by area (`openMenuArea`; an area opens its first screen at once);
- the menu itself (the actions above the entries, the items at the foot) or the list at the person's name has a write control without its right;
- a visible, enabled write control is shown without its right (one matcher in `e2e/utils/access.ts`: the verbs add, new, create, edit, save, delete, remove, upload, import, publish, unpublish, restore, execute, run, clear, invalidate, assign, duplicate, move, tick, untick; row-action menus are opened and read too). Exceptions are listed with their reason in `WRITE_CONTROL_EXCEPTIONS` (filter resets, the dry run, the "Edit <language> (<locale>)" language switch of a text editor) and `WRITE_CONTROL_RIGHTS`;
- the read/update person sees an edit control on the view-only page or group (F234, rule 4.11);
- any `/api/` answer is 400 or 403 during normal use, or 5xx at any time (the failure names the URL, the method and the screen). A 5xx cannot be expected away: a screen that stays empty because its data call failed says so (F430, F432). The live stream (`/api/auth/events`) is the exception: the CI job runs no Mercure hub, so it answers 503, which says nothing about the screen (F436).

The problems of one person are collected and reported together at the end of that person's test.

## Test database

The harness uses the database in `DATABASE_URL` when it is set (CI sets it to its MySQL 8.4 service). When it is not set (a developer machine), the harness starts `ci_mysql` of the backend's `docker-compose.migration.yml` (MySQL 8.4, strict `sql_mode`, port 3320, data in memory) and uses it, never the server named in the backend's `.env.test.local`: a local server with an empty `sql_mode` accepts writes that CI refuses (F432). With `TPFWB_E2E_SKIP_DOCKER=1` the harness starts nothing, so `ci_mysql` must already run. Symfony's test doctrine config appends `_test` (and `TEST_TOKEN` when set) to that database name. On a developer machine a profile run uses `…/tpfwb_e2e_gate` (final schema `tpfwb_e2e_gate_test`) and the kept-alive stack `…/tpfwb_e2e` (`tpfwb_e2e_test`), so the two never share a schema.

## Debug off

Every stack, profile run and `e2e:up` alike, runs its backend with `APP_DEBUG=0` and `XDEBUG_MODE=off`, like the backend's own tests. With debug on Symfony keeps a backtrace for every query and checks every file on each request. With debug off it also never notices changed code, so the harness deletes the backend's `var/cache/test` and `var/cache/dev` (fixture plugins are installed with it) before its first command, and `var/cache/test` again after the database reset, and compiles them anew.

A 500 then answers a general message; the cause is in the backend log. To read it in the browser, start the stack with `APP_DEBUG=1` in the shell.

## Fixture plugins (golden profiles)

The golden profile installs every backend `tests/fixtures/plugins/*/scripts/install-qa-fixture.mjs` before `php -S` starts (skip with `TPFWB_E2E_SKIP_FIXTURE_PLUGINS=1`; uninstall again on exit unless `TPFWB_E2E_KEEP_FIXTURE_PLUGINS=1`). Install runs under `APP_ENV=dev` (unsigned reviewed plugins), so the harness sets `TPFWB_QA_LIVE_DATABASE_URL` to the final test schema name (suite `DATABASE_URL` plus the doctrine `_test` suffix). The path is lowercase `fixtures`, matching git, so Linux CI finds the scripts.

After the servers stop, the profile run and `e2e:down` leave the backend's caches usable (F543): they delete `var/cache/test` and `var/cache/dev` before the uninstall (a container compiled while the plugin was installed names classes that the uninstall removes), delete `var/cache/dev` again afterwards and run `php bin/console cache:clear --env=test --no-debug`. Afterwards `TEST_TOKEN=sl2t APP_DEBUG=0 python concepts/tools/ci-env.py tpfwb-backend -- php bin/console about --env=test --no-debug` works without a manual cache clear. The uninstall of `tpfwb-qa-live` still prints `[ERROR] Handling "…UninstallPluginMessage" failed: Class "Humdek\QaLiveBundle\QaLiveCatalogue" not found`; the operation has already succeeded then (the bundle list and the lock file are clean), so the harness carries on.

## The kept-alive QA stack (`e2e:up`, `test:dev`, `e2e:down`)

A profile run builds the frontend and starts everything for each run, which is too slow for a loop of "change a screen, look at it". Three commands keep one stack alive instead:

| Command | What it does |
| --- | --- |
| `npm run e2e:up` | Starts the test services, resets and seeds the test database, starts the backend (`php -S` + harness router, `APP_ENV=test`) on port **8100** and `next dev` on port **3100**, warms them up and returns. It runs no Playwright. `-- --with-fixture-plugins` also installs the backend's fixture plugins; `-- --reset` stops a running stack and starts it again on a fresh database. It reports "up" only for a stack whose backend health and frontend answer. A second or simultaneous `e2e:up` starts nothing and says "already running" (exit 0) once that stack answers. |
| `npm run test:dev -- <specs>` | Runs the given spec files against that stack, without any reset. Without the state file it exits 1 with "start the QA stack: `npm run e2e:up`". A frontend edit shows in the next run: `next dev` recompiles it, nothing is restarted. |
| `npm run e2e:down` | Stops only what `e2e:up` started (read from the state file or, for a start that did not finish, from `runner.json`; a process whose number was reused by another program is left alone), checks that those processes ended and their ports are free, removes the fixture plugins it installed from the stack's backend copy and deletes the state file. It works from another terminal and when the processes are already gone. Docker stays up unless `TPFWB_E2E_STOP_DOCKER=1` (and then only when no profile run uses it). |

### Side by side with a profile run

The kept-alive stack and the profile runs (`test:golden`, `test:a11y`, …) own separate mutable resources, so you can start, use and stop either one in any order while the other runs; neither touches the other:

| Resource | Profile run (PR gate, as CI) | Kept-alive stack |
| --- | --- | --- |
| Ports | backend 8000, frontend 3000 | backend 8100, frontend 3100 |
| Database (final schema) | `tpfwb_e2e_gate_test` | `tpfwb_e2e_test` (the name it always had) |
| Redis (test Redis, host port 6380) | database 0 (the backend's env file) | database 5, emptied at start (`TPFWB_E2E_QUICK_REDIS_URL`) |
| Live-sync hub (test Mercure, shared container) | topic prefix of the env file | topic prefix `https://tpfwb.app/e2e-quick` (`TPFWB_E2E_QUICK_TOPIC_PREFIX`), so a notice of one never reaches pages of the other |
| Backend tree, Symfony cache, plugin files, real-hub flag | the backend checkout (`TPFWB_BACKEND_DIR`) | its own copy, `../.e2e-quick/backend` next to the repositories (`TPFWB_E2E_QUICK_BACKEND_DIR`), copied from the checkout at every start, leaving out `var`, `.git`, `node_modules`, `uploads`, `plugin-artifacts` and the plugin install files (the first copy takes about a minute) |
| Fixture plugins | installed into the checkout (golden, plugin) and removed at the end | only with `-- --with-fixture-plugins`, into the copy |
| Next output | `next build` + `next start` in `.next` | `next dev` in `.next/dev` (generated route types in `.next/dev/types` are removed only when no dev server runs) |
| Owned processes | its own servers | its runner, servers and the processes that hold its ports |

With `DATABASE_URL` set (CI) a profile run uses that URL, as before. Your edits stay visible: the frontend is not copied (`next dev` recompiles); an edit in the backend checkout shows in the kept-alive stack after the next `e2e:up --reset` (the copy is refreshed at every start, and the backend runs with `opcache.validate_timestamps=0`, as before). Every stack's backend has its own `opcache.cache_id`: on Windows all `php -S` processes of one user share one opcache, so without it a run served compiled routes and sources that an earlier, still running stack had cached. The Docker test services (MySQL, Redis, Mercure) are shared containers; a profile run's `TPFWB_E2E_STOP_DOCKER=1` leaves them up while the other stack still uses them.

`.e2e-stack/state.json` (git-ignored) holds `backendUrl`, `frontendUrl`, `mercureUrl`, `database`, `startedAt`, `fixturePlugins`, `pids` (`runner`, `backend`, `frontend`, and `backendServer` / `frontendServer`, the processes that hold the ports) and, for the people who read it, `backendDir`, `redisUrl` and `mercureTopicPrefix`; `.e2e-stack/up.log` and the server logs sit next to it. `test:dev` runs one Playwright worker on Windows (single-threaded `php -S`).

### Start, stop, failure and cleanup

- **One runner at a time.** The detached runner of `e2e:up` first binds the loopback port `3199` (`TPFWB_E2E_LOCK_PORT`) as a mutex before it changes anything; the operating system frees it however the runner ends, so there is no stale lock file. Starts that arrive while a runner holds it change nothing: they wait for that runner's stack and report it only if it answers. Docker bring-up is serialised the same way (port `3198`). A start from a second terminal during a start is safe.
- **A start that failed or crashed.** When a start fails, the runner stops what it started and writes `.e2e-stack/failure.json` (reason, what is left, retry command); `e2e:up` prints it. When the runner itself is killed, `.e2e-stack/runner.json` still names its processes and the ports: run `npm run e2e:down`, or just `npm run e2e:up`, which cleans those leftovers first (processes, fixture plugins) and refuses to continue if it cannot.
- **A stop that could not finish.** `e2e:down` exits 0 only when every recorded process is gone, its ports are free and the fixture plugins are out of the stack's copy. Otherwise it exits 1, names what is left (including the process that holds a port, when it is not ours: it is never killed), keeps `state.json` / `runner.json`, writes `failure.json` and says to run `npm run e2e:down` again after fixing the cause.
- **A port held by another program.** `e2e:up` stops before it changes anything and names the holder (`frontend port 127.0.0.1:3100 is already in use by …`). Choose other ports with `TPFWB_E2E_FRONTEND_PORT` / `TPFWB_E2E_BACKEND_PORT`; `test:dev` reads the URLs from the state file.
- **The cache of `next dev`.** A damaged cache makes Next start `postcss.js` helpers without end (1,950 in a minute, 2026-12-22), until the computer runs out of sockets. Two guards: `e2e:down` of a stack that was still alive writes `.e2e-stack/next-cache.trusted`, and a start without that file (after a crash, a killed runner, a restart of the computer) deletes `.next/dev` first, so its first page takes about half a minute longer. While the stack runs, the runner counts the helpers every few seconds; above 100 (`TPFWB_E2E_HELPER_LIMIT`; a healthy stack has about four) it stops the whole stack and writes the reason to `failure.json`, which `test:dev` prints. The next `e2e:up` then starts with an empty cache.
- **Another `next dev` of this checkout.** Next runs one dev server per checkout. When your own `npm run dev` is running, `e2e:up` says so and stops; it never touches that server or its cache.
- **Cleanup of the copy.** `../.e2e-quick/backend` is disposable: delete it any time the stack is down.

`next dev` writes route types into `.next/dev/types`, which `tsconfig.json` includes; a dev server killed while it writes leaves a broken file and the next `next build` fails with "Failed to type check". `e2e:down` deletes that folder when no dev server runs, and a profile run does it before its own build when no kept-alive stack is running. A profile build never reads that folder: the harness writes `tsconfig.e2e-build.json` (a copy of `tsconfig.json` with `.next/dev` excluded, ignored by git) and `next.config.mjs` builds with it when `TPFWB_E2E_TSCONFIG` names it. Next 16 is meant to skip `.next/dev/types` in `next build` itself, but on Windows its path filter never matches, so a profile started beside a running kept-alive stack failed its build without this.

## Pictures and the console-error rule

`e2e/utils/shots.ts` exports the `test` and `expect` to use in a journey spec that shows screens:

- `const shots = pageShots(page)` right after the page is open; `await shots.take('<check id>', 'desktop' | 'phone', '<state>')` waits until the page is settled and, only when `TPFWB_E2E_SHOTS` names a folder, saves `<check-id>-<size>-<state>.png` there (full page; names in lower case, letters and digits joined by dashes). Sizes: desktop 1440×900, phone 375×812; the window size is put back afterwards. The `next dev` "N" badge is hidden in the picture. Without the variable nothing is written.
- A console error or an uncaught page error of a page that has `pageShots` fails the test when it ends and names the message, unless it is in `CONSOLE_ALLOWLIST` (each entry carries the reason; today only the 401 of `/api/auth/user-data` for a visitor).
- `createOwnAdmin()` (`e2e/utils/ownAdmin.ts`) makes an administrator for one spec. The look of the admin (menu, colour, mode) belongs to the account, so a spec that changes it uses its own, never the shared QA admin.
- `hideDevButton(page)` (`e2e/utils/devButton.ts`) hides the round `next dev` button, which lies on the person at the foot of the menu; `pageShots` calls it.
- `e2e/admin/admin-look.spec.ts` (theme, title row, sizes) and `e2e/admin/admin-frame.spec.ts` (the three menus, the phone) picture the admin.
- `runId(label)` (`e2e/utils/runId.ts`) returns a name that is unique for this run, for records a spec creates.

Example: `e2e/auth/authenticated-redirects.spec.ts` takes both sizes of five states. `e2e/shots/shots-helper.spec.ts` tests the helper itself: it starts a separate Playwright run (`e2e/shots/console-rule.fixture.config.ts`, with output in the temp folder) of `e2e/shots/console-rule.fixture.ts`, which logs a console error, throws an uncaught page error, fails for an unrelated reason and stays clean, and reads that run's JSON report. The self-test is red when the helper stops capturing the message, stops failing the test at its end, names the wrong message, or blames a failure that is not a console error (checked by turning each of capture and enforcement off). The fixture file does not match Playwright's spec pattern, so no normal run picks it up; none of its output lands in the repository, so `npm run headers:check` is clean right after the self-test (`license-check-and-add-config.json` also ignores `test-results`, `playwright-report`, `.e2e-stack` and `shots`). `TPFWB_E2E_SHOTS=<folder> npm run test:dev -- e2e/auth/authenticated-redirects.spec.ts`.

Before a pull request, run the suites with the Node major of the workflows (`setup-node`, 26) and against the backend commit CI will use: the e2e workflows check out the pushed backend branch of the same name (else `main`), not your local checkout (workspace `concepts/commands/testing.md` section 8).

CI: `.github/workflows/e2e-access.yml`, `e2e-a11y.yml`, `e2e-golden.yml`, `visual-snapshots.yml` and `lighthouse.yml` run on `ubuntu-latest`. `e2e-a11y.yml` runs the accessibility profile on pull requests that touch the public styles, the layout, the theme or the check itself. The check waits until fades have ended, so a dialog is measured in the colours a person reads. Their Redis service is `redis:8-alpine`. `.github/workflows/e2e-access.yml` runs the access profile on pull requests that touch admin screens, the registry, the walk or the harness. Related checks: the route contract test (`src/config/__tests__/api-route-contract.test.ts`) compares the web's route rights with the backend's route table.
