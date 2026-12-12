# Staff sign-in with Google Workspace or Microsoft 365

Staff can sign in with their school Google or Microsoft account instead of a password. **Only staff** can use this; parents and pupils cannot. Only accounts from the school’s own domain (Google) or tenant (Microsoft) are accepted, and only if a staff account with the same email already exists in Dyson Nestbox — nobody is created automatically.

Dyson Nestbox uses OpenID Connect with PKCE, checks the token’s signature, issuer, audience, expiry and nonce, and only asks for `openid email profile`.

Anyone who has turned on two-step sign-in types their authenticator code after Google or Microsoft (1.28.2), so a compromised Google/Microsoft account alone cannot open admin pages.

Since 1.30.0 someone the admin has added but who has never signed in can accept their invitation simply by signing in with the school account: the account becomes active and the invitation link stops working.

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

## Requiring the school's account (1.30.0)

**Admin → School settings → 🏫 How staff sign in:**

- *Staff may use the school’s account or an email and password* – as before.
- *Staff must use the school’s Microsoft or Google account* – for staff, including IT admins:
  - signing in with a password is refused (“Staff at this school sign in with the school’s Microsoft or Google account”), but only after the password was right, so the message does not reveal who works at the school;
  - emailed sign-in links and password resets are not sent;
  - an invitation shows the Microsoft/Google buttons instead of *choose a password*;
  - staff signed in with a password are signed out once, when you switch it on.

This can only be chosen once the school's Google domain or Microsoft tenant is filled in and the server operator has set up the app keys, and it needs your two-step sign-in. It is recorded in the activity log.

**Not affected:** parents (email and password, or a sign-in link), pupils (pictures or PIN, the class QR or their home sign-in card), and **admins who use two-step sign-in** – they keep their password and code as a way in if Microsoft or Google is down or the settings break. Keep at least two admins with two-step sign-in.

**Leavers:** when the school closes someone's Microsoft or Google account, they can no longer sign in to Dyson Nestbox either. Still mark them as left in **Admin → Staff**, so their sessions end at once and their data is handled by the retention rules.

**The Android app:** Microsoft and Google sign-in works in the web browser on phones, tablets and computers. In the Android app 1.3.0 it opens outside the app and cannot return, so with this setting staff use Dyson Nestbox in the browser (it can be added to the home screen) until a later app version supports it. Parents and pupils can keep using the app.

## Data protection note

Signing in with Google or Microsoft means those companies learn that a staff member signed in to your Dyson Nestbox. No pupil or parent data is sent to them. Mention this in your record of processing if you enable it.
