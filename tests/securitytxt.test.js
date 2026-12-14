// security.txt (1.34.1): a broken SECURITY_CONTACT – for example a second setting pasted onto its line, as
// found on the demo server in the weekly review of 14 December 2026 – is never published; the fallback is shown
// and Admin → Health says why. Expires is fixed by the release date.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { securityContact, securityTxt } from '../server/securitytxt.js';

const BASE = 'https://school.example.lu';

test('usable contacts are published as given', () => {
  assert.deepEqual(securityContact('mailto:j.dyson@orange.fr', BASE), { contact: 'mailto:j.dyson@orange.fr', ok: true, given: 'mailto:j.dyson@orange.fr' });
  assert.equal(securityContact('  https://school.example.lu/security  ', BASE).contact, 'https://school.example.lu/security');
  assert.deepEqual(securityContact('', BASE), { contact: 'mailto:security@school.example.lu', ok: true, given: '' });
  assert.equal(securityContact(undefined, BASE).ok, true);
});

test('broken contacts fall back and are flagged', () => {
  for (const bad of [
    'mailto:j.dyson@orangD0:2E:D6:6A:22:D3:D5:F1:BE:40:DA:FA:C9:9F:67:EF,1B:89:AA', // the 14 December slip
    'j.dyson@orange.fr', // no mailto:
    'mailto:a@b.lu, mailto:c@d.lu',
    'mailto:someone',
    'http://school.example.lu/security',
    'javascript:alert(1)',
    'mailto:a@b.lu\nContact: mailto:evil@x.lu',
  ]) {
    const r = securityContact(bad, BASE);
    assert.equal(r.ok, false, bad);
    assert.equal(r.contact, 'mailto:security@school.example.lu', bad);
  }
});

test('the file never carries a broken contact, and Expires follows the release', () => {
  const txt = securityTxt({ baseUrl: BASE, releaseDate: '2026-12-14' }, 'mailto:j.dyson@orangD0:2E:D6');
  assert.match(txt, /^Contact: mailto:security@school\.example\.lu\n/);
  assert.match(txt, /\nExpires: 2027-06-12T00:00:00Z\n/);
  assert.equal(txt.split('\n').filter((l) => l.startsWith('Contact:')).length, 1);
  const later = securityTxt({ baseUrl: BASE, releaseDate: '2026-12-14' }, '', Date.parse('2027-03-01'));
  assert.match(later, /Expires: 2027-06-12T00:00:00Z/, 'the same date on every request');
  assert.match(securityTxt({ baseUrl: BASE, releaseDate: '' }, '', Date.parse('2027-01-01T00:00:00Z')), /Expires: 2027-06-30T00:00:00Z/);
});
