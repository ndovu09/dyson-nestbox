# Curriculum standards, the mark book and report notes

Teachers can link curriculum standards to a task, mark each pupil against them, and see everything in one **mark book**, together with quizzes, spelling, times tables, typing and Luxembourgish practice. The **report notes** page puts it together for one pupil, ready to copy into a report.

## The 4-step scale

| Mark | Meaning |
|---|---|
| ○ **Not yet** (NY) | Not shown yet in this task |
| ◐ **Working towards** (WT) | Partly shown, with help, or not every time |
| ● **Met** (M) | Shown securely in this task |
| ★ **Exceeding** (E) | Shown with confidence and depth beyond what was expected |

Your school can agree its own meanings. Leaving a cell empty means "not marked".

## For teachers

1. **Link standards to a task.** In **New task** or **Edit**, under *Curriculum standards*, press **＋ Add curriculum standards**. Choose a framework, then filter by level or year and by area, or search (for example "loops" or "LB-EO"). Tick the standards and press **Done**. A task can have up to 30.
2. **Mark the task.** In the **Tasks** tab, press **📏 Mark standards** on the task. Each pupil has one box per standard. Choose a level and it is saved straight away. **Empty → Met** gives "Met" to everyone who has no mark yet in that column; then change the exceptions. The ✅ ⏳ ↩️ icons show whether the pupil has added work.
3. **Mark book (📒 tab).**
   - **Curriculum standards** shows every task with standards and each pupil's marks.
   - **Practice and scores** shows each pupil's quiz and spelling averages, times tables rank and speed, the tables they know well, and their typing and *Moien, Hong!* progress.
   - **Download as spreadsheet (CSV)** saves both views as one file that opens in Excel, LibreOffice or Numbers.
4. **Report notes.** Tap a pupil's name in the mark book, or press **📒 Report notes** on their page. You see:
   - every standard marked, grouped by framework, with the latest level and the tasks it came from;
   - times tables, spelling, quizzes, practice apps, and how many tasks have work.

   **Copy as text** copies a plain summary to paste into your report software. **Print** prints the page without menus.

Pupils and families do not see these marks in the app. They are included in the family's **Hatch pack** at the end of the year, as personal data about the pupil. If a task is deleted, its marks stay as evidence in the report notes until the end of the year.

## Built-in frameworks

The built-in statements are **short summaries in English, French, German and Luxembourgish**, written so you can find the right standard quickly. They are not the official wording. Codes such as `COMP-KS2-3` or `LB-EO-C2-1` were made up for Dyson Nestbox where the framework has no codes of its own; CSTA codes are CSTA's own.

| Framework | What is included | Official source | Licence |
|---|---|---|---|
| **Luxembourg plan d'études** (enseignement fondamental) | 8 Luxembourgish descriptors, cycles 2–3: speaking (*s'exprimer oralement*) and listening (*comprendre l'oral*) | [script.lu](https://www.script.lu/) | Summaries only |
| **National Curriculum in England** | Computing key stages 1 and 2 (13), maths multiplication and division facts for Years 2, 3 and 4 (3), languages key stage 2 (12) | [gov.uk](https://www.gov.uk/government/collections/national-curriculum) | Open Government Licence v3.0 |
| **CSTA K–12 Computer Science Standards** (2017) | Levels 1A (ages 5–7, 18 standards) and 1B (ages 8–11, 21 standards) | [csteachers.org](https://csteachers.org/k12standards/) | CC BY-NC-SA 4.0 |

Admins can switch any framework off in **School admin → Curriculum**.

**Notes:**
- **CSTA:** non-commercial use only. Tagging your tasks is not a CSTA-approved alignment.
- **Times tables:** the maths standards (`MA-Y2-MD`, `MA-Y3-MD`, `MA-Y4-MD`) go well with the times tables games. The mark book's "Tables known well" column shows which tables a pupil answers securely, to help you decide.

## Importing other frameworks (ISTE, the full plan d'études, your own goals)

In **School admin → Curriculum → Import a framework**, give the framework a name and a short name (for example `iste`), then paste or choose a CSV file:

```csv
code,text,strand,band
1.1.a,<the standard's text>,Empowered Learner,
1.1.b,<the standard's text>,Empowered Learner,
1.2.d,<the standard's text>,Digital Citizen,
```

- `code` and `text` are required; `strand` (area) and `band` (level, year or cycle) are optional. Commas or semicolons both work, and the first line must be the column names. Up to 1,500 standards per framework.
- Importing again with the same short name **replaces** the list. Marks already given keep working as long as the codes stay the same.
- Removing an imported framework keeps the marks already given; they then show only the code.

**ISTE Standards:** Dyson Nestbox does not include them, because ISTE licenses them separately. ISTE allows free use for non-commercial education under its *permitted educational use* agreement, which covers putting the standards on your school's own platform. Accept that agreement at [iste.org/standards](https://iste.org/standards) or [iste.org/permissions-licensing](https://iste.org/permissions-licensing), then import the standards your school uses (for example the ISTE Standards for Students, codes 1.1.a to 1.7.d).

**Plan d'études:** to use the official French wording or other subjects (French, German, mathematics…), copy the descriptors you need from the published *plan d'études* into a CSV file and import it, for example with codes `MA-C3-…`.
