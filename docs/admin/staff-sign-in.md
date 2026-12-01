# Staff sign-in with Google Workspace or Microsoft 365

Staff can sign in with their school Google or Microsoft account instead of a password. **Only staff** can use this; parents and pupils cannot. Only accounts from the school’s own domain (Google) or tenant (Microsoft) are accepted, and only if a staff account with the same email already exists in Dyson Nestbox — nobody is created automatically.

Dyson Nestbox uses OpenID Connect with PKCE, checks the token’s signature, issuer, audience, expiry and nonce, and only asks for `openid email profile`.

Admins who have turned on two-step sign-in must still sign in with password + code, so a compromised Google/Microsoft account cannot open admin pages.

Two people are involved: the **server operator** registers the app once; each **school admin** turns it on for their school.

## Google Workspace

**Server operator** (in Google Cloud Console, with an account in the school’s Workspace):

1. Create a project, then **APIs & Services → OAuth consent screen**: User type **Internal** (only your organisation), app name “Dyson Nestbox”, scopes `openid`, `email`, `profile`.
2. **Credentials → Create credentials → OAuth client ID** → *Web application*.
3. Authorised redirect URI: `https://YOUR-SERVER/auth/oidc/google/callback`
4. Put the client ID and secret in the server settings and restart:

   ```ini
   GOOGLE_CLIENT_ID=1234-abc.apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=...
   ```

**School admin:** *School settings → Google Workspace domain* = `myschool.lu`.

For a multi-school server, choose User type **External** on the consent screen (still only requesting `openid email profile`); each school’s domain check still applies.

## Microsoft 365 (Entra ID)

**Server operator** (Microsoft Entra admin center):

1. **App registrations → New registration**, name “Dyson Nestbox”.
   - Single school: *Accounts in this organizational directory only*.
   - Several schools: *Accounts in any organizational directory*.
2. Redirect URI (Web): `https://YOUR-SERVER/auth/oidc/microsoft/callback`
3. **Certificates & secrets → New client secret.** Note the expiry date and renew it in time.
4. API permissions: Microsoft Graph delegated `openid`, `email`, `profile` (default). Grant admin consent.
5. Server settings, then restart:

   ```ini
   MICROSOFT_CLIENT_ID=00000000-0000-0000-0000-000000000000
   MICROSOFT_CLIENT_SECRET=...
   ```

**School admin:** *School settings → Microsoft Entra tenant ID* = the school’s *Directory (tenant) ID* (a GUID, shown on the Entra overview page).

## Data protection note

Signing in with Google or Microsoft means those companies learn that a staff member signed in to your Dyson Nestbox. No pupil or parent data is sent to them. Mention this in your record of processing if you enable it.
