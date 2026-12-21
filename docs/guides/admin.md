# Guide for school admins

You look after your school’s Dyson-Nestbox: people, classes, settings and the end of the year. Admins can see all of the school’s data, so your account must use **two-step sign-in**. Since 1.28.2, an admin who has not turned it on can do nothing else until they have, and admin sessions end after 2 hours without use.

## 1. Protect your account

1. Sign in, open **⚙️ Settings**, and choose **Turn on two-step sign-in**.
2. Scan the QR code with an authenticator app (Aegis, FreeOTP, Google Authenticator or Microsoft Authenticator), then type the 6-digit code.
3. Admin pages unlock. If you lose your phone, another admin can **Reset two-step sign-in** for you in *Staff*; the server operator can also run `server/cli.js reset-admin-2fa you@school.lu`.
4. To move it to a new phone: **Settings → Two-step sign-in**, type your password and a current code, then **Move to a new phone**. The old phone keeps working until the new one's first code is typed.

### Who must use two-step sign-in (1.28.2)

**Admin → School settings → 🔐 Two-step sign-in.** Admins, **safeguarding leads**, **learning-plan leads** and staff who see **every class** must always use it: they can see the most sensitive records about children. Until they turn it on, Dyson-Nestbox shows them only the page to set it up. You can choose **All staff** to ask everyone. The card lists who still has to turn it on. Staff who sign in with the school's Google or Microsoft account type their code afterwards; e-mailed sign-in links never replace the code.

## 2. School settings

**Admin → School settings**

| Setting | Advice |
|---|---|
| School name, Run by, Contact email | “Run by” is shown to families before they sign in, so they know who is responsible for their data. |
| Default language | Used for new accounts without a language. Everyone can change their own language. |
| Country | (1.38.0) Luxembourg, France, Germany, United Kingdom, The Gambia or “Another country”. The privacy pages, the letter to parents and **Report a concern** name this country’s data protection law, its authority and its emergency numbers. See [the country of your school](../legal/countries.md). |
| Privacy notice link | Link to your published privacy notice (template in `docs/legal/`). |
| Last day of the school year | On this day Hatch packs are made and sent to parents. |
| Days parents have to download / Downloads allowed per link | Default 30 days and 10 downloads. After the deadline everything is deleted. |
| Keep each pupil’s nest into the next school year | On: nests carry over and are only packed when a pupil leaves. Off: every pupil gets a pack each year and starts empty. |
| Keep a school archive copy of each pack | Only if your school has a legal reason to keep one. It is still deleted when the link expires. |
| New classes: teachers approve work | Recommended on. Nothing a pupil adds is seen by families until a teacher approves it. |
| Quiet hours for staff | Staff are not emailed during these hours; parents are told teachers reply during school hours. |
| Delete messages and announcements after / Delete accounts of staff who left after | Retention periods. Shorter is better. |
| Allowed websites for task links | Teachers can only link to these domains, e.g. `ndovu.org.uk, rtl.lu`. |
| Class QR codes only work on these networks | Your school’s IP ranges, so class codes don’t work if shared outside school. Strongly recommended: while it is empty, the settings page shows a warning (1.28.2). |
| Sign pupils out after inactivity | For shared tablets. 15–30 minutes is typical. |
| Screen-break reminder for pupils | Minutes of use after which pupils are invited to take a short break (0 = off). See below. |
| Google Workspace domain / Microsoft Entra tenant ID | Turns on staff sign-in with those accounts (the server operator must add app keys too — see [staff sign-in](../admin/staff-sign-in.md)). |
| 🏫 How staff sign in (1.30.0) | *Staff may use the school’s account or an email and password* (as before), or *Staff must use the school’s Microsoft or Google account*: then staff, including IT admins, cannot use a password, an emailed sign-in link or a password reset, and invitations open with the Microsoft/Google buttons. Admins with two-step sign-in keep their password as a way in. Parents and pupils are not affected. See [staff sign-in](../admin/staff-sign-in.md#requiring-the-schools-account-1300). |

### School name and web address

Admins can change the **School name** and **Run by** at any time in **Admin → School settings**. The new name shows straight away on the sign-in page, in emails, letters and Hatch packs.

Each school also has a short **web address** (for example `chicken-school`). It is made from the name when the school is first set up, and it is used to pick the school at sign-in when one server hosts several schools, and in **Sign in with Google / Microsoft** links. Admins **cannot** change it, because links that use the old address would stop working. Renaming the school does not change it. Nobody sees it except in those links, so an old address is harmless. If you want it changed, ask the person who runs the server: they use `school-address` (see [command-line tools](../install/systemd.md#command-line-tools)).

### Logo and colours

At the top of **School settings**, under **Logo and colours**:

- **School logo** — upload a PNG, JPEG or WebP image. It is shown in the top bar and on the sign-in page. It is redrawn as a small PNG in your browser before uploading, which removes hidden data such as location. The logo is visible to anyone who opens the site, so never use a photo of children.
- **Colour scheme** — pick a ready-made scheme (Dyson-Nestbox, Ocean, Forest, Plum, Slate, Berry) or choose your own **main colour** (top bar and buttons), **background colour** (must be light) and **highlight colour** (notices and banners). The preview shows the result before you save. Text colours are adjusted automatically so everything stays readable (WCAG AA contrast); backgrounds too dark for readable text are refused.
- **Reset to default** brings back the original Dyson-Nestbox look.

### Information on the front page

Optional. Under **School settings → Information on the front page**, write a short text about this installation for families and staff, in as many of the four languages as you like: who runs it, where it is hosted (for example "a server in France run by our school"), who to contact about data, links to your own policies. Tick **Show this on the front page**. Each visitor sees their own language, or the first language you filled in.

It is plain text: leave a blank line between paragraphs; web addresses (`https://…`) and email addresses become links. No other formatting is possible, so nothing can be hidden in it. The front page also always shows links to the built-in documentation, *What Dyson-Nestbox stores*, the source code and the version number.

### Screen-break reminder

If you set a number of minutes (for example 20), pupils who have been using Dyson-Nestbox for that long see a calm full-screen message inviting them to stand up, stretch and look out of the window. It lasts one minute, then they carry on where they were. Five minutes or more away from the screen counts as a break. Nothing is recorded. Set 0 to turn it off.

## 3. Add people

You can add people one by one, or import them.

- **Staff → Add staff.** Choose the role:
  - *Admin* — everything, including settings and all data.
  - *Class teacher* — their classes; approves work, sets tasks, messages parents.
  - *Specialist teacher* — like a class teacher, for subjects across several classes.
  - *Support staff* — sees and helps in their classes; cannot message parents unless you tick *Can message parents*.
  - *IT admin* (1.30.0) — only **Health**, **Server status** and problem reports; no classes, pupils, families or messages. See [IT admins](#6k-it-admins-and-who-gets-problem-reports-1300).
  Tick **Can see all classes** or choose classes. Tick **Safeguarding lead** for the person who receives concern reports. They get an email invitation in their language, valid 7 days. If email is not set up yet, you are shown the invitation link to pass on yourself.
- **Pupils → Add pupil.** First name, last name, class, year group. They automatically get three sign-in pictures and a PIN. Parents answer the [parents’ choices](../admin/consent.md) in the app; you or the teacher can record a paper form. On the pupil’s page, untick **holds parental responsibility** for a linked parent who does not have it; for separated parents tick who **gets the school’s bills** and **separated – keep meetings apart** ([separated parents](../admin/separated-parents.md), 1.22.0).
- **Parents → Add parent.** Email, language, and the children they are linked to. Parents only ever see their own children.
  **A parent without an email address** (1.39.0): leave Email empty. The parent gets a **sign-in name** (for example `awa.jallow.k7m`; 1.47.0: the three random characters at the end mean nobody can guess it) and you print a **sign-in letter** with a QR code and a 16-character code. With it the parent chooses their own password; the code works once, for 14 days. Hand the letter over in a closed envelope. See [parents without email](../admin/parents-without-email.md).
- **Import and iSAMS** — see [import](../admin/import.md) and [iSAMS](../admin/isams.md). You always see a preview before anything changes.

Pupils are shown to other people as first name and initial (e.g. “Mia M.”).

**Forgotten passwords.**
- Staff and parents can use **Forgot your password?** on the sign-in page. They get a link that works once, for 60 minutes.
- You can also open the person under Staff or Parents and press **🔑 Send password reset link**. For someone who has not set up their account yet, use **Send invitation again** instead.
- **A parent without an email address** cannot get a link by email. Open the parent and press **✉️ Sign-in letter**: you print a new letter with a new code (valid 7 days). The old password works until the parent chooses a new one, and a code from an earlier letter stops working.
- After a reset, the person is signed out on all other devices. Two-step sign-in stays on.

**Checking email.** **School settings → Email** shows whether email is set up and lets you send yourself a test email. It also lists recent emails and whether each one was sent, failed (with the reason) or was saved on the server instead.

### Practice apps

The typing game and *Moien, Hong!* (Luxembourgish) are included and appear for every pupil. *Moien, Hong!* plays native-speaker recordings straight from **lod.lu**, the State's Luxembourgish dictionary; this is listed on the public “What Dyson-Nestbox stores” page. If your school does not want pupils' devices to contact lod.lu, ask the server operator to remove `"https://lod.lu"` from `web/apps/luxembourgish/app.json` (the games then work without sound). Mention it in your privacy notice if you keep it. See [practice apps](../developers/practice-apps.md).

### Features: switch off what your school does not use (1.16.2)

**Admin → Features** lists everything that can be switched off, in four groups:

- **Families and communication:** news and class story, messages, calendar events, parent meetings and parents' evenings, video calls, learning from home, hearts and comments from families, notifications in the browser, the Friday summary email.
- **Learning:** quizzes, weekly spelling, times tables, reading aloud, vocabulary, videos, all practice apps, the class wall, working together on one tablet.
- **Practice apps:** each bundled app on its own (data, French, Luxembourgish, maths, typing).
- **Tools for staff:** the shared task library, the printable journal, the classroom toolkit, photos and recordings from the phone apps.

Untick a feature and press **Save**: it disappears from menus and pages for everyone in the school, and the server refuses it too (a family's old link or an app shows “Your school has switched this off.”). Nothing is deleted – tick it again and everything is back as it was. Changes are written to the activity log.

Other switches stay where they were: approval of work, parents' choices and sign-in methods in **School settings**, frameworks in **Curriculum**, and anything the server operator sets (email, video relay, Android app links) in the server's settings.

## 4. Classes

**Admin → Classes** to create classes, add staff and choose how pupils sign in: 3 pictures (default), 4-number PIN, or no password (only for the youngest pupils on school-owned devices). Teachers can then print sign-in cards from their class page.

## 4a. Curriculum frameworks

**School admin → Curriculum** lists the frameworks teachers can link to tasks: the Luxembourg *plan d'études* (Luxembourgish descriptors), the National Curriculum in England (computing, times tables, languages) and the CSTA computer science standards. Untick any your school does not use. To add the **ISTE Standards**, the full *plan d'études* or your own goals, import a CSV file — see the [curriculum guide](curriculum.md).

### Competence overview

**Admin → Competence overview** shows, for each curriculum standard and each class, the share of pupils whose latest mark is *Met* or *Exceeding*, and how many pupils have been marked. Hover over a cell for the full count at each level. Choose the framework and the cycle at the top. It shows numbers only – never pupil names – so school leaders can see where a cycle needs support without watching individual children or teachers.

## 5. Concerns (safeguarding)

When a pupil’s work or a message worries someone, they use **Report a concern**. The report goes to the safeguarding leads by email (the email says only that there is a concern, never what it is) and appears under **Concerns**.

- Concerns are stored **encrypted**, and only admins and safeguarding leads can open them. Each time the list is opened, and each download, is written to the activity log (1.28.2).
- Dyson-Nestbox is the reporting channel, not the school's child-protection file. **Before you mark a concern dealt with, put it into the school's own child-protection record**: **⬇️ Download for the safeguarding record** gives a text file with everything in it. Closed concerns are deleted from Dyson-Nestbox 90 days after being closed.
- **To shut someone out at once without deleting anything** (1.35.3): **Admin → Staff**, **Pupils** or **Parents**, open the person, **⏸ Pause this account**. The person is signed out and cannot sign in until you choose **▶️ Open the paused account again**. Use it while the school looks into a worry: deleting an account also deletes what the school or the police may need.
- **If something may be against the law** – above all a sexual picture of a child – do not open it again, copy it or forward it. Call the police (113 in Luxembourg), pause the account and delete nothing. The steps are in the [content and safeguarding policy](../legal/content-policy.md).
- In an emergency, call 112.

## 6. Data requests

Families can ask for a copy of their data (GDPR Art. 15). Open the pupil, choose **Download a copy (access request)** and give the ZIP to the family securely. Corrections: edit the person. Deletion: **Delete** on the person (this is immediate and cannot be undone) or **Leaving: send Hatch pack** to give the family their copy first.

## 6a. Staff who are also parents

If a member of staff has their own child at the school, there is no need for a second account or email address. Open them under **Staff**, and in **Own children at this school** add their children. They then have **👪 Parent** in the **View as ▾** menu at the top (1.28.6; before, a separate *Parent view* button): in the parent view they see exactly what other parents see – their children’s nests, news, messages as a parent, the parents’ choices to answer – and none of their staff access. **View as ▾ → 🏫 Staff** takes them back; **🧒 Pupil** opens a class’s pupil view from either. They are listed under **Parents** too, and count as a parent with parental responsibility for the choices (you can change that on the child’s page). If they leave the school and their staff account is deleted, link the children to a parent account instead.

## 6b. Letter to parents

**Admin → Letter to parents** makes a ready-to-print letter for families, with the school's logo and the Dyson-Nestbox logo, in English, French, German or Luxembourgish. It is filled in from this school's settings, so it always says what Dyson-Nestbox actually does here:

- where the data is stored (this server's address, who runs it, and – if you type it – where the server is), and that there are no adverts, tracking or sharing with companies; encrypted connections and backups (with the backup period);
- what is stored and what is never collected;
- who sees what (including teacher approval if new classes use it, and that other families only see a child's photos if every parent with parental responsibility agreed);
- the four questions parents are asked, and the rules (no answer = no, any parent's no wins);
- how long things are kept: the last day of the school year and the download period for the Hatch pack (or, with carry-over, until the child leaves), and the message deletion period;
- parents' rights, the contact email for data questions, and the CNPD;
- how to get started: the website address with a QR code, and the Android app (Google Play, F-Droid when listed, other ways).

Choose the language and date, add who signs it and anything else you need, then **Print or save as PDF**. Your additions are remembered on this computer only. Print one version per language your families need. Change dates and periods in **School settings** – the letter follows.

## 6c. Calendar, class story and family comments (1.8.0)

- **Calendar:** admins can add **whole-school events** (choose *Whole school* under *For*); teachers add events for their classes and offer **parent meeting** times. Families reply, sign up to help and book meetings in **📅 Calendar**. Events are deleted 60 days after they end and meeting times 30 days after. Calendar files and phone links use the time zone in `SCHOOL_TIMEZONE` (default `Europe/Luxembourg`).
- **Private calendar links** for phones are stored only as a hash, can be stopped by their owner at any time, and are deleted after 180 days unused. They are not available in the demo.
- **Class story:** photos and videos in news are checked against the parents' choices when they are posted (every child shown needs *photos* and *other families may see*), and hidden again at once if a family changes its mind. School-wide news may only have photos in which no child can be seen. Story pictures are deleted with the news item.
- **Family hearts and comments** on a child's work are only possible for that child's own parents; every comment is read by a teacher before the child sees it. They are part of the child's record (and the Hatch pack) and are deleted with it.
- The "What Dyson-Nestbox stores" page lists all of this automatically.

## 6d. School health and problem reports (1.9.0)

**Admin → Health** shows in one place whether the server is well: free disk space, stored data, whether uploaded files are encrypted, the last backup (database and files), the last **restore test**, the last email sent or failed, background jobs, the version (and the newest Android app) and open problem reports. Anything marked ⛔ needs attention now.

- **Run a restore test now** once, and then every term (or `deploy/nestbox-cli.sh restore-test` on the server). It opens the latest backup in a temporary folder, checks the database and a sample of the backed-up files, and deletes the copy. A backup only helps if it can be restored.
- **Problem reports:** parents and staff can use **🐞 Report a problem** at the bottom of every page. The report goes only to the school's **IT team** (1.30.0 – see below; you get an email that there is one, not what it says), with the technical details the person was shown before sending: version, page, screen size, browser, language and recent error messages. *(1.29.1)* Staff and parents can add a **screenshot** – taken from the page on a computer, or made with the device's own buttons – and circle or draw on what is wrong; they black out anything private with **⬛ Hide** and must tick that nothing private is visible. Click the picture to open it full size. It is stored encrypted, only admins and the sender can open it, and it is deleted with the report. Nothing is sent outside the school's server. **Mark as solved** when it is dealt with; solved reports are deleted after 90 days and all reports after 12 months.
- **Check this device** (`#/device-check`, linked from the report window) tests whether a phone or tablet can do everything Dyson-Nestbox needs: screen height, pop-ups, drawing, voice recording, uploads, calendar, storage and working offline. Nothing is kept.

## 6i. Server status (1.29.0)

**Admin → Server status** shows how busy the server is and how much room it has left: the processor (the whole server and Dyson-Nestbox itself), memory, free disk space with the size of the database, files and backups, network traffic in and out, and the **response delay** (how much later Dyson-Nestbox answers because it is busy; under 200 ms is fine). It also shows how many people are signed in, in live lessons and in video meetings. Graphs cover the last hour or 24 hours, refresh every 15 seconds, and can be read as a table. Only numbers are shown, never who.

Watch it during parents’ evenings and live lessons. The IT team (1.30.0; all admins if there is none) gets an email when the disk is nearly full or the processor or memory stays very high for 10 minutes, at most once every 6 hours for each problem. The page lists what to do in each case. On a server shared by several schools, the alerts go to the platform admins.

## 6l. A badge for your server (1.37.0)

**Admin → Updates** has a card **Dyson-Roost badge for this server**. Dyson-Roost looks at your server from outside once a week – HTTPS and security settings, the privacy and legal notices it shows, and whether Dyson-Nestbox is up to date – and gives it a level, from working towards to platinum. Dyson-Roost is made by the same people as Dyson-Nestbox, so it is not an independent check.

Nothing is checked until you choose **Turn on**. Only the server's address is sent, never anything about pupils, families or staff. Anyone can see the level; the details open only with **your private link**, which you keep like a password. **Turn off** removes the server from Dyson-Roost at its next check. More: [a Dyson-Roost badge for your server](../admin/server-badge.md).

## 6k. IT admins and who gets problem reports (1.30.0)

Whoever looks after Dyson-Nestbox – a technician, the IT coordinator, an outside company – does not need to see children. Give them the role **IT admin** (**Admin → Staff → Add staff → Role**):

- They see only **Health**, **Server status** and **problem reports** (with screenshots), can reply to a report by email, mark it solved or delete it, and run the restore test.
- They see no classes, pupils, families, messages, concerns, settings or activity log; the server refuses everything else, whatever page they try.
- They must use two-step sign-in, like admins.

**Problem reports and server alerts go only to the IT team:** the IT admins, plus any admin you tick as **Also gets problem reports and server alerts (IT team)** on their staff page. If there is nobody in the IT team, they go to all admins as before. **Admin → Health** shows at the top who receives them. On a server shared by several schools, server alerts still go to the platform admins.

To change an IT admin into a teacher (or the other way), edit them and change the role: classes and staff rights are cleared when someone becomes an IT admin.

## 6j. Live lessons (1.29.0)

Teachers can teach a class online from the class page (**📡 Live lessons**), for example on a snow day: see the [home learning guide](home-learning.md). Live lessons need the same TURN server as video meetings – since 1.34.1 a TURN relay, not STUN alone, so pupils' home internet addresses never reach the teacher's browser – and can be switched off under **Features**. Before the first one, make sure the school's privacy notice and record of processing mention them (the templates in `docs/legal` do), and that families have their children's home sign-in cards.

## 6f. School yearbook (1.18.0)

**Admin → Features → 📚 School yearbook** (on by default). When it is on, families are asked a fifth question – photos and videos of their child in the printed school yearbook – which every parent with parental responsibility must answer yes to, like sharing with other families. Existing families are asked it the next time they sign in; their other answers stay. Full-quality copies of photos and videos are kept only for children with that yes, and deleted within an hour of a no. Teachers choose work for the yearbook and download it from the class's **📚 Yearbook** page (see the teacher guide).

**Admin → Yearbook** (1.18.1) is where the yearbook is put together. Every class is a 📁 folder showing the photos and videos its teachers chose. Tick the ones you want (**Select all** / **Select none** per class); your ticks are saved, so you can come back over several days. Then press **⬇️ Export {class}** for one class (1.20.0: you first confirm that only children whose families agreed can be recognised – leave out or crop photos where a classmate can be seen – and can choose neutral file names such as `wren-class-0001.jpg`) – the ZIP is named after it, e.g. `yearbook-Wren-Class-2026-12-05.zip` – or **⬇️ Export everything selected** for one ZIP with a folder per class. Every file name starts with the class name and the child's name (`Wren Class - Mia M. - 3.jpg`). Files are in full quality where the school kept a copy; children whose families have not (or no longer) agreed are shown greyed and never exported. Very large sets (over 1.5 GB) are split: the README in the ZIP lists any file left out to download on its own. Every export is noted in the activity log. If your school makes no yearbook, switch it off: then families are not asked and no full-quality copies are kept. Update your privacy notice and paper form (both templates in `docs/legal/` have the new question).


## 6g. Reading books (1.19.0)

**Admin → Features → 📚 Reading books** (on by default) switches the bookshelf on and off. Teachers add books from the starter list, make their own, and give them to classes (see the teacher guide). 1.20.0: the 80 books of the starter list come as **one file** published with Dyson-Nestbox on Codeberg, so your server never asks Project Gutenberg's website (whose robot policy asks programs not to). Once, go to **📚 Books → Starter list** and press **⬇ Download the starter books** (a few hundred MB from `codeberg.org`; you can leave the page), or **Upload the file** if your server has no internet access. **Admin → Health → Reading books** shows whether it is there. Adding a book then takes seconds. Staff can still upload one book's “HTML (zip)” file (up to 40 MB). Books by someone officially recorded as *mort pour la France* would wait until 100 years after their death (none on the list). Admins can change and delete any book; teachers can change books brought in from the starter list, and their own. *Captain Sharko's Motley Flock* comes with Dyson-Nestbox and can be hidden from pupils but not deleted. What each pupil has read (book, page, when finished) is kept like other learning records and goes when the pupil leaves.
## 6h. School library (1.20.0)

**Admin → Features → 🏫 School library** (on by default) lends the school's printed books. Mark the people who run it in **Admin → Staff → (name) → Librarian (runs the school library)**; admins are librarians anyway. Librarians use **🏫 School library** in the menu: the desk, the books, loans and reminders, reviews to approve, import and export (CSV, Excel, MARC – for example from Reading Cloud) and settings. 1.21.0: a **🖥️ self-service station** – a library computer where children bring books back and borrow them by scanning the book and then their name on a printed class barcode list; it can do nothing else, and closes with a PIN – and **reservations** (a reserved book is not lent at the station: the child is told to put it on the reserved pile). 1.22.0: ISBNs also looked up at the Library of Congress, with the fullest description and the biggest cover chosen; a **price** for each book, and – if the school turns it on – families of a child who lost a book are asked to pay its price plus an optional admin fee (Dyson-Nestbox records it, the school collects it). Everything is in the [school library guide](library.md).

**🔤 Phonics** (1.23.0, Admin → Features): sounds and words in English, French, German and Luxembourgish, used in class and at home, with results in the mark book – see the [phonics guide](phonics.md). ISBN look-ups send only the ISBN, from the server (Open Library, BnF, DNB, Google Books – each can be switched off in the library's settings).

**⬆️ Moving classes up** (1.24.0, Admin → Classes): every class moves on to the new school year in one step – a new class with its new teachers, or the same class renamed; children staying down, changing class or leaving can be chosen one by one; a summary first. See [moving classes up](move-up.md).

**🧑‍🏫 Class cover** (1.24.0, Admin → Classes → Class cover): give any class to a colleague or supply teacher until a date; the access ends by itself and, for supply teachers, the account can be paused afterwards. See [cover](cover.md).

**📋 Trip and activity forms**, **🏡 Home reading** and **🌐 Translate messages** (1.24.0, Admin → Features). Translation needs a translation service the school runs itself – see [translation](../install/translation.md). It is machine translation (a machine-learning system): tell the staff and families who use it that it can make mistakes, and to check anything important – the EU AI Act asks schools that use such tools to make sure staff understand them (AI literacy, Regulation (EU) 2024/1689 art. 4). Each translation is labelled as one.

**⚖️ Legal notice** (1.28.1, Admin → School settings): who publishes the site and who hosts it, shown at **Legal notice** at the bottom of every page. The server's settings (`LEGAL_…` in the settings file) are the default; choose **Our own host** and/or **Our own publisher** if your school's details are different – for example when one server runs several schools, or the hosting changes. A school always gives its name, address, director of publication (usually the head teacher) and a contact e-mail (1.28.2: a school cannot publish anonymously; that is only for a private person, on the server). In Luxembourg, this information follows from the e-commerce Directive as applied by the amended law of 14 August 2000; in France from the LCEN. Changes are written to the activity log.

**♿ Accessibility statement** (1.28.2, Admin → School settings): State schools in Luxembourg must publish one (law of 28 May 2019 on the accessibility of websites and mobile applications of public sector bodies). Dyson-Nestbox writes the standard parts in all six languages – the commitment, the compliance status against EN 301 549, what Dyson-Nestbox does for accessibility, and the enforcement procedure (SIP and the Ombudsman). You choose the status, the date and how you checked (self-assessment or a third party), give a contact e-mail, and list the problems you found in as many languages as you can. Tick **Publish** to show **Accessibility statement** at the bottom of every page. Review it at least once a year. Template and guidance: [accessibilite.public.lu](https://accessibilite.public.lu/en/obligations.html).

**🖌️ Styles** (1.28.0, Admin → School settings): offer styles besides your colours – Calm, Compact, Playful, Notebook, Clear (high contrast) and Night – and choose the default for staff and families and for pupils. Nothing changes until you choose: Classic stays the default. See [styles](styles.md).

**1.27.0** (Admin → Features, all on by default): **⚽ Clubs** ([clubs](clubs.md)); **🧩 Learning plans** – sensitive data: encrypted, only the child's staff, **plan leads** and admins, every opening logged, shared with the family only on purpose ([learning plans](plans.md)); **⭐ Praise** in the school's own words (set them at the bottom of a class's Praise tab) and **🪑 Seating plans** ([seating and praise](seating-praise.md)); **🔧 faults** on rooms and equipment, with **caretakers** chosen under Rooms → Manage; **🎓 Training and policies** with **training leads** and weekly reminders ([training](training.md)). Choose training leads and plan leads under **🎓 Training → Manage → Leads**. Before using learning plans, add them to your privacy notice and record of processing (templates updated) and check the legal basis with your DPO.

**1.40.0:** **⚠️ Risk assessments** ([risk assessments](risks.md)). Staff write them; you set the **approval chain** under **Risk assessments → ⚙ Approval chain** (it starts as Safety officer → Head teacher, and an admin approves a step until you name people). You can also import the files of the earlier risk assessment tool there, and allow approved assessments to be read without signing in, for QR labels on machines.

**1.44.0:** **Languages of the school's content** (**Admin → Settings → School**): choose the languages teachers write tasks, “I can” lines, spelling lists, reading passages and books in – English, French, German, Luxembourgish, Portuguese, Italian, and the seven languages of The Gambia's Learning in Language Policy (Jola, Mandinka, Manjak, Pulaar, Serer, Soninke, Wolof). The menus stay in the six interface languages. A school that chooses nothing keeps English, French, German and Luxembourgish. Pupils see a task in their own language when it has one, and can switch to the others. Most devices cannot read the Gambian languages aloud, so teachers record words and instructions themselves. African Storybook books are also offered in French and Portuguese when the school uses those languages. Schools whose **Country** is The Gambia get **The Gambia – Lower Basic Learning Achievement Targets** under **School admin → Curriculum** ([Curriculum](curriculum.md#the-gambia-lower-basic-learning-achievement-targets)).

**1.43.0:** **🌍 African Storybook** ([African Storybook books](african-storybook.md)): staff can add 227 English picture books from the African Storybook under **📚 Books**, for any country. The school's server fetches each book from GitHub when it is added (only the request for the story's files, no personal data) and checks every file; the pictures are then stored on your server. **Admin → Features → 📚 Reading books** switches books off as before.

**1.42.0:** **📶 Low data and offline** ([Low data and offline](low-data.md)). **Admin → Settings → School → Low-data mode on every device** makes pictures and videos load only when they are tapped, on every device of the school; each person can choose otherwise for their own device. Parents and staff can keep the pages they open on their own device to read them without a connection, and readers can keep books from public collections; **Admin → Features → 📴 Reading without a connection** switches that off. Nothing of this is stored on the server.

**1.41.0:** **🔳 QR codes** ([QR codes](qr.md)) for staff: links, Wi-Fi, contacts and e-mail, many codes from a list, A4 sticker sheets and thermal labels. It runs on the device and stores nothing; **Admin → Features** switches it off.

**🚪 Rooms and equipment** (1.26.0, Admin → Features, on by default): staff book rooms and equipment; choose **room managers** under **🚪 Rooms → Manage**, who add rooms (with a photo, a description or just a name), set the school's periods and closed days, approve requests and see the **usage map** of the busiest rooms, days and periods. See [rooms and equipment](rooms.md).

**🎬 Safe videos** (1.26.0): YouTube and Vimeo links are checked by the server and play only the chosen part; every video needs a member of staff's "I watched it all" tick before children see it (videos already shared before 1.26.0 count as ticked by the person who added them). The page may only frame youtube-nocookie.com and player.vimeo.com. See the teacher guide.

**▶️ YouTube and Vimeo links** (1.34.1, Admin → Features, on by default): before a child presses play, the video picture says *“Pressing play connects to YouTube (Google). Adverts may appear.”* (or Vimeo), because playing loads that site's player on the child's device, which may store data there and show adverts chosen by the video's owner. Switch this off to use **your school's own video files only**: children then see no YouTube or Vimeo videos, staff cannot add new links, and the links already added are kept, marked, until it is switched on again. For the youngest classes, files are the safer choice.

**Cover** (1.25.0): when a class teacher gives cover, the school's admins get an e-mail with who, which class and the dates, and can end it under **Class cover**.

**Setup**: from 1.24.0, the setup wizard asks where class QR codes may be used (only on the school's network, or anywhere) and suggests the network the computer is on. The same setting is under Admin → School settings.

## 6e. Pupil view (1.17.0)

Every member of staff with a class, admins included, can choose **View as ▾ → 🧒 Pupil** at the top or press **🧒 Pupil view** on the class page (1.18.0: or **👪 Family view**, or **📺 On the board**) to see a class as its pupils (or families) do, through the class's **sample pupil** (🧪). It has no family, no sign-in pictures or card, never appears on the class QR code, in **Pupils**, in parents' choices or in the counts, and is left out of roster imports and the end of the year. It is deleted with its class. Its work appears in the class's approval list, mark book and class nest so teachers can test tasks; families never see it. Switching is written to the activity log.

## 7. The end of the school year

**Admin → Data and year end**

- On the date you set, the server runs year end automatically at night. You can also choose **Run year end now** and type `YEAR END`.
- Each pupil’s work is packed into a **Hatch pack**, a ZIP that opens in any browser, even offline, in all six languages.
- Each linked parent gets a private link by email in their language, and reminders 7 days and 1 day before it expires.
- When the link expires, the pupil’s account, work, files, quiz results and pack are deleted. The **deletion log** keeps counts only, never names.
- With carry-over on, only leavers are packed. Mark a pupil as leaving during the year with **Leaving: send Hatch pack**.
- Then set next year’s date to start again.

## 8. Activity log and backups

**Activity log** shows who did what (sign-ins, changes, exports, admin views of messages) for 12 months. Backups of the database and of the uploaded files are encrypted and kept for the number of days the server operator chose; uploaded files are also encrypted on the server itself (1.9.0). See [backups](../install/backups.md) and **Admin → Health**.

## 9. Before you start with pupils — checklist

The full list, with the reasons behind it, is in [GDPR compliance](../legal/compliance.md) ([FR](../legal/compliance.fr.md), [DE](../legal/compliance.de.md), [LB](../legal/compliance.lb.md)).

- [ ] Two-step sign-in on for every admin, safeguarding lead and learning-plan lead (Admin → School settings → Two-step sign-in shows who is missing)
- [ ] Class QR codes limited to the school's network
- [ ] Legal notice and (State schools) accessibility statement published
- [ ] School settings complete, privacy notice published and linked
- [ ] Record of processing and DPIA filled in (templates in `docs/legal/`)
- [ ] Article 28 agreement signed if someone else hosts the server
- [ ] Safeguarding lead set
- [ ] Email works (send yourself an invitation)
- [ ] Backups tested: **Admin → Health → Run a restore test now** shows ✅, and the backup folder is copied to another place
- [ ] Parents informed: **Admin → Letter to parents** printed in the families' languages (plus, if you use paper, the [parents’ choices form](../legal/image-consent.md)); privacy notice link set in School settings
- [ ] **Admin → Parents’ choices** checked with your data protection officer (see [Parents’ choices](../admin/consent.md))
