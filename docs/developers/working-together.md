# Working together on Dyson-Nestbox

Dyson-Nestbox is set up for maintainers with **equal access** – James, and Alek and Kevin as they join ([`MAINTAINERS.md`](../../MAINTAINERS.md)). Each can change the code, review and approve the others' work, change the repository's settings and sign releases – each with their own accounts and keys, never shared ones. Nobody depends on one person being available, and nobody can change `main` without the others seeing it.

**Today (December 2026)** James is the only maintainer with access. Until a second maintainer can approve, *required approvals* stays at 0 and James merges after Codeberg's tests pass; the approval rule below applies from the day a second maintainer has access (set it to 1 then).

Nobody pushes to `main`. Every change goes in on its own branch through a **pull request** on Codeberg. A pull request can only be merged when Codeberg's tests pass on it and someone else has approved it. Then one person's change cannot quietly break another's: the tests run against both, and a second pair of eyes sees it first.

```
your branch ──push──► pull request ──tests ✓ + approval──► main ──scripts/tag-release.sh──► signed release ──update.sh──► servers
```

## Once: set up Codeberg

### Equal access to the repository

Two ways, both giving James and Alek the same rights in everyday work:

- **Now – Alek as an administrator of the repository.** **Settings → Collaborators**: add Alek's Codeberg account and set the access to **Administrator**. He can then do everything James can: settings, branch and tag rules, Actions, releases. Only the account that owns the repository (`ndovu09`) can transfer, rename or delete it.
- **Fully equal – an organisation that owns the repository.** Create a Codeberg organisation (for example `dyson-nestbox`) with James and Alek both as **Owners**, then **Settings → Danger zone → Transfer ownership** to it. Nothing then depends on one person's account – if one of you loses access or leaves, the other can still do everything. The address changes to `codeberg.org/<organisation>/dyson-nestbox`; Codeberg redirects the old one, but servers' update source, the Android app's update link, `publiccode.yml` and the documentation should be changed to the new address in the same week. Plan it as its own small release.

Both of you: two-factor sign-in on Codeberg (and on the GitHub mirror, where both are administrators too), and each your own access token (`CODEBERG_TOKEN`) for `scripts/codeberg-release.mjs`.

### Tests, branch rules and tag rules

1. **Switch on the tests.** **Settings → Units**: tick **Actions** and save. From then on, `.forgejo/workflows/test.yml` runs `npm test` and the strict translation check on every pull request and every push to `main` (about a minute, on Codeberg's shared runners, free for free-software projects). The results appear on the pull request and under **Actions**.
2. **Protect `main`.** **Settings → Branches → Add new rule**, for the branch `main`:
   - turn off pushing to the branch (so changes only arrive through pull requests);
   - require **1 approval**, and let new commits dismiss earlier approvals – so James's changes are approved by Alek and Alek's by James;
   - turn on the **status check** and enter the pattern `Tests / *`, so a red test run blocks the merge; 1.46.0: once the new security checks have passed on a pull request, add `Security / *` too (dependency check and Semgrep, `.forgejo/workflows/security.yml`, [policies](../security/policies.md));
   - block merging when the pull request is **out of date** with `main`.
   The exact wording of these options depends on the Forgejo version Codeberg runs. Administrators may be able to override the rule: keep that for emergencies, and say so on the pull request.
3. **Protect release tags.** **Settings → Tags**: add the pattern `v*` and choose **James and Alek**. Nobody else can create or move a `v…` tag, even by mistake.

## Every change

```bash
git switch main && git pull --ff-only          # start from the latest main
git switch -c short-name-for-the-change        # your own branch
npm run dev                                    # work, with http://localhost:8080
npm test                                       # all tests pass
npm run i18n -- --strict                       # every text in all languages
git add -A && git status --short               # nothing private: no data/, .env, keys
git commit -s -m "What the change does"
git push -u origin short-name-for-the-change   # Codeberg prints the link to open the pull request
```

On the pull request, say what changed and why, and fill in the checklist. The other person reviews it: reads the changes, and for anything visible tries it on their laptop or the demo (`git fetch origin && git switch short-name-for-the-change`).

**If `main` moved while you worked** (Codeberg says the branch is out of date, or shows a conflict):

```bash
git fetch origin
git rebase origin/main          # replays your commits on top of the other person's
# a conflict: open the files git names, keep both people's changes, then
git add <file> && git rebase --continue
npm test                        # again: both changes together
git push --force-with-lease     # only ever on your own branch – never on main, never a tag
```

## Avoiding clashes

- **Small pull requests, merged within a day or two.** Long-lived branches are where conflicts grow.
- **Say what you are working on**: open (or assign yourself) a Codeberg issue before starting anything bigger, so you do not both rework the same part.
- **Files you both touch often**, and how to keep them easy to merge:
  - `server/db.js` – new tables go at the end of `SCHEMA`, new columns at the end of `ADDED_COLUMNS`; never edit an existing line.
  - `web/i18n/*.json` – run `npm run i18n -- --write`, which keeps the keys sorted, so two people's new texts land in different places.
  - `CHANGELOG.md` – add your lines under `## [Unreleased]` at the top; the release pull request turns that into the version.
  - `package.json` and `web/sw.js` versions – only the release pull request changes them.
- **Never** force-push `main`, move or delete a `v…` tag, or merge your own pull request without the tests passing.

## Releases

1. A **release pull request** (branch `release/X.Y.Z`) sets the version in `package.json`, `web/sw.js` and `publiccode.yml`, turns `## [Unreleased]` into `## [X.Y.Z] – date`, and rebuilds the printable guides (`npm test` does that).
   A release that comes as a zip goes in the same way: `scripts/apply-release.sh ~/Downloads/dyson-nestbox-X.Y.Z.zip` checks Codeberg, makes the branch and copies the zip onto it – never onto `main`.
2. When it is approved, green and merged, either of you runs, with your own release key:

   ```bash
   ssh-add ~/Documents/keys/nestbox-release
   scripts/tag-release.sh
   ```

   It brings `main` up to date, checks the version, the changelog and **that Codeberg's tests passed on exactly that commit**, signs the tag, pushes it and makes the Codeberg release with the guides. Then it prints the server command (`sudo /opt/dyson-nestbox/deploy/update.sh vX.Y.Z`).

### Both of you sign releases, each with your own key

Servers install only tags signed by a key listed in their own `/etc/dyson-nestbox/allowed_signers`. That file is set up once on each server and is **not** taken from an update – so a pull request alone can never add a key that servers trust. Each maintainer has their own release key; a private key is never copied to the other person or sent anywhere.

**Adding Alek's key (once):**

1. Alek makes his release key on his own laptop and sets git up to sign with it – [releasing.md](releasing.md), *Signing set-up* (his own `~/Documents/keys/nestbox-release`, his own passphrase). He adds the public key on his Codeberg profile and presses *Verify*.
2. In one pull request, Alek adds his public key line to `deploy/allowed_signers`, his fingerprint to the table in `SECURITY.md`, and to `RELEASE_KEY_FPS` at the top of `deploy/update.sh` (new servers then trust both keys from the start).
3. James reviews it and checks the fingerprint **with Alek directly** (in person or by phone), not only from the pull request. Then it is merged and released – signed by James, whose key the servers already trust.
4. On each existing server, after updating to that release, the admin checks Alek's fingerprint in `SECURITY.md` and on his Codeberg profile, then:

   ```bash
   sudo /opt/dyson-nestbox/deploy/trust-signer.sh SHA256:<Alek's fingerprint>
   sudo /opt/dyson-nestbox/deploy/trust-signer.sh --list      # shows both keys
   ```

From then on, a release signed by either of you is installed. If a maintainer ever leaves: a pull request removes their line, fingerprint and `RELEASE_KEY_FPS` entry, and each server runs `trust-signer.sh --remove SHA256:…`. Revoke their Codeberg and GitHub access the same day.

**The Android app's signing key** is one key by nature (Android accepts updates only from the key that signed the app first). Either one of you builds and publishes the Android app, or both can through the Android workflow, whose keystore lives in the repository's Actions secrets (both administrators can use them; nobody can read them back). Never send the keystore by email or chat.

## Dependabot reminders (1.31.0)

On the GitHub mirror, Dependabot opens a pull request when a pinned GitHub Action, the Node.js image in the `Dockerfile` or Jazzer.js (`fuzz/package.json`) has a new version. **Never merge it on GitHub**: the next push from Codeberg overwrites the mirror and the change is lost (or, worse, the mirror and Codeberg disagree for a while). Instead:

1. Read what changed (Dependabot links the release notes). For an action, check that the new commit is the one the project tagged.
2. Make the same change in a branch on Codeberg – or ask Claude to fold it into the next release zip – and open a pull request there, so the tests and the other maintainer see it.
3. Close the GitHub pull request with a comment such as "Moved to Codeberg PR #12".

Security updates come the same way and go first.

## What the checks do not catch

The tests check what has a test. A change can still pass them and be wrong – a page that looks broken on a phone, a text that is unclear, a permission nobody thought to test. That is what the review is for: for anything a person will see, the reviewer looks at it, and anything about who can see what gets a new test in `tests/`.
