# Releasing with Changesets

stars-components uses [`@changesets/cli`](https://github.com/changesets/changesets) for monorepo releases.
Each `@wolfstar/*` package is versioned independently according to the changesets included in each release.

---

## Development workflow: adding a changeset

Every pull request that changes publishable package code **must** include a changeset file.

```sh
pnpm changeset
```

The interactive CLI will ask:

1. Which packages are affected
2. Bump type: `patch` / `minor` / `major`
3. A short summary for the changelog

This creates a `.changeset/<random-slug>.md` file. Commit it alongside your code changes.

If a change does not need a release (docs, CI-only, etc.), run:

```sh
pnpm changeset add --empty
```

Optional metadata in the changeset summary (parsed by `.changeset/generator.ts`):

- `pr: #123` — link the entry to a pull request
- `commit: abc1234` — link to a specific commit
- `author: @username` — credit a contributor in the changelog

---

## One-time setup (required before first release)

### 1. Allow GitHub Actions to create pull requests

Under **Settings → Actions → General → Workflow permissions**, enable
**Allow GitHub Actions to create and approve pull requests**.

Without this, `changesets/action` fails when it attempts to open the release PR.

### 2. Configure secrets

Repository secrets (**Settings → Secrets and variables → Actions**):

| Secret            | Description                                                                                                                                                                                                                                       |
| :---------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `APP_CLIENT_ID`   | GitHub Actions variable for the WolfStar Automation GitHub App.                                                                                                                                                                                   |
| `APP_PRIVATE_KEY` | GitHub Actions secret containing the App PEM. The stable release workflow mints a short-lived installation token scoped to this repository to push changes and open release PRs. Snapshots only read changelog metadata using the built-in token. |

`changesets/action` v2 no longer reads the v1 `GITHUB_TOKEN`, `NPM_TOKEN`, `publish`,
`title`, or `commit` inputs. GitHub authentication is provided through `github-token`.

npm authentication uses **trusted publishing (OIDC)**, not a token secret — see below.

### 3. Configure npm trusted publishing (required before first release)

Both the `snapshot` and `release` jobs authenticate to npm via
[OIDC trusted publishing](https://docs.npmjs.com/trusted-publishers/) instead of a
long-lived `NPM_PUBLISH_TOKEN`. This requires **per-package, one-time setup on
npmjs.com** that cannot be done from this repo:

1. For each publishable `@wolfstar/*` package, go to the package's **Settings** page on
   npmjs.com and add a **Trusted Publisher**:
    - Publisher: **GitHub Actions**
    - Organization/user: `wolfstar-project`
    - Repository: `stars-components`
    - Workflow filename: `release.yml`
    - Environment: leave empty (the workflow does not use a GitHub Environment)
    - Allowed actions: enable direct publishing (`npm publish`); stage-only access
      does not permit this workflow's releases.
2. `repository.url` in each package's `package.json` must exactly match the GitHub repo
   (`wolfstar-project/stars-components`) — trusted publishing matches on it.
3. New package names must exist on npm before their Trusted Publisher can be configured.
   `release.yml` registers them: when a release includes a package whose only versions on npm
   are placeholders (`0.0.0-*`) or that is not on npm at all, `scripts/publish-with-staging.mjs`
   **stages** its real version (`changeset publish --stage`) instead of publishing it, and
   publishes every other package through OIDC as usual. npm creates the package with a public
   `0.0.0-stage` placeholder when it stages a name for the first time.
    - It needs the repository secret `NPM_STAGE_TOKEN`: a granular access token with the
      shortest practical expiry, restricted to the package(s) being bootstrapped (or the
      `@wolfstar` scope only while onboarding new packages), and rotated or removed once their
      Trusted Publishers are configured. Staging needs no 2FA, and `scripts/publish-with-staging.mjs`
      strips `NPM_STAGE_TOKEN` and `NODE_AUTH_TOKEN` from every child process other than the
      staging command. Without the secret, new packages are skipped with a workflow warning and
      the rest of the release goes ahead.
    - Approve the staged version on npmjs.com (or `npm stage list <name>` then
      `npm stage approve <stage-id>`, which asks for 2FA). The next release run sees a real version
      and publishes the package through OIDC from then on, once its Trusted Publisher is
      configured. A staged version is not tagged in git or announced until then.
    - The `@next` snapshot job never stages: it skips a new package.
    - A staged version cannot be published over: approve or `npm stage reject` it before
      publishing the same version another way.
    - By hand, you can still register a name with `pnpm stage publish --access public` from a
      temporary directory holding a minimal package. Local staging and publishing require the
      approval described in `AGENTS.md`.

Provenance attestations are generated automatically under trusted publishing — no
`NPM_CONFIG_PROVENANCE` flag needed.

**Known upstream limitation:** publishing many scoped packages in a single OIDC-authenticated
run has an open, unresolved bug in the npm CLI causing intermittent `404`s
([npm/cli#8976](https://github.com/npm/cli/issues/8976)). If `pnpm run publish` or
`pnpm run publish:snapshot` fails with `404` on some packages, re-run the job — this repo
publishes multiple scoped packages together, matching the reported failure pattern.
Before retrying, verify the failing package's Trusted Publisher and direct-publish
permission. A missing package or configuration can also produce a `404`.

### 4. Install the autofix.ci GitHub App (optional)

`.github/workflows/autofix.yml` uses the [autofix.ci](https://autofix.ci) GitHub App to
push lint/format fixes back to PR branches. Install it at <https://github.com/apps/autofix-ci>.

---

## Release runbook

### Cutting a stable release

1. Merge one or more PRs that include changeset files.
2. The `release` job in `.github/workflows/release.yml` automatically creates or updates a
   **"chore: update changelog and release"** PR. This PR bumps affected package versions and updates CHANGELOGs.
3. Review the PR and optionally edit the changelog entries.
4. Merge the PR. `changesets/action` publishes the bumped packages to npm automatically
   with provenance attestation and creates GitHub Releases.

Only packages with pending changesets are versioned and published.

### Local release scripts

| Script                      | Purpose                                           |
| :-------------------------- | :------------------------------------------------ |
| `pnpm changeset`            | Add a changeset file (`changeset add`)            |
| `pnpm run publish:dry-run`  | Version, build, and simulate npm publish locally  |
| `pnpm run publish:snapshot` | Publish a `@next` snapshot (CI uses this)         |
| `pnpm run publish`          | Version, build, and publish to npm (CI uses this) |

### Recovering a failed publish

If npm reports `Cannot publish over previously published version` while the version
is absent from the registry, check the package's registry metadata, including `time`.
A removed version cannot be reused. Add a patch changeset for that package and merge
the resulting release PR so Changesets assigns a fresh version and updates dependents.
Do not edit versions by hand or suppress the publish error.

If the automatic publish step in `release.yml` fails after the release PR is merged:

1. Fix the underlying issue (npm token, network, build failure, etc.).
2. Re-run the failed **Create Release PR or Publish** job from **Actions**, or trigger
   **release** manually via **Run workflow** on `main`.
3. The job runs `pnpm run publish` (`pnpm build && changeset publish`).
   `changeset publish` is idempotent and skips packages already published at the current version.

Use this only when versions on `main` are already bumped and you need to retry npm publish.
It does not create or update the release PR.

### Canary (`@next`) channel

The `snapshot` job in `release.yml` publishes affected packages under the dist-tag `next`
whenever `main` receives a push that changes `packages/` or root `package.json`. Version bumps use
Changesets snapshots via `pnpm run publish:snapshot`: the base is the version the pending
changesets would bump to (`snapshot.useCalculatedVersion`), suffixed with the tag and a UTC
datetime stamp (`snapshot.prereleaseTemplate`) — for example `1.2.3-next-20260816120000`.
Only packages with pending changesets enter the snapshot release plan; a push with no
changesets publishes nothing.

Snapshot publish is skipped when the push commit message contains `chore: version packages` or `chore: update changelog and release` (the release PR merge commit), and also when there are no pending changesets to snapshot — `changeset version` exits with code `1` in that case since Changesets v3, so `scripts/publish-snapshot.mjs` checks for pending changesets first and exits cleanly instead of failing the job.

No manual action is needed. Consumers can install the latest canary via:

```sh
pnpm add @wolfstar/http-framework@next
```

---

## Version policy

- Each package has its own semver. Select only the packages you changed when running `pnpm changeset`.
- **Do not edit `package.json#version` by hand.** The release PR owns version bumps.
- Bump type is set explicitly in each changeset file added during development:
    - `patch` — bug fixes, dependency updates
    - `minor` — new features (backwards compatible)
    - `major` — breaking changes
