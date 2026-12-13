// Staff sign-in with Google Workspace or Microsoft Entra ID (OpenID Connect,
// authorization code flow with PKCE). Only accounts from the school's own domain or
// tenant are accepted, and only for staff the school admin has already added.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import crypto from 'node:crypto';
import { redirect, fail, readJson as readJsonBody } from './http.js';
import { randomToken, sha256 } from './security.js';
import { now, addMinutes } from './db.js';
import { SCHOOL_ACCOUNTS } from './perms.js';

const PROVIDERS = {
  google: { discovery: () => 'https://accounts.google.com/.well-known/openid-configuration' },
  microsoft: { discovery: (school) => `https://login.microsoftonline.com/${encodeURIComponent(school.microsoft_tenant)}/v2.0/.well-known/openid-configuration` },
};

const cache = new Map();
async function getJson(app, url) {
  const hit = cache.get(url);
  if (hit && hit.until > Date.now()) return hit.value;
  const f = app.fetch ?? globalThis.fetch;
  const res = await f(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('fetch_failed ' + url);
  const value = await res.json();
  cache.set(url, { value, until: Date.now() + 3600 * 1000 });
  return value;
}

const b64urlJson = (s) => JSON.parse(Buffer.from(s, 'base64url').toString('utf8'));

export async function verifyIdToken(app, idToken, { jwksUri, issuer, audience, nonce }) {
  const parts = String(idToken).split('.');
  if (parts.length !== 3) throw new Error('bad_token');
  const header = b64urlJson(parts[0]);
  const claims = b64urlJson(parts[1]);
  if (header.alg !== 'RS256') throw new Error('bad_alg');
  const jwks = await getJson(app, jwksUri);
  const jwk = (jwks.keys || []).find((k) => k.kid === header.kid);
  if (!jwk) throw new Error('unknown_key');
  const key = crypto.createPublicKey({ key: jwk, format: 'jwk' });
  const ok = crypto.verify('RSA-SHA256', Buffer.from(parts[0] + '.' + parts[1]), key, Buffer.from(parts[2], 'base64url'));
  if (!ok) throw new Error('bad_signature');
  const t = Math.floor(Date.now() / 1000);
  if (claims.iss !== issuer) throw new Error('bad_issuer');
  if ((Array.isArray(claims.aud) ? !claims.aud.includes(audience) : claims.aud !== audience)) throw new Error('bad_audience');
  if (!claims.exp || claims.exp < t - 60) throw new Error('expired');
  if (claims.nbf && claims.nbf > t + 60) throw new Error('not_yet_valid');
  if (nonce && claims.nonce !== nonce) throw new Error('bad_nonce');
  return claims;
}

export function register(r, app) {
  const { cfg } = app;

  r.get('/auth/oidc/:provider/start', async (ctx) => {
    const provider = ctx.params.provider;
    const conf = cfg.oidc[provider];
    if (!PROVIDERS[provider] || !conf) fail(404, 'provider_not_configured');
    const school = ctx.query.school
      ? app.db.get('SELECT * FROM schools WHERE slug = ?', ctx.query.school)
      : app.db.get('SELECT * FROM schools ORDER BY id LIMIT 1');
    if (!school) fail(404, 'school_not_found');
    if (provider === 'google' && !school.google_domain) fail(400, 'provider_not_enabled_for_school');
    if (provider === 'microsoft' && !school.microsoft_tenant) fail(400, 'provider_not_enabled_for_school');
    const disc = await getJson(app, PROVIDERS[provider].discovery(school));
    const state = randomToken(24), nonce = randomToken(16), verifier = randomToken(48);
    app.db.run('INSERT INTO tokens(id, kind, data, expires_at) VALUES (?,?,?,?)', sha256(state), 'oidc',
      JSON.stringify({ provider, schoolId: school.id, nonce, verifier }), addMinutes(now(), 10));
    const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
    const p = new URLSearchParams({
      client_id: conf.clientId, response_type: 'code', scope: 'openid email profile',
      redirect_uri: `${cfg.baseUrl}/auth/oidc/${provider}/callback`, state, nonce,
      code_challenge: challenge, code_challenge_method: 'S256', prompt: 'select_account',
    });
    if (provider === 'google') p.set('hd', school.google_domain);
    redirect(ctx.res, `${disc.authorization_endpoint}?${p}`);
  });

  // 1.28.2: the second step after a Google or Microsoft sign-in, for people who use two-step sign-in.
  r.post('/api/login/code', async (ctx) => {
    if (!app.limiter.hit('login:' + ctx.ip, 20, 10 * 60000)) fail(429, 'too_many_attempts');
    const b = await readJsonBody(ctx.req);
    const t = app.db.get("SELECT * FROM tokens WHERE id = ? AND kind = 'oidc_code' AND used = 0", sha256(String(b.step || '')));
    if (!t || Date.parse(t.expires_at) < Date.now()) fail(400, 'sign_in_expired');
    const user = app.db.get("SELECT * FROM users WHERE id = ? AND status = 'active' AND paused = 0", t.user_id);
    if (!user || !user.totp_enabled) fail(400, 'sign_in_expired');
    if (!app.checkTotp(app.db, user, b.totp)) {
      const tries = Number(app.db.get('SELECT data FROM tokens WHERE id = ?', t.id)?.data?.split(':')[1] || 0) + 1;
      if (tries >= 5) app.db.run('UPDATE tokens SET used = 1 WHERE id = ?', t.id);
      else app.db.run('UPDATE tokens SET data = ? WHERE id = ?', `${t.data.split(':')[0]}:${tries}`, t.id);
      fail(401, 'wrong_totp');
    }
    app.db.run('UPDATE tokens SET used = 1 WHERE id = ?', t.id);
    app.createSession(ctx, user, { twoStep: 1 });
    app.audit({ db: app.db, user }, 'sign_in_' + t.data.split(':')[0], user.id);
    return { ok: true };
  }, { noDemo: true });

  r.get('/auth/oidc/:provider/callback', async (ctx) => {
    const back = (code) => redirect(ctx.res, `/#/login?error=${encodeURIComponent(code)}`);
    const provider = ctx.params.provider;
    const conf = cfg.oidc[provider];
    if (!PROVIDERS[provider] || !conf) return back('provider_not_configured');
    const t = app.db.get("SELECT * FROM tokens WHERE id = ? AND kind = 'oidc' AND used = 0", sha256(ctx.query.state || ''));
    if (!t || Date.parse(t.expires_at) < Date.now()) return back('sign_in_expired');
    app.db.run('UPDATE tokens SET used = 1 WHERE id = ?', t.id);
    if (ctx.query.error || !ctx.query.code) return back('sign_in_cancelled');
    const st = JSON.parse(t.data);
    if (st.provider !== provider) return back('sign_in_failed');
    const school = app.db.get('SELECT * FROM schools WHERE id = ?', st.schoolId);
    try {
      const disc = await getJson(app, PROVIDERS[provider].discovery(school));
      const f = app.fetch ?? globalThis.fetch;
      const tokRes = await f(disc.token_endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
        body: new URLSearchParams({
          grant_type: 'authorization_code', code: ctx.query.code, redirect_uri: `${cfg.baseUrl}/auth/oidc/${provider}/callback`,
          client_id: conf.clientId, client_secret: conf.clientSecret, code_verifier: st.verifier,
        }).toString(),
      });
      const tok = await tokRes.json();
      if (!tok.id_token) return back('sign_in_failed');
      const claims = await verifyIdToken(app, tok.id_token, { jwksUri: disc.jwks_uri, issuer: disc.issuer, audience: conf.clientId, nonce: st.nonce });
      const email = String(claims.email || claims.preferred_username || '').toLowerCase();
      if (provider === 'google') {
        if (claims.email_verified !== true) return back('email_not_verified');
        if (String(claims.hd || '').toLowerCase() !== school.google_domain.toLowerCase()) return back('wrong_domain');
      }
      if (provider === 'microsoft' && school.microsoft_tenant && /^[0-9a-f-]{36}$/i.test(school.microsoft_tenant) && claims.tid !== school.microsoft_tenant) return back('wrong_domain');
      // 1.30.0: IT admins too; and someone the admin has added but who has not signed in yet ('invited') is let in –
      // the school's Microsoft or Google account proves the address – and their account becomes active.
      let user = app.db.get(`SELECT * FROM users WHERE school_id = ? AND email = ? AND status IN ('active','invited') AND paused = 0 AND role IN (${SCHOOL_ACCOUNTS.map(() => '?').join(',')})`, school.id, email, ...SCHOOL_ACCOUNTS);
      if (!user) return back('no_staff_account');
      if (user.status === 'invited') {
        app.db.run("UPDATE users SET status = 'active' WHERE id = ?", user.id);
        app.db.run("UPDATE tokens SET used = 1 WHERE user_id = ? AND kind = 'invite'", user.id);
        user = app.db.get('SELECT * FROM users WHERE id = ?', user.id);
      }
      // 1.28.2: someone who uses two-step sign-in types their authenticator code next (the school's account alone
      // is not enough). Otherwise a second step reported by the school's sign-in service ("amr": "mfa") counts
      // for staff – never for admins, who always use their own authenticator.
      if (user.totp_enabled) {
        const step = randomToken(24);
        app.db.run('INSERT INTO tokens(id, user_id, kind, data, expires_at) VALUES (?,?,?,?,?)', sha256(step), user.id, 'oidc_code', provider, addMinutes(now(), 5));
        return redirect(ctx.res, `/#/login?step=${encodeURIComponent(step)}`);
      }
      const mfa = Array.isArray(claims.amr) && claims.amr.includes('mfa') && user.role !== 'admin'; // IT admins: like staff (sessionIsTwoStep)
      app.createSession(ctx, user, { twoStep: mfa ? 2 : 0 });
      app.audit({ db: app.db, user }, 'sign_in_' + provider, user.id);
      redirect(ctx.res, '/#/');
    } catch (e) {
      console.error('oidc', e.message);
      return back('sign_in_failed');
    }
  });
}
