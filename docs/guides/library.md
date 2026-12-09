# The school library

*New in 1.20.0; self-service station and reservations new in 1.21.0.* The **School library** lends the printed books on the school's shelves. Librarians lend and take back books at a library desk, add books by scanning their ISBN, print barcode labels, library cards and class barcode lists, and approve pupils' reviews. Children can also lend and bring back books themselves at a **self-service station** – a library computer that can do nothing else. Pupils see the books they have and have read, **reserve** books, and write reviews. Families see on their child's page which library books are at home, which are reserved and which ones the child has read before.

It is separate from **Books** (reading books pupils read on screen) and from the **Task library** (tasks and quizzes teachers share).

## Who can do what

| | Librarians (admins, and staff marked as librarian) | Other staff | Pupils | Families |
|---|---|---|---|---|
| Look through the books, read approved reviews | ✓ | ✓ | ✓ (books with a copy) | from their child's books |
| Lend and take back, add and edit books, print labels and cards | ✓ | – | – | – |
| Approve reviews, import and export, settings | ✓ | – | – | – |
| Write a review | ✓ (shown at once) | ✓ (approved first) | ✓ (approved first) | – |
| Reserve a book | ✓ | ✓ | ✓ | see their child's |
| See loans | everyone's | – | their own | their child's |
| Start and stop the self-service station, see a reader's history | ✓ | – | – | – |
| Use the self-service station | – | – | ✓ (with no sign-in) | – |

**Admin → Staff → (a member of staff) → Librarian** makes someone a librarian. Admins always are. **Admin → Features → School library** switches the whole library on and off.

## Getting started

1. **Settings** (School library → ⚙️ Settings): how many days a book may stay at home (14), how many books a pupil may have at once (2), how often a loan may be renewed, whether pupils may renew their own books, how many books a pupil may reserve at once (3; 0 switches reservations off), how many days a reserved book waits on the pile (7), whether families are asked to pay for lost books (and an admin fee), where ISBNs are looked up, and how new barcode labels are numbered (B00001, B00002 …).
2. **Bring in your books**, either:
   - **from your old system** (Reading Cloud or another one): see *Import* below; or
   - **one by one**: Books → **＋ Add a book**, scan the ISBN on the back of the book (or type it). Dyson Nestbox looks the book up and fills in the title, author, publisher, year, pages, description, price and cover. Check them, choose how many copies, and save. A book with no ISBN (or one no catalogue knows) is typed in. See *Where books are looked up* below.
3. **Labels**: each copy needs a barcode. If your books already have labels from the old system, scan them in *Or: barcodes already on the books* (or import them). Otherwise Dyson Nestbox numbers the copies and you print **🏷️ Labels** (Code 39, which every USB scanner reads) and stick them inside the cover.
4. **Class barcode lists or library cards**: 🧒 Readers → choose a class → **🖨️ Print the class barcode list** (one sheet per class, each child's name next to their barcode – keep them at the station), or Books → **🪪 Library cards** for a card per pupil. Both show the same barcodes, so a child can use either. Scanning one at the desk or the station chooses the pupil. Without them, librarians can type the name or pick from the class list at the desk.

## At the library desk

**School library → 🛎️ Desk.** A USB barcode scanner works like a keyboard: click in the box once and scan. On a tablet or phone, **📷 Camera** reads barcodes with the camera (the browser's own reader where there is one, otherwise Dyson Nestbox's reader for ISBNs and its own labels – it works on iPads too).

**Lend books:** scan the pupil's card (or type the name, or pick from a class), then scan each book. You can scan the book's own label or its ISBN: with the ISBN, a copy that is on the shelf is lent. Dyson Nestbox warns, and lets you go on, when a pupil already has as many books as allowed, when a copy is still lent to someone else (it is taken back from them first), or when a copy is marked lost or damaged. The due date is set by the settings; a Saturday or Sunday moves to the Monday. Change it for one loan with *Due back*.

**Take books back:** press **↩ Take books back** and scan each book. Late books are marked. **Next person** clears the desk for the next pupil.

## The self-service station

Children run the library themselves, as with Reading Cloud's self-service screen:

- **To bring a book back**, they scan it. The screen says thank you (and, kindly, if it was late).
- **To borrow a book**, they scan the book, then **their name on the class barcode list** (or their library card). The screen shows the date to bring it back. A child can also scan their name first and then the books.
- **A reserved book**: if someone has reserved the book – or the copy is on the reserved pile for someone else – it is **not lent**. The screen says *This book is reserved – please put it on the reserved pile*. When a returned book is wanted by someone, the screen says the same, so it goes straight on the pile.
- **Library cards** (1.25.0): card numbers are random – “N”, eight digits and a check digit – so nobody can guess a classmate's number at the station and borrow in their name. Cards made before 1.25.0 (“P00042”) were given new numbers when the server was updated: **print the cards and class barcode lists again**. Imported numbers (for example from Reading Cloud) may be easy to guess too: the card page warns and offers **🔀 Give these cards new numbers**. The station only lends to a name scanned at that station a moment ago, and slows down after ten unknown codes in a minute.
- A child who already has as many books as allowed is asked to bring one back first; a copy marked lost, or a barcode the library does not know, goes to the librarian.

The screen is big, has sounds for "done" and "look", and buttons for English, Français, Deutsch and Lëtzebuergesch. **📷 Camera** works on a tablet without a scanner. A few seconds after each scan (half a minute once a name is scanned) it goes back to the start, so the next child does not see the last child's books.

**Starting it in the morning** (🖥️ Self-service):

1. On the library computer, sign in as a librarian and open **School library → 🖥️ Self-service**. **👀 Try it here first** shows the station with your own sign-in, to try it out.
2. Give the computer a name, choose a **PIN** (4 to 8 digits) and how long it runs (*until tonight*, or for 5 days), then **Start the station on this computer**.
3. Your sign-in on that computer ends at once. The computer now has only a **station pass**: it can lend and take back books and show a child their own books when they scan their name – nothing else. It cannot open any other page of Dyson Nestbox, any pupil's work, messages, the catalogue or the settings. A pupil who finds the computer cannot get anywhere.

**Closing it**: press 🔒 and type the PIN (5 wrong tries lock it for 10 minutes), or press **Stop** next to it under *Stations running now* from any librarian's computer – useful if the PIN is forgotten. It stops by itself at midnight (or after the days chosen). For a library computer that should show nothing but the station, open the browser in kiosk mode (for example Chrome with `--kiosk`).

## Reservations

A pupil (or a member of staff) opens a book in *Find a book* and presses **Reserve this book**. They see their place in the queue under *Books I reserved*, and can cancel it.

- If every copy is out, the **next copy brought back** – at the desk or the station – goes on the **reserved pile** for the first person waiting. The screen says so, and the family gets an e-mail: *a book is waiting at the library*.
- If a copy is on the shelf, it appears in **📥 Reservations → Waiting** with **On the shelf – put it aside**: take it off the shelf and press the button. Until then, a child who scans that copy at the station is told to put it on the reserved pile.
- When the child borrows the book (scanning it at the station or the desk), the reservation is done. A book not collected within the days set goes to the next person waiting, or back on the shelf.
- At the desk, a librarian can still lend a reserved book to someone else after a warning; the person who reserved it goes back to waiting.

**📥 Reservations** shows the pile (which copy, for whom, since when) and everyone waiting, with **Cancel**.

## Readers and their history

**🧒 Readers** lists the pupils of a class with how many books they have now, have read and have reserved, and prints the class barcode list. Click a name for **everything that child has borrowed** (with dates), their reviews and their reservations. Families see the same for their own child.

## On loan, late books and reminders

**📅 On loan** lists late books, all books on loan, and books brought back, for the whole school or one class, with **Renew** and **Take back**. **✉️ Remind families** sends the families of pupils with late books a short note in their language with their usual e-mails (at most once a day for each book). **⬇ CSV** downloads the list.

A copy that is lost: press **📕 Lost** next to the loan (or **📕 Lost or damaged** next to the copy on the book's page). This ends the loan; the family sees it as lost. If it turns up, scan it at *Take books back*: it goes back on the shelf.

## Lost and damaged books: what families pay

*New in 1.22.0.* Each book can have a **price** (what it costs to replace) – typed in, imported (a *Price* column, or the price in a MARC record), or filled in by the look-up when a catalogue gives a price in euros. In **⚙️ Settings → Lost and damaged books**:

- **Ask families to pay for a book lost while their child had it** – off until you turn it on. **Before turning it on, check your school's own rules** (and, for a public school, the commune's or ministry's rules) on whether and how much families may be asked to pay: Dyson Nestbox only records and tells; it takes no money.
- **Admin fee on top** – the same for every lost book (for example €2.50); 0 for none.
- **Price for books without one** – used when a book has no price.

When you mark a book lost, the dialog shows the price, the fee and the total; change them or untick *Ask the family to pay* for this one book. For a **damaged** book you choose each time (no fee unless you type one). **💶 Lost books → ＋ Ask a family to pay** adds an amount by hand, for example for a book damaged and brought back.

- The parents who **get the school's bills** (Admin → the pupil → Parents; if nobody is ticked, every parent with parental responsibility) get an e-mail in their language and see it on their child's page, with how the amount is made up. **The child does not see it.**
- **Dyson Nestbox takes no money.** The school asks for payment its usual way; under **💶 Lost books** you mark each amount **Paid** or **Waive** it (and *Undo* a mistake). **⬇ CSV** lists everything for the school's accounts.
- **If the book turns up** and is scanned back in, an unpaid amount is cancelled automatically. If it was already paid, the desk says so, so you can give the money back.


## Reviews

Pupils (and staff) give 1 to 5 stars and write a few words on a book's page. **Nobody else sees a review until a librarian approves it** (⭐ Reviews → *To read*). The word check marks words to look at. A short note goes back to the reader with your decision. Approved reviews show the pupil's first name and year – unless the pupil ticked *Don't show my name*, or the family has not agreed to share the child's work, then *A reader in year 3*. A review that is changed goes back to the librarian. A librarian's own reviews are shown at once.

## What pupils and families see

- **Pupils:** the **🏫 School library** tile → *My books*: the books they have now with the due date (and *Keep it longer* if allowed), *Books I reserved* with their place in the queue (or *Waiting for you at the library*), books to review, the books they have read, their reviews and whether they are up, and their library card. *Find a book* searches the library and reserves books.
- **Families:** on their child's page, **🏫 Library books**: the books at home with their due dates (late ones are marked), reserved books, *Read before*, and their child's reviews. An e-mail tells them when a reserved book is waiting.

## Import from another system (Reading Cloud and others)

**⇄ Import and export → Choose a file.** Dyson Nestbox reads:

- **CSV or Excel files** with any column names. It guesses which column is the title, author, ISBN, book barcode (accession number), classification, location and so on, and shows the guess with the first rows. Change anything that is wrong, then **Import**. Comma, semicolon and tab-separated files work; save as *CSV UTF-8* if accents look wrong.
- **MARC 21** (`.mrc`) and **MARCXML** files, with copies in holdings fields (852 $p, 876 $p, 952 $p or 949 $p). UNIMARC in MARCXchange is read too.

In Reading Cloud or your old system, export the **catalogue with copies (barcodes)** – the report or export that has one row per copy, or a MARC export with holdings. The same page imports:

- **Books on loan now** – borrower (name, or first and last name, or card number), book barcode, issue date and due date. Pupils are matched by name (add the class column if two pupils share a name).
- **Library card numbers** – first name, last name and card number, so existing cards keep working.

Nothing changes until you press Import. A book that is already here (same ISBN, or same title and author) is not added twice: new copies go to it, and only its empty details are filled in. Rows that could not be used are listed with the reason.

## Export

**Books and copies (CSV)** (one row per copy, the format most library systems import), **MARC 21** and **MARCXML** (with 852 holdings), **Loans**, **Reviews**, **Library cards**, or **Everything (ZIP)**. Loans, reviews and cards contain pupils' names: keep these files safe and delete them when you no longer need them. Every export is in the activity log.

## Where books are looked up

*1.22.0.* When you scan an ISBN, the school's server asks all the catalogues ticked in the settings at once:

| Catalogue | Good for | Gives |
|---|---|---|
| **Open Library** (Internet Archive) | books in any language | details, covers, often a description |
| **Bibliothèque nationale de France** | French books | accurate details, the language, sometimes a summary and a price in euros |
| **Deutsche Nationalbibliothek** | German books | accurate details, a price in euros |
| **Library of Congress** (new) | English books, especially American and many British children's books | accurate details, often a short summary |
| **Google Books** | everything | title, author, publisher, year and sometimes a price – since 1.25.0 not its descriptions or covers, because Google's API terms do not allow keeping copies of them. Descriptions or covers taken from Google before 1.25.0 can be replaced by editing the book. |

The first catalogue (in the order above) that knows a field fills it in. **The description** is the longest one in the book's own language, so a full blurb beats a one-line note. **The covers** are fetched and the biggest real picture comes first (placeholders are dropped); the choice shows where each one comes from and its size. You can still take a photo of the cover instead.

National libraries give accurate details but rarely covers or blurbs: those belong to publishers and are sold through trade databases (Nielsen, VLB, Electre). The British Library's open catalogue is being moved and has no stable service at the moment; it can be added when it has one. A **Google Books API key** (free from Google) gives more look-ups a day: the server's admin sets `GOOGLE_BOOKS_KEY` (see configuration); it is never sent to browsers.

## Privacy

- To look up an ISBN, the school's **server** asks the catalogues chosen in the settings – Open Library, the Bibliothèque nationale de France, the Deutsche Nationalbibliothek, the Library of Congress and Google Books – sending **only the ISBN**. No name, no pupil, no address of anyone's device is sent. Covers are copied to the school's server, so pupils' devices only load pictures from the school. Untick a catalogue in the settings to stop using it.
- Loans and reviews are kept while the pupil is at the school and go into the end-of-year **Hatch pack**. When a pupil leaves, their reviews and reservations are deleted (a book on the pile for them goes to the next person) and their name is removed from any book not yet brought back, so the librarian can still find the copy.
- **Amounts to pay** for lost or damaged books (1.22.0) hold the child, the book, the amounts and whether they were paid; they are seen by librarians and the parents who get the school's bills, are in the library export, and are deleted with the child's account – keep the school's own accounts outside Dyson Nestbox.
- **Reservations** hold the book, the child, and the dates; finished ones are kept like loans, as part of the child's library history.
- **The self-service station** keeps only a random pass in a cookie on that computer (the server stores a hash of it, the computer's name, who started it and when it was last used). When a child scans their name it shows their first name, their books and due dates – what a librarian at the desk would tell them – and goes back to the start within half a minute. Put the screen where other children in the queue cannot read it over a shoulder. The PIN is stored only as a hash.
- The record of processing and the privacy notices list the library (see [legal](../legal/README.md)).
