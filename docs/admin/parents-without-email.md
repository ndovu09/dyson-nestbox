# Parents without an email address

*For school admins · since version 1.39.0*

Not every parent has an email address. Since 1.39.0 a parent can have a Dyson-Nestbox account without one. No phone number is stored and nothing is sent: the school office prints a letter.

## How it works

1. **Admin → Parents → Add parent.** Fill in the name, the language and the children. Leave **Email** empty.
2. Dyson-Nestbox makes a **sign-in name** from the parent's name and three random characters, for example `awa.jallow.k7m`. The name has only plain letters, digits and dots, so that it can be typed on any phone; the random end leaves out characters that look alike (0 and o, 1, l and i). Since 1.47.0 the random end means nobody can guess a parent's sign-in name from their name and lock the account with wrong passwords. Names given before 1.47.0 (such as `awa.jallow`) stay as they are.
3. The **sign-in letter** opens. Choose its language and print it. It shows the sign-in name, a QR code, and the same code as 16 characters in four groups, for example `D6WV-PEZH-ENHE-H428`.
4. Give the letter to the parent **in a closed envelope**, or hand it over yourself.
5. The parent scans the QR code, or opens the school's address, chooses **I have a sign-in letter** and types the code. They choose a password of at least 10 characters and are signed in.
6. From then on they sign in with the sign-in name and the password, in the field **Email or sign-in name**.

## Forgotten password

A link cannot be emailed. Open the parent under **Admin → Parents** and press **✉️ Sign-in letter**. You print a new letter with a new code.

- The old password keeps working until the parent chooses a new one.
- A code from an earlier letter stops working as soon as you make a new letter.
- When the parent has chosen the new password, they are signed out on every other device.

## How long a code works

| Letter | Code works |
|---|---|
| First letter (the account is not set up yet) | once, for 14 days |
| New password for an existing account | once, for 7 days |

An emailed invitation works for 7 days and an emailed password link for 60 minutes. A letter needs longer, because it travels in a school bag.

## Keeping the letter safe

The code is a key: whoever has it can choose the password of that account. Treat the letter like the pupils' picture-password cards.

- Hand it to the parent, or send it in a closed envelope. Do not leave it on a desk or in a shared tray.
- The code is shown **once**, on the letter page. It is not kept in the browser, and the server keeps only a fingerprint (hash) of it. If you leave the page before printing, make a new letter.
- If a letter is lost, make a new one at once. The lost code then no longer works.
- The code leaves out characters that are easy to mix up (0 and O, 1, I and L). Capital or small letters and the dashes do not matter when typing.
- Typing wrong codes is limited, and wrong passwords are limited as for every account: five from one network address make that address wait 15 minutes, and 20 in a row from anywhere lock the account for 15 minutes (1.47.0). **Unlock** on the person's line under Admin → People ends the waiting.

## What a parent without email does not get

- **No emails**: no message alerts, no weekly summary, no hatch pack by email. They see everything when they sign in. On an Android phone the app can still tell them when there is something new.
- **No "Email me a sign-in link"** and no **Forgot your password?** by email.

Tell these families to open Dyson-Nestbox regularly, or use paper for anything urgent.

## Adding or removing an address later

- **Adding:** open the parent, type the address and save. From then on they get emails and can use the email links. The sign-in name keeps working.
- **Removing:** open the parent, empty the Email field and save. The parent gets a sign-in name and signs in with it and the same password. Tell them the name: it is on their card. The activity log records `email_removed`.

## What is not covered

- **Staff** always need an email address.
- **Import and iSAMS** still match parents by email address. Add parents without email by hand.
- The sign-in name is made from the parent's name. If the name changes, the sign-in name stays.

## What is stored

The sign-in name, in the parent's account. It is listed on the page **What Dyson-Nestbox stores** and is deleted with the account. No phone number, no address and no date of birth, as before.
