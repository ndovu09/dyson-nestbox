# Making changes and publishing a release

This is the workflow for maintainers: change the code on your own computer, test it, publish it on Codeberg, then update servers.

```
your laptop ──git push──► Codeberg (code + docs + releases) ──update.sh──► each school's server
```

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

## 2. Save the change

```bash
git add -A
git status                     # check nothing private is included (no data/, .env, secret.key)
git commit -s -m "Short description of the change"
git push
```

Small changes can go straight to `main`. For bigger ones, use a branch and a pull request on Codeberg so others can review first:

```bash
git switch -c my-change
git push -u origin my-change   # then open a pull request on Codeberg
```

## 3. Publish a release

When `main` has something worth releasing:

1. Choose the new version number ([Semantic Versioning](https://semver.org/)):
   - `0.2.1` — bug or security fixes only
   - `0.3.0` — new features
2. Update it in `package.json` (`"version"`) and `web/sw.js` (`VERSION`), so phones and tablets pick up the new app files.
3. Add a section at the top of `CHANGELOG.md`: what was added, changed and fixed, and any data-protection impact.
4. Commit, tag and push:

   ```bash
   git commit -s -am "Release 0.3.0"
   git tag -a v0.3.0 -m "Dyson Nestbox 0.3.0"
   git push && git push origin v0.3.0
   ```

5. On Codeberg: **Releases → New release**, choose the tag, paste the changelog section. For security fixes, say so clearly at the top.

## 4. Update servers

On each server:

```bash
sudo /opt/dyson-nestbox/deploy/update.sh
```

It backs up, installs the newest release tag, restarts and checks — and rolls back on failure. See [updating](../install/updating.md).

## Changing the database

Never edit an existing table in `SCHEMA` in a way that would break old databases. To add a column, add it to the table in `SCHEMA` **and** append it to `ADDED_COLUMNS` in `server/db.js`; existing servers get it automatically on start. New tables can simply be added to `SCHEMA` (`CREATE TABLE IF NOT EXISTS`). Add a test that opens an old-style database (see the migration test in `tests/api.test.js`).
