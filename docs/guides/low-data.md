# Low data and offline

*New in 1.42.0.* For schools and families where the connection is slow, dear or often missing. Dyson-Nestbox can use less data, and some things can be read, or done, without a connection. Everything on this page is under **Settings → 📶 Data and offline**.

## Low-data mode

In low-data mode:

- **Pictures load when you tap them.** In their place there is a button, **🖼 Show the picture**, with the size of the picture.
- **Videos load when you press play.** Nothing of a video is fetched before.
- **Photos you send are smaller:** 1024 pixels on the longest side instead of 1600. A photo of a page of work stays easy to read, and takes about half the data.
- **Pages refresh less often by themselves.** The meeting times on the calendar page look for changes every 2½ minutes instead of every 30 seconds.

Each person chooses for their own device: **As the school set it**, **On** or **Off**. A phone or tablet whose browser has its own data saver switched on gets low-data mode as well, unless you choose **Off**.

**For the school:** an admin sets the default for every device under **Admin → Settings → School → Low-data mode on every device**. People can still choose otherwise for their own device.

Live lessons and video meetings are not changed by low-data mode: they need a steady connection.

## How much data was used

**Settings → 📶 Data and offline** shows about how much data Dyson-Nestbox used on this device today, in the last 7 days and in the last 30 days. The browser counts it; the numbers stay on the device and are not sent to the school. Your phone company may count a little more.

## Reading without a connection: parents and staff

Switch on **Keep the pages I open on this device**. From then on, the pages you open are kept on the device, and you can read them again when there is no connection. A bar at the top says when the copy was kept.

- **What is kept:** news, the calendar and meeting times, your class or your child’s nest, and what there is to practise.
- **What is never kept:** messages, forms, learning plans, health information, the mark book, reports, risk assessments, and everything on the admin pages.
- **For how long:** parents can read a page for 7 days after they last opened it, staff for 12 hours. Admins cannot switch this on.
- **Pictures, videos and recordings are not kept.** Offline you see the words.
- **Signing out removes everything.** So does signing in as somebody else, and switching the choice off.
- Only switch it on on a device that is yours. On a class tablet where children sign in with the class code, it cannot be switched on.

Offline you can read. To write a message or answer a form you need a connection.

## Books on the device

Under a book on the bookshelf there is **📥 Keep this book on this device**. The words and the pictures of the book are then kept for 30 days, and the book opens without a connection: from **My books**, or from **📥 Books on this device** on the sign-in page.

- Only books from public collections can be kept (the starter list and books brought in from Project Gutenberg). A book the school wrote itself cannot: it may show the children of a class, and a kept book can be read without signing in.
- A device keeps up to 12 books. **🗑 Remove** takes a book off the device.
- When a book is read from the device, the page reached is not saved, and tapping a word only reads it aloud.

## Work and results without a connection

- **Work** (a photo, a drawing, a recording, a text) made without a connection waits on the device and is sent when the connection is back. This has been so since 1.4.0.
- **New in 1.42.0:** the results of **times tables**, **spelling** and **phonics** practice wait in the same way. If the connection drops in the middle of a game, the result is saved on the device and sent later. For a spelling test, the school marks the answers when they arrive.
- The bar **📤 Work waiting to be sent** counts both. Each person’s work is sent only when that person is signed in on that device again. After 14 days, work that was never sent is dropped.

## For the school: switching it off

**Admin → Features → 📴 Reading without a connection** switches off keeping pages and books for the whole school. Nothing already on the server changes. Low-data mode and sending work later stay.

**🗑 Remove everything kept on this device** under Settings removes the pages and the books from a device. Work waiting to be sent stays.

## What to know

- Kept pages and books are stored by the browser on the device, not encrypted beyond what the device does itself. A lost phone that is unlocked shows them, as it would show the pages when signed in.
- The app itself (its pages, pictures and translations) has always been kept on the device so that it opens without a connection. This release fixes three files that were missing from that list.
