#!/usr/bin/env python3
"""Builds server/books/african-storybook.json (Dyson-Nestbox 1.43.0): the English stories of the African Storybook
that schools can bring in, with the address and SHA-256 of every file a school's server will fetch.

Run by the maintainer, not by schools' servers. It reads two local clones of the Global African Storybook
Project's repositories at the commits named below (git clone, then git checkout <commit>):

    python3 tools/books/african_storybook_list.py --text ~/asp-source --images ~/asp-imagebank [--write]

Which stories go in:
  * English, licence CC BY in the story file AND in the image bank's list of illustrators. Stories marked
    CC BY-NC or CC BY-NC-SA are left out: Dyson-Nestbox may be run as a paid service, and "non-commercial" would
    then be in doubt.
  * Pictures that can be put on the right pages with certainty. The image bank has, for each story, the cover
    (01.jpg) and then one picture per page, and often a last picture that repeats an earlier one (the back cover).
    A story is kept when it has exactly one picture more than pages (cover + pages), or two more and the last
    repeats an earlier one (cover + pages + back cover, which is dropped). Any other story is left out rather than
    risk a picture on the wrong page. "Repeats" = the 256-bit difference hash of the two pictures differs in at
    most 12 bits.
Needs Python 3 and OpenCV (python3-opencv), only to compare pictures. Without --write it prints a summary.
SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
SPDX-License-Identifier: EUPL-1.2
"""
import argparse, hashlib, json, os, re, subprocess, sys

TEXT_REPO = 'global-asp/asp-source'
TEXT_COMMIT = 'b5c3d5b2266ad936e5f20fa878e839b32b02b4ba'
IMAGES_REPO = 'global-asp/asp-imagebank'
IMAGES_COMMIT = 'a56e6dbe7aeeb8ea3e53d9941664416e2e7356ad'
# 1.44.0: translations of the same stories, in the content languages Dyson-Nestbox offers. They share the English
# story's pictures (same number in the image bank), so a translation is kept only if it has exactly as many pages.
TRANSLATIONS = ['fr', 'pt']
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'server', 'books', 'african-storybook.json')


def commit_of(repo):
    return subprocess.run(['git', '-C', repo, 'rev-parse', 'HEAD'], capture_output=True, text=True, check=True).stdout.strip()


def dhash(path):
    import cv2  # only here, so that --help works without OpenCV
    im = cv2.imread(path, cv2.IMREAD_GRAYSCALE)
    small = cv2.resize(im, (17, 16), interpolation=cv2.INTER_AREA)
    return (small[:, 1:] > small[:, :-1]).flatten()


def pages_of(md):
    """The text between the first and the last line '##': one part per page (the part after the last is the credits)."""
    return [p.strip() for p in re.split(r'^##[ \t]*$', md, flags=re.M)[1:-1]]


def words(text):
    return len(re.findall(r"[A-Za-z][A-Za-z'’-]*", text))


def level_of(pages):
    """The African Storybook's reading levels, estimated from the words per page:
    1 first words, 2 first sentences, 3 first paragraphs, 4 longer paragraphs."""
    per_page = sum(words(p) for p in pages) / max(1, len(pages))
    return 1 if per_page <= 12 else 2 if per_page <= 30 else 3 if per_page <= 60 else 4


def translations_of(text_repo, sid, pages):
    out = {}
    for lang in TRANSLATIONS:
        folder = os.path.join(text_repo, lang)
        names = [n for n in (os.listdir(folder) if os.path.isdir(folder) else []) if re.match(r'^' + sid + r'_[a-z0-9._-]+\.md$', n)]
        if len(names) != 1:
            continue
        raw = open(os.path.join(folder, names[0]), 'rb').read()
        md = raw.decode('utf-8')
        meta = dict(re.findall(r'^\*\s*([A-Za-z ]+):\s*(.*)$', md, re.M))
        got = pages_of(md)
        if meta.get('License', '').strip('[] ') != 'CC-BY' or len(got) != pages or not all(got):
            continue
        out[lang] = {'file': names[0], 'sha256': hashlib.sha256(raw).hexdigest(), 'title': re.match(r'^#\s+(.+)$', md, re.M).group(1).strip(),
                     'translation': (meta.get('Translated By') or meta.get('Translation') or '').strip(), 'words': sum(words(p) for p in got)}
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--text', required=True, help=f'a clone of github.com/{TEXT_REPO} at {TEXT_COMMIT}')
    ap.add_argument('--images', required=True, help=f'a clone of github.com/{IMAGES_REPO} at {IMAGES_COMMIT}')
    ap.add_argument('--write', action='store_true', help='write server/books/african-storybook.json')
    a = ap.parse_args()
    for repo, want in ((a.text, TEXT_COMMIT), (a.images, IMAGES_COMMIT)):
        if commit_of(repo) != want:
            sys.exit(f'{repo} is not at commit {want}: run git checkout {want} there (or change the commit in this file on purpose).')

    readme = open(os.path.join(a.images, 'README.md'), encoding='utf-8').read()
    image_licence = {m.group(1): m.group(2).strip() for m in re.finditer(r'^(\d{4}) \| _.*?_ \| \*\*.*?\*\* \| (.*)$', readme, re.M)}
    books, left_out = [], {'licence': 0, 'pictures': 0}
    en = os.path.join(a.text, 'en')
    for name in sorted(os.listdir(en)):
        m = re.match(r'^(\d{4})_[a-z0-9._-]+\.md$', name)
        if not m:
            continue
        sid = m.group(1)
        raw = open(os.path.join(en, name), 'rb').read()
        md = raw.decode('utf-8')
        meta = dict(re.findall(r'^\*\s*([A-Za-z ]+):\s*(.*)$', md, re.M))
        if meta.get('License', '').strip('[] ') != 'CC-BY' or image_licence.get(sid) != 'CC BY':
            left_out['licence'] += 1
            continue
        pages = pages_of(md)
        folder = os.path.join(a.images, 'medium', sid)
        files = sorted((f for f in os.listdir(folder) if re.match(r'^\d+\.jpg$', f)), key=lambda f: int(f[:-4])) if os.path.isdir(folder) else []
        hashes = [dhash(os.path.join(folder, f)) for f in files]
        last_repeats = len(files) > 1 and any(int((hashes[-1] != h).sum()) <= 12 for h in hashes[:-1])
        if len(files) == len(pages) + 1 and not last_repeats:
            use = files
        elif len(files) == len(pages) + 2 and last_repeats:
            use = files[:-1]
        else:
            left_out['pictures'] += 1
            continue
        title = re.match(r'^#\s+(.+)$', md, re.M).group(1).strip()
        sha = lambda p: hashlib.sha256(open(p, 'rb').read()).hexdigest()
        books.append({
            'id': sid, 'file': name, 'sha256': hashlib.sha256(raw).hexdigest(), 'title': title,
            'text': meta.get('Text', '').strip(), 'pictures': meta.get('Illustration', '').strip(),
            'translation': (meta.get('Translated By') or meta.get('Translation') or '').strip(), 'adaptation': meta.get('Adaptation', '').strip(),
            'licence': 'CC BY 4.0', 'level': level_of(pages), 'pages': len(pages), 'words': sum(words(p) for p in pages),
            'images': [[f, sha(os.path.join(folder, f))] for f in use],
            'translations': translations_of(a.text, sid, len(pages)),
        })
    out = {
        '_about': 'English stories of the African Storybook (africanstorybook.org, an initiative of Saide), CC BY, as published by the Global African Storybook Project. Built by tools/books/african_storybook_list.py – do not edit by hand.',
        'text': {'repo': TEXT_REPO, 'commit': TEXT_COMMIT, 'path': 'en/'},
        'images': {'repo': IMAGES_REPO, 'commit': IMAGES_COMMIT, 'path': 'medium/'},
        'books': books,
    }
    levels = {lv: sum(1 for b in books if b['level'] == lv) for lv in (1, 2, 3, 4)}
    print(f'{len(books)} stories; left out for the licence: {left_out["licence"]}, for the pictures: {left_out["pictures"]}; levels {levels}')
    print('translations: ' + ', '.join(f'{lang} {sum(1 for b in books if lang in b["translations"])}' for lang in TRANSLATIONS))
    if a.write:
        with open(OUT, 'w', encoding='utf-8') as f:
            f.write(json.dumps(out, ensure_ascii=False, separators=(',', ':')).replace('},{"id"', '},\n{"id"') + '\n')
        print('written', os.path.relpath(OUT))


if __name__ == '__main__':
    main()
