# Dyson-Nestbox: guide for school admins
<!-- subtitle: Setting up your school, keeping it running, and solving common problems -->

> Protect your account → School settings → Add people → Inform families → Check health → Weekly checks → End of the year

## 1. The first day

1. Sign in and, in **Settings**, choose **Turn on two-step sign-in**. The admin pages need it.
2. **Admin → School settings**: name, “Run by”, contact email, default language, country, privacy notice link, last day of the school year, how long things are kept, and the school networks where class QR codes work.
3. **Admin → Features**: switch off what your school does not use. Nothing is deleted.
4. **Admin → Staff**: add staff with their role. Tick **Safeguarding lead** and **Librarian** for the right people. Choose the role **IT admin** for whoever looks after Dyson-Nestbox: they see only Health and Server status, and only they get problem reports and server alerts.
5. Add **pupils** and **parents** one by one, or with **Import and iSAMS** (CSV, iSAMS, OneRoster). You always see a preview first.
6. If staff have school Microsoft or Google accounts: **Admin → School settings → How staff sign in → Staff must use the school’s account**. Parents keep their email and password; pupils their pictures or PIN.

## 2. Before pupils start

1. Print the **Letter to parents** in the families’ languages. Parents answer the **parents’ choices** in the app, or on the paper form.
2. **Admin → School settings → Email**: send yourself a test email.
3. **Admin → Health**: everything should be green, and **Run a restore test now** should show that it worked.
4. Fill in the record of processing and the DPIA (templates in the documentation). If someone else hosts the server, sign an Art. 28 agreement with them.

## 3. Every week

- **Admin → Health**: email, backups, disk space, updates, reading books and problem reports.
- Make sure the backup folder is copied to another place.
- Read **problem reports**, and the **Activity log** if something looks wrong.

## 4. Updates

**Admin → Updates** tells you when there is a new version: install it there, or on the server with `deploy/update.sh vX.Y.Z`. Only releases signed with the project’s key are installed. The documentation and these guides on your server always match the version it runs.

## 5. During the year

- New pupils, leavers (**Leaving: send Hatch pack**) and changes of staff.
- A family asks for their data: open the pupil and choose **Download a copy (access request)**.
- To shut someone out at once without deleting anything (1.35.3): open the person and choose **Pause this account**. If something may be against the law, call the police, pause the account and delete nothing.
- Reading books: once, go to **Books → Starter list** and choose **Download the starter books**.

**New school year (1.24.0):** **Admin → Classes → Move classes up for the new year** moves every class on in one step, with new teachers; children staying down or leaving can be picked one by one, and a summary comes first. Print the new class QR cards afterwards. **Class cover** gives a class to a cover teacher until a date.

**Rooms and equipment (1.26.0):** under **Rooms → Manage**, admins choose room managers, who add rooms and equipment (a photo, a description or just a name), set the periods and closed days and approve requests. **Rooms → Usage** shows the busiest rooms, days and periods, and how often staff were turned away. Bookings are deleted a year after the day.

**1.27.0:** under **Training → Manage → Leads**, admins choose training leads and plan leads. Under **Rooms → Manage**, choose caretakers. Set the school's words for praise in a class's Praise tab. Before using learning plans, add them to the privacy notice and record of processing and check the legal basis with your DPO.

**Server status and live lessons (1.29.0):** **Admin → Server status** shows the processor, memory, disk space, network and how quickly Dyson-Nestbox answers, over the last hour or 24 hours – watch it during parents’ evenings and live lessons. Admins get an email when the disk is nearly full or the server stays overloaded. Live lessons use the same STUN/TURN server as video meetings; switch them off in **Admin → Features** if the school does not want them. Add them to the privacy notice and record of processing before the first one.

## 6. End of the year

**Admin → Data and year end**: on the date you set, Hatch packs are made and each family gets a private link by email. When the link expires, the data is deleted. Then set the date for next year and update the classes.

## If something goes wrong

| If… | Try this |
|---|---|
| Emails do not arrive | **School settings → Email**: send a test and read the reason shown. Check the SMTP settings and the domain’s SPF and DKIM records. |
| An admin lost the phone with their two-step sign-in | Another admin chooses **Reset two-step sign-in** in Staff, or the server operator runs `server/cli.js reset-admin-2fa name@school.lu`. |
| Someone forgot their password | They use **Forgot your password?** on the sign-in page, or you choose **Send password reset link** in Staff or Parents. A parent without an email address: **Sign-in letter** in Parents (1.39.0). |
| A teacher cannot see a class | **Admin → Staff**: give them the class, or tick **Can see all classes**. |
| A parent sees no child | **Admin → Parents**: link the parent to the child, and check that they hold parental responsibility. |
| An update is refused | The release is not signed, or the key is missing on the server. Read the message from `update.sh`; the updating guide explains what to do. |
| The disk is nearly full | **Admin → Health** shows the free space. Keep things for less time, delete old videos, or give the server a bigger disk. |
| The restore test fails | Act now: read the reason in **Admin → Health** and check the backup settings with the server operator. |
| Video calls do not connect between networks | Check the TURN settings, and open UDP and TCP 3478 and UDP 49160–49200 (TCP 5349 for TURN over TLS) in every firewall. |
| Separated parents: one should not see the other’s meetings, or only one pays | **Admin → Pupils → the child → Parents**: tick **separated – keep meetings apart** and who **gets the school’s bills**. |
| A feature is missing for everyone | **Admin → Features**: it may be switched off. |
| The website does not open | On the server: `systemctl status nestbox` and `systemctl status caddy`. `journalctl -u nestbox -n 50` shows the latest errors. |
| The server is slow during parents’ evenings or live lessons | **Admin → Server status**: if the processor or response stays high, choose a larger server; if the network is high, the TURN server relays a lot of video – give it its own machine or more bandwidth. |
