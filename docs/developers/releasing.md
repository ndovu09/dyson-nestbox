# Making changes and publishing a release

This is the workflow for maintainers: change the code on your own computer, test it, publish it on Codeberg, then update servers.

```
your laptop ──git push──► Codeberg (code + docs + releases) ──update.sh──► each school's server
```

## Which versions are ready to use (1.35.3)

- **Use tagged releases only.** A release is a signed tag `vX.Y.Z` with an entry in the [changelog](../../CHANGELOG.md); `update.sh` installs nothing else. The `main` branch between two tags can hold unfinished work and is not for servers.
- **The project is in beta** (`developmentStatus: beta` in `publiccode.yml`). Releases pass the whole test suite and run on the demo server, but no release has yet been through a term with real pupils, an independent security review or a review of the translations by native speakers. The README says so under *Status and known limitations*, and the [roadmap](../../ROADMAP.md) lists what is still to do.
- **A release depends only on released software:** it needs no outside libraries, and runs on a released version of Node.js (24, or 22.13 and newer) with the stable packages of the operating system (ffmpeg, Caddy).
- Version numbers follow [Semantic Versioning](https://semver.org/): see step 3.

## 1. Change and test on your laptop

```bash
cd ~/Projects/dyson-nestbox
git pull                       # start from the latest version
npm run dev                    # http://localhost:8080 — restarts when you save a file
```

Make your changes, then:

```bash
npm test                       # all tests must pass
npm run i18n                   # lists interface texts that still need translating
```

New interface text must use `t('English text')`. Run `npm run i18n -- --write` to add new texts to the translation files, then translate them (French, German, Luxembourgish).

### 1a. Applying a release zip (1.29.0, on a branch since 1.30.1)

When a version comes as a zip (for example one prepared with Claude), do not copy it over your repository by hand. Use:

```bash
scripts/apply-release.sh ~/Downloads/dyson-nestbox-X.Y.Z.zip
```

It stops if you have changes that are not committed, then brings `main` up to date from Codeberg. Next it reads which Codeberg commit the zip was built on (the file `.nestbox-base` in the zip). If anything was changed on Codeberg after that and the zip would undo it, it stops without changing anything and lists the files, so they can be merged into the release first. Otherwise it makes the branch `release/X.Y.Z` and copies the zip onto it (never deleting files). Then: `npm test`, commit, push the branch and open the pull request – it prints the commands and the link. After the pull request is merged: `scripts/tag-release.sh` (section 3).

If `npm test` reports *the container base image is pinned by digest* (a zip that changes the `FROM` line of the `Dockerfile`, or the first time, 1.34.0), run `scripts/pin-images.sh` – it asks Docker Hub for the image's digest and writes it into the `Dockerfile` – check the change with `git diff Dockerfile`, then run `npm test` again.

## 2. Save the change

```bash
git add -A
git status                     # check nothing private is included (no data/, .env, secret.key)
git commit -s -m "Short description of the change"
git push
```

Since 1.30.1 every change goes in through a pull request, so the tests run against everyone's latest work and someone else reviews it – nobody pushes to `main`:

```bash
git switch -c my-change
git push -u origin my-change   # then open a pull request on Codeberg
```

Branches, reviews, conflicts and who signs releases: [working together](working-together.md).

## 3. Publish a release

When `main` has something worth releasing:

**Before every release – dynamic analysis (1.33.0).** These run with Node's assertions on (they always are in `node:test`), and a release is not tagged unless they pass:

- `npm test` on the release branch: among the other tests, the **route sweep** (`tests/route-sweep.test.js`) calls every API route as every role with odd and broken input and fails on any server error, and the **fuzz tests** feed thousands of made-up files to the photo cleaners, importers and the Markdown renderer ([fuzzing](../security/fuzzing.md)). Codeberg runs it on the release pull request; `scripts/tag-release.sh` waits for it.
- `npm run coverage`: at least 80 % of the server's branches and 90 % of its lines are reached by the tests (the GitHub mirror runs it on every push).
- The weekly **coverage-guided fuzzing** run on the GitHub mirror (Actions → Fuzz) is green for the commit being released, or has been run by hand on it (Run workflow). For a **major** release (`X.0.0`) also run the long plain fuzz run locally: `FUZZ_RUNS=20000 node --test tests/fuzz.test.js`.
- Any finding is fixed before the release, or written down with a reason in [security reviews](../security/reviews.md).

**Before every release – the badge criteria and the translations (1.33.0).**

- `npm test` also runs `tests/badge-criteria.test.js`: one check for every [OpenSSF Best Practices](https://www.bestpractices.dev/projects/18089) criterion whose evidence is in the repository (licence and copyright lines, coverage limits, review and two-factor rules, TLS settings, security headers, the date of the last security review, …). A failure names the criterion; fix the cause, or – if the answer on bestpractices.dev really has to change – change it there and here in the same pull request.
- `npm test` also runs `tests/guides.test.js`: every guide in English, French, German and Luxembourgish, each translation made from the current English ([translating](translating.md#keeping-the-guides-translated-1330)).
- After tagging, the **Badge** workflow on the GitHub mirror compares the live badge with `.bestpractices.json` (also every Monday); `node scripts/badge-status.mjs` does the same by hand. Once a year, and whenever a feature changes what an answer says, read the answers on bestpractices.dev again and update their links.

1. Choose the new version number ([Semantic Versioning](https://semver.org/)):
   - `0.2.1` — bug or security fixes only
   - `0.3.0` — new features
2. Update it in `package.json` (`"version"`) and `web/sw.js` (`VERSION`), so phones and tablets pick up the new app files.
3. Add a section at the top of `CHANGELOG.md`: what was added, changed and fixed, and any data-protection impact.
   Since 1.34.3: if you added a file that cannot carry SPDX lines from someone else (a font, a picture, a licence), add it to `REUSE.toml` and run `pipx run reuse lint` (or `reuse lint`); it must end with *Congratulations*. Pictures, JSON and Markdown of the project's own are covered already.
4. Since 1.30.1: put steps 1–3 in a release pull request (branch `release/X.Y.Z`). When it is merged, `scripts/tag-release.sh` does this step and step 5: it checks the version and the changelog, waits for Codeberg's tests to have passed on that commit of `main`, signs and pushes the tag and makes the Codeberg release. 1.46.0: before signing it also runs the dependency check (`scripts/check-dependencies.mjs`) and checks that the GitHub mirror's container and secret scans passed on that commit (`scripts/mirror-checks.mjs`; the mirror needs a few minutes after the merge), and it attaches the SBOM (`dyson-nestbox-X.Y.Z.cdx.json`) to the release – see [security policies](../security/policies.md). By hand, it is (1.16.1):

   ```bash
   git commit -s -am "Release 0.3.0"
   git tag -s v0.3.0 -m "Dyson-Nestbox 0.3.0"
   git push && git push origin v0.3.0
   ```

   **Never move or re-create a published tag** (no `git tag -f`, no `--force`). Servers refuse a release tag that changed. If something is wrong with a release, publish the next patch release (`0.3.1`) instead.

   Signing set-up, once per laptop (an SSH key used only for signing, kept with the Android keystore and backed up offline):

   ```bash
   mkdir -p ~/Documents/keys && chmod 700 ~/Documents/keys
   ssh-keygen -t ed25519 -f ~/Documents/keys/nestbox-release -C "Dyson-Nestbox releases"
   git config gpg.format ssh
   git config user.signingkey ~/Documents/keys/nestbox-release.pub
   git config tag.gpgSign true
   git config gpg.ssh.allowedSignersFile "$PWD/deploy/allowed_signers"   # so git verify-tag works on the laptop
   echo "$(git config user.email) namespaces=\"git\" $(cat ~/Documents/keys/nestbox-release.pub)" > deploy/allowed_signers
   ssh-keygen -lf ~/Documents/keys/nestbox-release.pub    # put this fingerprint in SECURITY.md and on your Codeberg profile
   sed -i "s|^FINGERPRINT-NOT-YET-SET.*|$(ssh-keygen -lf ~/Documents/keys/nestbox-release.pub)|" SECURITY.md
   git add -f deploy/allowed_signers SECURITY.md
   ```

   Check that `deploy/allowed_signers` really is in the commit (`git ls-tree HEAD deploy/allowed_signers` prints a line) – servers copy it from there. Before signing, run `ssh-add ~/Documents/keys/nestbox-release` once per session: git then signs through the SSH agent, and you type the passphrase only once.

   Add the same public key on Codeberg (Settings → SSH / GPG keys → Add key: the contents of the `.pub` file, not the fingerprint) and press *Verify*. The token is valid for about a minute, and the command must be signed in a file so the passphrase prompt works – use the word after `-n` that Codeberg shows (`codeberg.org` in December 2026):

   ```bash
   read -r -p "Token: " T; printf '%s' "$T" > /tmp/cb; ssh-keygen -Y sign -n codeberg.org -f ~/Documents/keys/nestbox-release /tmp/cb && cat /tmp/cb.sig; rm -f /tmp/cb /tmp/cb.sig
   ```

   Protect the Codeberg and GitHub accounts with two-factor sign-in.

5. On Codeberg: **Releases → New release**, choose the tag, paste the changelog section. For security fixes, say so clearly at the top.

### A tag pushed here by mistake (1.47.0)

Published **releases** never move. A tag that was never a Dyson-Nestbox release – another project's tag made in this folder, as `v0.4.1` ("Dyson-Roost 0.4.1") was on 20 December 2026 – is different: delete it, **on the laptop** (the server's copy in `/opt/dyson-nestbox` cannot push) and so on Codeberg. The push mirror should then remove it on GitHub at its next sync; check, and if it is still listed there, delete it on GitHub too (the repository's **Tags** page → the tag → **Delete tag**).

```bash
git tag -d v0.4.1
git push origin :refs/tags/v0.4.1     # or Codeberg → Tags → delete, if the v* tag rule refuses the push
git ls-remote --tags https://github.com/ndovu09/dyson-nestbox.git | grep v0.4.1 || echo "gone from the mirror"
```

Three things now stop such a tag doing harm: `scripts/tag-release.sh` runs only in a Dyson-Nestbox copy and names the tag after `package.json`; `deploy/update.sh` installs a tag only if the `package.json` inside it has the tag's version, and never an older version without `--downgrade`; and each project signs with **its own key** – the Dyson-Nestbox release key signs nothing but Dyson-Nestbox releases ([policies](../security/policies.md)).

## 3a. The starter books (1.20.0, only when the starter list changes)

Schools' servers never fetch books from gutenberg.org: they download one file with the 80 starter books from a Codeberg release. Build it on your laptop – since 1.25.0 it asks a **Project Gutenberg mirror** (by default Project Gutenberg's own `https://gutenberg.pglaf.org`; another one from [MIRRORS.ALL](https://www.gutenberg.org/MIRRORS.ALL) with `--mirror URL`) for one ZIP per book, with a pause of 2.5 seconds between requests, and keeps them in `tools/books/out/cache` so a second run asks for nothing again. It refuses `www.gutenberg.org` itself: Project Gutenberg's [robot policy](https://www.gutenberg.org/policy/robot_access.html) allows automated access only through its harvest address, mirrors or the catalogue files. (The 2026-12 pack was built from www.gutenberg.org web paths before this was corrected; the next pack comes from a mirror.)

```bash
node tools/books/build-starter-pack.mjs --version 2026-12 --write
```

It prints the books it left out (if any), the SHA-256 and where to publish. On Codeberg, make a release for a new tag `starter-books-2026-12` (not a `v…` tag, so servers' updates ignore it) and attach `nestbox-starter-books-2026-12.zip` and its `.sha256` from `tools/books/out/`. `--write` puts the address and SHA-256 into `server/books/starter-pack.json`: commit that with the next server release, and servers then refuse any other file. Without a SHA-256 in that file, servers still download only from `codeberg.org` over HTTPS, check that it is a starter-books file, and read every book through the same import as an uploaded ZIP.

## 3b. The release on Codeberg (1.20.1)

`npm test` remakes the printable guides in `docs/pdf/` first (from `docs/guides/pdf/*.md`, stamped with the version in `package.json` and the date of its CHANGELOG entry), so commit them with the release. After pushing the signed tag:

```bash
node scripts/codeberg-release.mjs            # release "Dyson-Nestbox X.Y.Z" for tag vX.Y.Z, changelog as notes, the 12 PDFs attached
node scripts/codeberg-release.mjs starter-books-2026-12 --attach tools/books/out/nestbox-starter-books-2026-12.zip --attach tools/books/out/nestbox-starter-books-2026-12.zip.sha256
```

The script uses `CODEBERG_TOKEN` or the token git keeps in `~/.git-credentials` (never printed), refuses a `v…` release whose tag is not on Codeberg yet (so the tag stays your signed one), and refuses if `docs/pdf` holds guides of another version. It also sets the repository topics. The GitHub mirror copies commits and tags, not releases.

**On GitHub (1.34.0), by itself:** when the tag reaches the mirror, `.github/workflows/release.yml` makes a GitHub release with the source archive of the tag, the SBOM (1.46.0), their SHA-256 and a SLSA provenance file (`….intoto.jsonl`) that records which workflow built the archive from which commit. Nothing to do; check under GitHub → Releases a few minutes after the tag. Its notes point to the Codeberg release, which stays the one servers use. If the workflow fails, the Codeberg release and the servers are not affected: re-run it from Actions → Release.

## 4. Update servers

On each server:

```bash
sudo /opt/dyson-nestbox/deploy/update.sh
```

It backs up, installs the newest release tag, restarts and checks — and rolls back on failure. See [updating](../install/updating.md).

## Changing the database

Never edit an existing table in `SCHEMA` in a way that would break old databases. To add a column, add it to the table in `SCHEMA` **and** append it to `ADDED_COLUMNS` in `server/db.js`; existing servers get it automatically on start. New tables can simply be added to `SCHEMA` (`CREATE TABLE IF NOT EXISTS`). Add a test that opens an old-style database (see the migration test in `tests/api.test.js`).
