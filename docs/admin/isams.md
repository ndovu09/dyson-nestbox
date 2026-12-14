# Connecting iSAMS

Dyson-Nestbox can fill itself from **iSAMS**: pupils, their forms or teaching sets, staff and parent emails. The connection is **read-only and one-way** — Dyson-Nestbox never writes anything back to iSAMS — and it only keeps the few fields it needs.

> Status: built against the iSAMS Batch API’s documented JSON format and tested with sample data. Please test with a copy of your school’s data first, and tell us how it goes.
>
> **From 1.25.0: the key's client secret.** From **2 November 2026** iSAMS accepts Batch API requests only when they authenticate with the key's own **client secret** (as the maintained iSAMS client library spkm/isams-api does). Dyson-Nestbox 1.25.0 does the same: it asks iSAMS for a short-lived token with the key and its secret (`/auth/connect/token`, scope `apiv1`), then reads the Batch API with that token. Enter the **client secret** next to the key (step 2). The Batch API is expected to give way to the REST API; a REST connector is on the roadmap. If the connection fails, the **CSV export** from iSAMS still works (see [importing people](import.md)).

## What is read, and what is kept

| From iSAMS | Kept in Dyson-Nestbox |
|---|---|
| Current pupils: forename / preferred name, surname, NC year, form, school ID | First name (preferred name if set), last name, year group, class. The school ID is **not stored** — only a keyed hash, so records can be matched next time. |
| Contacts: name, email, linked pupils, correspondence flag | First name, last name, email, links to their children. Only contacts marked for correspondence by default. |
| Current staff: names, school email, user code | First name, last name, email, role (teacher by default). |
| Forms (with tutor and assistant tutor) or Sets and set lists (with teachers) | Class names and which staff teach them. |

**Never kept:** dates of birth, addresses, phone numbers, gender, nationality, medical, SEN, photos, or anything else iSAMS returns. They are dropped while reading.

## 1. Create a Batch API key in iSAMS

Ask your iSAMS administrator (in the *Control Panel → API Services Manager → Batch API*):

1. Create a new key named “Dyson-Nestbox”.
2. Allow **only** these methods:
   - PupilManager: **Current Pupils**, **Contacts (Filtered)**
   - HRManager: **Current Staff**
   - SchoolManager: **Forms**
   - TeachingManager: **Sets**, **Set Lists** (only if you want classes from teaching sets)
3. Under the key’s filters, limit pupils to the year groups that use Dyson-Nestbox if you can.
4. If iSAMS lets you restrict by IP, allow only your Dyson-Nestbox server’s IP.
5. **Integrator tab** (1.34.1): iSAMS asks who will use the key. Enter *Integrator:* `Dyson-Nestbox (self-hosted by <your school>)` and *Product:* `Dyson-Nestbox class lists`, so the key is easy to recognise and remove later.
6. **Cache expiry:** Batch data can be up to 24 hours old. Dyson-Nestbox syncs once a night, so the default is fine; if you need changes (a new pupil, a class move) to show the same day, set a shorter cache expiry on the key, for example 1 hour, and press **Preview sync now** after making the change in iSAMS.
7. Do **not** give the key the *Medical* or *SEN* methods, even though Dyson-Nestbox would drop that data while reading: what the key cannot read cannot leak.
8. Copy the key **and its Client Secret** (shown when you save the key in *Manage Batch API Keys*; iSAMS calls the key the Client ID).

## 2. Connect in Dyson-Nestbox

**Admin → Import and iSAMS → Connect iSAMS or OneRoster**

- **Source:** iSAMS (Batch API)
- **iSAMS address:** your iSAMS site, e.g. `https://isams.myschool.lu` (must be https)
- **Batch API key:** paste the key. It is stored encrypted and shown masked afterwards.
- **Batch API key’s client secret** (1.25.0): paste the secret. Also stored encrypted and masked; it is only ever sent in the body of the token request, never in an address.
- **Changing the address** (1.34.1): if you change the iSAMS address, type the key and the secret again. The saved ones are never sent to a new address; saving a new address without them is refused.
- **Make classes from:** *Forms (tutor groups)*, *Teaching sets*, or *Both*.
- **Only these year groups (optional):** e.g. `1, 2, 3`.
- **Sync automatically every night:** leave off until you are happy with a manual sync.

Choose **Save connection**, then **Preview sync now**.

## 3. Preview, then apply

The preview shows exactly what would change: new and changed pupils, staff, parents and classes, and pupils/staff who would **leave** because they are no longer in iSAMS. Nothing has changed yet. Choose **Apply these changes** when it looks right.

When applying, you can choose whether new staff and parents get email invitations straight away.

- Pupils who disappear from iSAMS start the **leaving process**: their parents get the Hatch pack, then everything is deleted when the link expires.
- People you added by hand in Dyson-Nestbox are never removed by a sync.
- Changing a name or class in iSAMS updates it in Dyson-Nestbox at the next sync.

## Nightly sync and its safety stop

With automatic sync on, the server syncs after 03:00. **If more than a quarter of pupils would be marked as leaving** (for example because the API key lost permissions or iSAMS returned an empty list), the sync stops and changes nothing; the result is shown on the import page. Run a preview to see what happened.

## Turning it off

Set the source to *Not connected* and save. The stored key is deleted. Pupils already imported stay.

## Troubleshooting

| Message | Likely cause |
|---|---|
| `isams_url_must_be_https` | The address must start with `https://`. |
| *iSAMS refused the key …* | No client secret entered – iSAMS needs it since November 2026. |
| *iSAMS did not accept the client secret* | Wrong secret, or a secret from another key. |
| *iSAMS could not be reached or gave an error* (`isams_http_401` / `403` in the activity log) | Wrong key, the key lacks a method listed above, or iSAMS is down. |
| No pupils in the preview | The key has no *Current Pupils* method, or a year-group filter excludes everyone. |
| Parents missing | The contact has no email, is not marked for correspondence, or *Contacts (Filtered)* is not allowed. |
| Classes have no teacher | The form’s tutor user code does not match a staff member returned by *Current Staff*. |
