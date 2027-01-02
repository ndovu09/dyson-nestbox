# Retention schedule

These periods are enforced automatically by Dyson-Nestbox (hourly deletion job). Values marked *setting* can be changed by school admins in **School settings**; values marked *server* by the server operator.

| Data | Kept until | Default | Where set |
|---|---|---|---|
| Pupil account, sign-in pictures/PIN (hashed), home code | The pupil’s Hatch pack link expires after year end or leaving | Year-end date + 30 days | *setting*: last day of school year, days parents have to download |
| Pupil work, files, feedback, quiz answers and scores, spelling attempts, times tables results, marks against curriculum standards (kept when a task is deleted), practice-app progress | Same as above | | |
| Reading-aloud recordings and the teacher's marking, stars, pen marks and pinned notes on work, reading and seeing settings | Same as pupil work | | |
| Parents’ choices (each answer, its date, paper forms recorded by staff) | Same as the pupil account, so the school can show what was agreed while it keeps the data; included in the Hatch pack. Earlier rounds stay as history. Keep signed paper forms for the same time. | | automatic |
| School library (1.20.0): a pupil's loans, library card number and reviews; reservations (1.21.0); amounts asked for lost or damaged books (1.22.0) | Same as the pupil account (loans and reviews in the Hatch pack). When the account is deleted, reviews and reservations are deleted (a book on the reserved pile goes to the next person) and the pupil's name is removed from loans not yet brought back (the loan stays, without a name, so the copy can be found) | | automatic |
| Phonics (1.23.0): a pupil's practice answers and teachers' checks | Same as the pupil account; deleted with it | | automatic |
| Phonics (1.23.0): a teacher's recordings of sounds and words | Until the teacher deletes them, or their account is deleted | | automatic |
| Decodable stories a school writes (1.24.0) | Until a teacher deletes them | | automatic |
| Home reading (1.24.0): reading noted at home, the teacher's word back | One year after the day it was noted; deleted with the pupil | 1 year | automatic |
| Reading challenges (1.24.0) | Until a teacher deletes them, or the class is deleted | | automatic |
| Trip and activity forms and answers (1.24.0) | 90 days after the day of the trip or activity (or the deadline, if there is no day); deleted with the pupil | 90 days | automatic |
| Cover (1.24.0): which class, from when to when, who arranged it | 90 days after the cover ended | 90 days | automatic |
| Translations (1.24.0) | 30 days | 30 days | automatic |
| Room and equipment bookings, and the times a booking could not be made (1.26.0) | One year after the day of the booking | 1 year | automatic |
| Rooms and equipment: names, descriptions, photos, rules, periods, closed days (1.26.0) | Until a room manager deletes them | | automatic |
| Clubs, places, waiting lists and registers (1.27.0) | One year after the club's last day; a pupil's places and marks are deleted with the pupil | 1 year | automatic |
| Learning plans, reviews and comments (1.27.0) | Until a member of staff deletes the plan, or the pupil's record is deleted | | automatic (with the pupil) |
| Praise (1.27.0) | One year; deleted with the pupil | 1 year | automatic |
| Seating plans (1.27.0) | Until a teacher deletes them, or the class is deleted | | automatic |
| Fault reports (1.27.0) | One year after the fault was closed | 1 year | automatic |
| Staff training and policy records (1.27.0) | While the person works at the school; deleted with their account | | automatic |
| Class videos (1.26.0): the file, or for a YouTube/Vimeo link its address, title and a copy of its picture; clip times, notes, questions, who ticked it as watched and when | Until a member of staff deletes the video | | automatic |
| School library catalogue: books, copies, covers, settings | Until a librarian deletes them; covers no book uses are deleted after 2 days | | automatic |
| Self-service stations (1.21.0): computer name, who started it, when, last use, hashes of the pass and PIN | Until the school is deleted; the pass stops working when the station is closed, stopped or at its end time (midnight, or after at most 14 days) | | automatic |
| Yearbook files sent to a printer (1.20.0) | Until the printer deletes them after printing, as agreed in the Art. 28 agreement | [30] days after delivery | the agreement with the printer |
| Texts set for reading aloud | Until the teacher deletes them or the class is deleted (deleting a text deletes its recordings) | | automatic |
| Times tables sets (which tables a class practises) | Until the teacher deletes them or the class is deleted (pupils' results stay until the year end) | | automatic |
| Spelling lists and teacher recordings of words | Until the teacher deletes the list or the class is deleted; unused recordings after 2 days | | automatic |
| Hatch packs (ZIP files) and download links | Link expiry, or when the download limit is reached and the link expires | 30 days, 10 downloads | *setting* |
| School archive copy of packs | Link expiry (only if turned on) | Off | *setting* |
| Parent account | Deleted with the last linked child; unlinked parents with no pack after 14 days | | automatic |
| Staff account after leaving | Grace period after being marked as left | 30 days | *setting* |
| Messages and announcements | Age | 365 days | *setting* |
| Calendar events, replies and volunteer sign-ups | 60 days after the event ends | | fixed |
| Parent meeting times and bookings, parents' evenings, colleagues invited to a call | 30 days after the meeting (or the evening) | | fixed |
| Waiting lists for parent meetings | 60 days | | fixed |
| Teachers' meeting notes and the summaries sent to families (encrypted since 1.28.2) | 365 days after the meeting, or earlier with the child's account | | fixed |
| Video call set-up messages | In memory only, gone 1 minute after the call's end (never stored, never recorded) | | fixed |
| Live lessons (1.29.0): the lesson (class, title, times, who ran it) and its register (who joined, first and last seen) | 90 days after the lesson ended or was cancelled | 90 days | automatic |
| Live lesson set-up messages and state (who presents, who may speak, raised hands) (1.29.0) | In memory only, while the lesson runs (never stored, never recorded) | | fixed |
| Server status figures (1.29.0): processor, memory, disk, network, response times, numbers of people online – no personal data | 24 hours (one point a minute, in DATA_DIR/monitor.json) | 24 hours | fixed |
| Private calendar links for phones | 180 days after last use (or when turned off) | | fixed |
| Phone and browser notification addresses | Until notifications are turned off, the person signs out or the account is closed; the app's notification key after 90 days unused | | fixed |
| Photos and recordings captured in the phone app | On the phone: until sent to the school (then deleted). On the server: 7 days if not added to a nest | | fixed |
| Problem reports (🐞), with a screenshot if the person added one (1.29.1) | 90 days after being closed, at most 365 days; a deleted report's screenshot at once; a screenshot never sent after 1 day | | fixed |
| Ideas and feedback (💡), only on a server that saves them (`FEEDBACK_EXPORT_TOKEN`, 1.50.0): the words, role, language, page pattern and version – no name, no school | 365 days | | fixed |
| Safeguarding concern reports (encrypted) | 90 days after being closed (1.28.2: counted from the day of closing). **Before closing, the safeguarding lead copies the concern into the school's own child-protection record**, which follows the school's child-protection retention rules – Dyson-Nestbox is only the reporting channel | 90 days | fixed |
| Activity (audit) log | Age | 12 months | fixed |
| Deletion log (counts only, no names) | Age | 24 months | fixed |
| Sessions | Expiry: pupils at idle timeout or 8 hours; admins 12 hours (2 hours idle, 1.28.2); other staff 7 days; parents 90 days (30 days idle) | | fixed |
| Sign-in links and invitations | 15 minutes (sign-in link), 7 days (invitation) | | fixed |
| Uploaded files never attached to work (including unsaved pen layers, voice notes and reading recordings) | 2 days | | fixed |
| Email queue records | 30 days after sending | | fixed |
| Emails saved to disk when no mail server is set | 14 days | | fixed |
| Encrypted database backups | Age | 30 days | *server*: `BACKUP_DAYS` |
| Your own file backups (restic etc.) | Your choice — keep it close to `BACKUP_DAYS` | | operator |
| Server/proxy logs (shortened IP, time, page) | Your system’s log rotation — recommended 14 days | | operator |

With **carry-over** on, pupil data stays across school years and is only packed and deleted when the pupil leaves.

An admin can delete a person immediately at any time (*Delete*), or start the leaving process early (*Leaving: send Hatch pack*).

Data deleted from the live system remains in encrypted backups until those age out (`BACKUP_DAYS`). State this in your privacy notice. If a backup is ever restored, run `server/cli.js sweep` so expired data is deleted again.
