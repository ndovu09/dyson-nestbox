// The legal notice of a school (1.28.1): who publishes the site and who hosts it. In Luxembourg this follows from the
// e-commerce Directive 2000/31/EC (art. 5) as applied by the amended law of 14 August 2000 on electronic commerce;
// in France from the LCEN (art. 1-1, "mentions légales").
// The server settings (LEGAL_* in /etc/dyson-nestbox.env) are the default for every school on the server; a school's
// admin can give its own host and/or publisher under Admin → School settings → Legal notice – useful when one server
// runs several schools, or when the details change and nobody with server access is at hand.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2

const clip = (s, n) => String(s ?? '').trim().slice(0, n);
const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

/** A school's own choice, cleaned: { ownHost, hostName, hostAddress, hostPhone, ownPublisher, anonymous, publisher, address, phone, director, email }. */
export function cleanLegal(v) {
  let o = v;
  if (typeof v === 'string') { try { o = JSON.parse(v || '{}'); } catch { o = {}; } }
  o = o && typeof o === 'object' ? o : {};
  const email = clip(o.email, 200);
  return {
    ownHost: !!o.ownHost, hostName: clip(o.hostName, 200), hostAddress: clip(o.hostAddress, 300), hostPhone: clip(o.hostPhone, 60),
    ownPublisher: !!o.ownPublisher, anonymous: false, // 1.28.2: a school always names itself (anonymity is only for private people, on the server)
     publisher: clip(o.publisher, 200), address: clip(o.address, 300),
    phone: clip(o.phone, 60), director: clip(o.director, 200), email: EMAIL.test(email) ? email : '',
  };
}

/** What the legal notice shows for a school: its own parts where it chose them, the server's otherwise. */
export function legalFor(cfg, school) {
  const S = cleanLegal(school?.legal);
  const E = cfg.legal || {};
  const host = S.ownHost && S.hostName ? { hostName: S.hostName, hostAddress: S.hostAddress, hostPhone: S.hostPhone }
    : { hostName: E.hostName || '', hostAddress: E.hostAddress || '', hostPhone: E.hostPhone || '' };
  const pub = S.ownPublisher
    ? { publisher: S.publisher, address: S.address, phone: S.phone, director: S.director || S.publisher, email: S.email }
    : { publisher: E.publisher || '', address: E.address || '', phone: E.phone || '', director: E.director || '', email: E.email || '' };
  return { ...host, ...pub, fromSchool: { host: S.ownHost && !!S.hostName, publisher: S.ownPublisher } };
}

// 1.28.2: the school's accessibility statement. Luxembourg's law of 28 May 2019 (Directive (EU) 2016/2102) asks
// public-sector bodies – State schools among them – to publish one, following the official template on
// accessibilite.public.lu: compliance status against EN 301 549, content that is not accessible, how the statement
// was prepared, a contact for feedback, and the enforcement procedure (SIP, Ombudsman). The standard sentences are
// translated in the app; the school writes only its own list of problems, in as many languages as it can.
const LANGS6 = ['en', 'fr', 'de', 'lb', 'pt', 'it'];
const DAY = /^\d{4}-\d{2}-\d{2}$/;
export function cleanAccessibility(v) {
  let o = v;
  if (typeof v === 'string') { try { o = JSON.parse(v || '{}'); } catch { o = {}; } }
  o = o && typeof o === 'object' ? o : {};
  const email = clip(o.contact, 200);
  const perLang = (x, n) => Object.fromEntries(LANGS6.map((l) => [l, clip(x?.[l], n)]).filter(([, t]) => t));
  return {
    enabled: !!o.enabled,
    status: ['full', 'partial', 'none'].includes(o.status) ? o.status : 'partial',
    prepared: DAY.test(String(o.prepared || '')) ? o.prepared : '',
    reviewed: DAY.test(String(o.reviewed || '')) ? o.reviewed : '',
    method: o.method === 'third' ? 'third' : 'self',
    auditor: clip(o.auditor, 200),
    contact: EMAIL.test(email) ? email : '',
    issues: perLang(o.issues, 4000),
  };
}
