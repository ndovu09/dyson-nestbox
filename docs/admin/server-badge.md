# A Dyson-Roost badge for your server

*For whoever runs the server: the school's admin, or the host. Since 1.37.0.*

[Dyson-Roost](https://roost.dyson-nestbox.fr) checks a school's Dyson-Nestbox server from outside once a week and gives it a level: working towards, bronze, silver, gold or platinum. One switch in Dyson-Nestbox turns it on.

**Dyson-Roost is made by the same people as Dyson-Nestbox. It is not an independent check.** What it adds is a regular look from outside at the things each school controls itself, with a list of what to improve. For independent tests of your server, see [hardening](../security/hardening.md).

## Two checks, two owners

| | What is checked | How many |
| --- | --- | --- |
| **The project** | The Dyson-Nestbox code, its documentation and licence, and the project's website | One check, shared by every school |
| **Your server** | Its HTTPS and security settings, its DNS, the privacy and legal notices it shows, that nothing is loaded from other sites, and the version installed | One check for each server |

Every school installs the same code, so the code part of your result comes from the project's check. Everything else is yours. A server that is two releases behind, or shows no legal notice, gets a lower level; that changes nothing for other schools.

## Turn it on

1. Sign in as an admin and open **Admin → Updates**. On a server with several schools, only the platform owner sees the switch.
2. In the card **Dyson-Roost badge for this server**, read what is sent, then choose **Turn on**.
3. The first check starts at once. A few minutes later the card shows the level.
4. Copy **Your private link** and keep it like a password. It opens every result and the list of what to improve. Anyone else who opens your server's page on Dyson-Roost sees the level only.

After that there is nothing to do. Dyson-Roost checks again every week, and the version in the consent file is always the version that is running, also after an update.

## What turning it on does

- **Publishes a file** at `/.well-known/dyson-roost.json`. It says that the server agrees to be checked, which project it runs, the version installed, where its privacy and legal notices are, a contact for security questions (the one in `security.txt`), and the SHA-256 of your private key. Without this file Dyson-Roost checks nothing.
- **Tells Dyson-Roost the server's address,** in one request. Dyson-Roost then reads the file itself.
- **Makes a private key** for your private link. Dyson-Nestbox keeps it encrypted. Dyson-Roost never stores it: it only compares it with the SHA-256 in the file.

Nothing from the school's data is sent: no name of a pupil, a parent or a member of staff.

## What people can see

| Who | Sees |
| --- | --- |
| Anyone who opens your server's page on Dyson-Roost, or the badge | The level, the date of the check, and which software it is |
| Whoever has the private link | Every result and the list of what to improve |
| Visitors of your sign-in page | Both Dyson-Roost results on the **Security checks** card (1.37.1): **the code**, which is the project's result and the same for every school, and **this server**, which is yours |
| Dyson-Roost's public list of servers | Your server only if you tick **Show this server in Dyson-Roost's public list** |

**New private link** makes a new key; the old link stops working when Dyson-Roost next reads the file.

**Badge for your website** gives a short piece of HTML for the school's own website or intranet. A visitor's browser then fetches the picture from Dyson-Roost, so put it only where that is acceptable. Dyson-Nestbox itself loads nothing from another site: it asks Dyson-Roost for the level once a day and writes it on the sign-in page itself.

## The two pages Dyson-Roost reads

Dyson-Roost cannot read pages that are drawn by the browser. Since 1.37.0 every server has two plain pages that need no JavaScript, in the six languages:

- **`/privacy`** – a short privacy notice: who the controller is, where the legal basis is written down, how long things are kept, people's rights, and the authority to complain to. It takes the school's name, operator, contact address and privacy-notice link from **School settings**.
- **`/legal`** – the legal notice, the same as **Legal notice** in the app. If none has been filled in, the page says so and Dyson-Roost counts it as missing: **Admin → School settings → Legal notice**.

These pages are useful without Dyson-Roost too: a text browser, a screen reader with scripts off or a search engine can read them.

## Several schools on one server

They share one badge, because they share the server and its security. The platform owner holds the switch and the private link. The two pages show the first school's notices unless an address names a school (`/privacy?school=its-short-name`).

## Turning it off

Choose **Turn off**. The file disappears at once, and the level leaves your sign-in page. At its next check Dyson-Roost finds no file and removes the server with its results and history.

## If something does not work

| The card says | What to do |
| --- | --- |
| This needs a public address with HTTPS | Dyson-Roost can only reach a server on the internet, under a name, on the usual HTTPS port. `BASE_URL` in the settings must be that address. A server on the school's own network cannot have a badge. |
| Dyson-Roost could not read the consent file | Open `https://your-server/.well-known/dyson-roost.json` from a phone on mobile data. If it does not open, something in front of Dyson-Nestbox (a proxy or firewall) blocks addresses that start with `/.well-known/`. |
| Dyson-Roost could not reach this server from outside | The server is behind a firewall or its DNS name does not point to it from outside. |
| Dyson-Roost checks a server at most once an hour | Wait, then choose **Check again**. |
| Dyson-Roost did not answer | Dyson-Roost is not reachable from your server just now. The file stays published; choose **Check again** later. |

For developers: `server/roostsite.js`, `server/publicpages.js`, `server/routes/roost.js`, and `tests/roostsite.test.js`.
