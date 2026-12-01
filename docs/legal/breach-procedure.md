# Personal data breach procedure — template

A breach is any security incident that leads to personal data being destroyed, lost, changed, disclosed or accessed without authorisation (GDPR Art. 4(12)) — for example a stolen server or backup disk, an admin account taken over, work shown to the wrong parent, or a QR sign-in card published online.

## Within the first hour

1. **Contain it.** Depending on the case:
   - Wrong person can see something → correct the parent link or delete the item.
   - Class QR code or sign-in card shared → *Make a new class code* / *New pictures* for that pupil.
   - Account compromised → *Unlock*, reset password, *Reset two-step sign-in*, and sign out sessions (changing the password signs out other devices).
   - Server compromised → take it offline (`systemctl stop nestbox` / `docker compose down`), keep disks and logs for investigation, do not wipe.
2. **Tell** the head teacher and the DPO, and the hosting provider if there is one.
3. **Write down** what happened, when, who noticed it, and what you did. Export the relevant entries from **Admin → Activity log**.

## Within 72 hours — assess and notify

Assess the risk to the people concerned: what data, how many people, children involved, how easily they can be identified, consequences.

| Risk | Action |
|---|---|
| Unlikely to result in a risk (e.g. encrypted backup disk lost, key safe) | Record it internally only (Art. 33(5)) |
| A risk | **Notify the CNPD within 72 hours** of becoming aware (Art. 33) — online form on <https://cnpd.public.lu> |
| A high risk (e.g. children’s photos exposed publicly) | Also **inform the families concerned** without undue delay, in clear language (Art. 34) |

If not all facts are known within 72 hours, notify with what you know and complete later.

## Afterwards

- Fix the cause (update the software, change procedures, retrain).
- If the cause may be a flaw in Dyson Nestbox, report it to the project privately (see [SECURITY.md](../../SECURITY.md)) — never include personal data.
- Keep the internal breach register entry: facts, effects, remedial actions (Art. 33(5)).

## Contacts

| | |
|---|---|
| Head teacher | [name, phone] |
| DPO | [name, phone, email] |
| Hosting / IT | [name, phone, email, out-of-hours] |
| CNPD | +352 26 10 60-1, <https://cnpd.public.lu> |
| Police (if a crime) | 113; emergency 112 |
