// Checks that every commit in a pull request is signed off (1.32.0): a "Signed-off-by:" line with the author's own
// e-mail address, which is how a contributor certifies the Developer Certificate of Origin
// (https://developercertificate.org/, see CONTRIBUTING.md). Merge commits are skipped.
// Used by .forgejo/workflows/test.yml on every pull request:  node scripts/check-signoff.mjs <base sha> <head sha>
// Fix a commit without one:  git commit --amend -s --no-edit   (or for several: git rebase --signoff origin/main)
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { execFileSync } from 'node:child_process';

const SEP = '\u001e';
/** [{ sha, author, email, body }] for the non-merge commits in base..head. */
export function commitsBetween(base, head, cwd = process.cwd()) {
  const out = execFileSync('git', ['log', '--no-merges', `--format=%H%x1f%an%x1f%ae%x1f%B${SEP}`, `${base}..${head}`], { cwd, encoding: 'utf8' });
  return out.split(SEP).map((s) => s.trim()).filter(Boolean).map((s) => {
    const [sha, author, email, body] = s.split('\u001f');
    return { sha, author, email, body: body || '' };
  });
}

/** True when the message has a Signed-off-by line with this e-mail address (case-insensitive). */
export function signedOffBy(body, email) {
  const want = String(email).trim().toLowerCase();
  return String(body).split('\n').some((l) => {
    const m = /^Signed-off-by:\s*.+<([^>]+)>\s*$/i.exec(l.trim());
    return m && m[1].trim().toLowerCase() === want;
  });
}

if (process.argv[1] && process.argv[1].endsWith('check-signoff.mjs')) {
  const [base, head] = process.argv.slice(2);
  if (!base || !head) { console.error('Usage: node scripts/check-signoff.mjs <base sha> <head sha>'); process.exit(2); }
  const commits = commitsBetween(base, head);
  const missing = commits.filter((c) => !signedOffBy(c.body, c.email));
  for (const c of commits) console.log(`${missing.includes(c) ? '✗' : '✓'} ${c.sha.slice(0, 7)} ${c.body.split('\n')[0].slice(0, 70)} (${c.author})`);
  if (missing.length) {
    console.error(`\n${missing.length} of ${commits.length} commit(s) without "Signed-off-by: Name <author e-mail>".`);
    console.error('This certifies the Developer Certificate of Origin (CONTRIBUTING.md). Fix with:');
    console.error('  git rebase --signoff origin/main && git push --force-with-lease');
    process.exit(1);
  }
  console.log(`\nAll ${commits.length} commit(s) signed off.`);
}
