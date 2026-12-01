# Importing people from CSV or OneRoster

All imports show a **preview** first. Nothing changes until you choose **Apply these changes**. Importing the same file twice changes nothing.

## CSV

**Admin → Import and iSAMS → Import from CSV.** Paste or choose two files exported from your school system or a spreadsheet (save as CSV; separators `;` and `,` both work, and UTF-8 with or without BOM).

### pupils.csv

| Column | Required | Example |
|---|---|---|
| `first_name` | yes | Mia |
| `last_name` | | Muller |
| `class` | | Quail Class 2 |
| `year_group` | | 2 |
| `pupil_id` | recommended | P100 — any stable ID from your system, used to match the pupil next time. It is stored only as a keyed hash. |
| `parent1_name`, `parent1_email` | | Nina Weber; nina@example.lu |
| `parent2_name`, `parent2_email` | | |
| `parent_lang` | | `en`, `fr`, `de` or `lb` |

```csv
first_name;last_name;class;year_group;pupil_id;parent1_name;parent1_email;parent_lang
Mia;Muller;Quail Class 2;2;P100;Pat Muller;pat@example.lu;lb
Leo;Klein;Quail Class 2;2;P101;Olga Klein;olga@example.lu;fr
```

A parent listed for two children (same email) gets one account linked to both.

### staff.csv

| Column | Required | Example |
|---|---|---|
| `first_name` | yes | Tom |
| `last_name` | | Teacher |
| `email` | yes | tom@myschool.lu |
| `role` | | `teacher` (default), `specialist`, `support` or `admin` |
| `classes` | | `Quail Class 2|Robin Class 3` (separate several classes with `|`, or with `;` if the file uses commas) |

Classes that do not exist yet are created.

**A CSV import never marks anyone as leaving** — a file may be partial. To remove someone, use *Leaving: send Hatch pack* or *Delete* on their page.

## OneRoster 1.1

Many school information systems and identity providers offer a OneRoster 1.1 REST API (OAuth 2 client credentials).

**Admin → Import and iSAMS → Connect iSAMS or OneRoster**, source *OneRoster 1.1*:

- **OneRoster base URL:** e.g. `https://sis.example.lu/ims/oneroster/v1p1`
- **Token URL:** the OAuth 2 token endpoint
- **Client ID** and **Client secret** (stored encrypted)

Dyson Nestbox reads `classes`, `enrollments` and `users` (students, teachers and guardians/parents linked through `agents`), and keeps the same small set of fields as for CSV. Preview, apply and the nightly safety stop work as for [iSAMS](isams.md).

## What happens to existing people

- Matching uses the source’s stable ID (hashed), or the email for staff and parents.
- People added by hand are never removed by a sync.
- When a synced pupil disappears from iSAMS/OneRoster, they start the leaving process (Hatch pack, then deletion).
