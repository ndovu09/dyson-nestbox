# Dyson-Nestbox and the Standard for Public Code

*Our own assessment against version 0.8.0 of the Standard · 17 December 2026 · Dyson-Nestbox 1.35.3*

The [Standard for Public Code](https://standard.publiccode.net/) is a list of 16 criteria for software that public organisations build and share, written by the Foundation for Public Code. It asks whether other people can understand a codebase, trust it, reuse it and help with it.

## Our commitment

**Dyson-Nestbox aims to meet every requirement of the Standard for Public Code.** This page says honestly where it stands today, criterion by criterion, with a link to the evidence. Where a requirement is not met, the page says so and says what is planned.

The badge in the README is the Standard's **commitment** badge. It shows that the project has made this promise in public. It is **not** a certificate: nobody outside the project has checked this page. The Foundation for Public Code can be asked for a formal assessment (info@publiccode.net).

This page was written by the maintainer with the help of an AI assistant and is read again at every minor release. If you think an answer is wrong, please [open an issue](https://codeberg.org/ndovu09/dyson-nestbox/issues): a correction is welcome.

## At a glance

| | Criterion | Today |
| --- | --- | --- |
| 1 | [Code in the open](#1-code-in-the-open) | ✅ Met |
| 2 | [Bundle policy and source code](#2-bundle-policy-and-source-code) | ✅ Met (the "should" items partly) |
| 3 | [Make the codebase reusable and portable](#3-make-the-codebase-reusable-and-portable) | 🟡 Required items met; not yet used by several parties |
| 4 | [Welcome contributors](#4-welcome-contributors) | ✅ Met (two "should" items open) |
| 5 | [Make contributing easy](#5-make-contributing-easy) | 🟡 Partly: no mailing list or chat yet |
| 6 | [Maintain version control](#6-maintain-version-control) | 🟡 Partly: one commit per release |
| 7 | [Require review of contributions](#7-require-review-of-contributions) | ❌ Not yet: there is no second reviewer |
| 8 | [Document codebase objectives](#8-document-codebase-objectives) | ✅ Met |
| 9 | [Document the code](#9-document-the-code) | ✅ Met (two "should" items partly) |
| 10 | [Use plain English](#10-use-plain-english) | ✅ Met (two "should" items partly) |
| 11 | [Use open standards](#11-use-open-standards) | ✅ Met |
| 12 | [Use continuous integration](#12-use-continuous-integration) | 🟡 Partly: screens are not tested automatically; one reviewer |
| 13 | [Publish with an open license](#13-publish-with-an-open-license) | 🟡 Partly: one optional part is non-commercial only |
| 14 | [Make the codebase findable](#14-make-the-codebase-findable) | 🟡 Partly (this criterion has no "must" items) |
| 15 | [Use a coherent style](#15-use-a-coherent-style) | ✅ Met |
| 16 | [Document codebase maturity](#16-document-codebase-maturity) | ✅ Met |

**The three biggest gaps:** a second person who reviews every change (criterion 7, and the "bus factor" of the OpenSSF gold badge); real use by more than one school (criterion 3); and the licence of the CSTA summaries (criterion 13).

How to read the tables: **MUST** is required by the Standard, **SHOULD** is recommended, **OPTIONAL** is a free choice. ✅ met · 🟡 partly · ❌ not yet · ➖ does not apply.

## 1. Code in the open

[The criterion](https://standard.publiccode.net/criteria/code-in-the-open.html)

| | Requirement | Notes and links |
| --- | --- | --- |
| ✅ | MUST: all source code of the software in use is public | Everything a server runs is in the [repository on Codeberg](https://codeberg.org/ndovu09/dyson-nestbox), with a [mirror on GitHub](https://github.com/ndovu09/dyson-nestbox). There is no private part and no paid edition ([GOVERNANCE.md](../GOVERNANCE.md), principles 1 and 2). |
| ✅ | MUST: all source code of the policy in use is public | The rules the software applies (what is never stored, how long each thing is kept, what parents may choose) are in the code and in [docs/legal](legal/README.md). |
| ✅ | MUST NOT: no sensitive information about users or others | No real pupil, family or school appears anywhere: the demo and the tests use invented people ([CONTRIBUTING.md](../CONTRIBUTING.md), *Three rules that keep children safe*). Secrets come from the server's settings file, never from the repository. |
| ✅ | SHOULD: code not in use is public too | Every earlier release is a signed tag; proposals are public pull requests. |
| ✅ | OPTIONAL: say which code is behind what the public sees | Every server has a page *What Dyson-Nestbox stores*, made from the code, and shows this documentation under `/docs/` ([transparency](transparency.md)). |

## 2. Bundle policy and source code

[The criterion](https://standard.publiccode.net/criteria/bundle-policy-and-source-code.html)

| | Requirement | Notes and links |
| --- | --- | --- |
| ✅ | MUST: the policy the code is based on is in the codebase | [GDPR compliance, article by article](legal/compliance.md) (EN, FR, DE, LB), the [retention schedule](legal/retention.md), the [DPIA](legal/dpia.md), the [content and safeguarding policy](legal/content-policy.md), and the summaries of the curriculum frameworks in `server/standards/`. |
| ➖ | MUST: if a policy is based on source code, that code is included | No policy is derived from the code. |
| 🟡 | SHOULD: policy in a machine-readable form | `/.well-known/dyson-nestbox.json` on every server lists each kind of data, why it is kept and when it is deleted, and the curriculum frameworks are data. The legal texts themselves are prose. |
| 🟡 | SHOULD: tests check that code and policy agree | The tests check that deletion happens on time, that parents' choices are enforced and that one school or family never sees another's data (`tests/api.test.js`, `tests/school-walls.test.js`). Nothing compares the wording of the legal documents with the code. |

## 3. Make the codebase reusable and portable

[The criterion](https://standard.publiccode.net/criteria/make-the-codebase-reusable-and-portable.html)

| | Requirement | Notes and links |
| --- | --- | --- |
| ✅ | MUST: built to be reused in other contexts | Any school can run it: on a small server, a Raspberry Pi, a NAS or in Docker ([install guides](install/complete-guide.md)), for one school or many (`MULTI_SCHOOL`). |
| ✅ | MUST: independent of secret or proprietary software | No outside libraries at all; it needs Node.js, and ffmpeg for photos and video. Every outside service (e-mail, push, Google or Microsoft sign-in, YouTube, iSAMS) is optional and can be switched off. |
| ❌ | SHOULD: in use by several parties | Not yet. It runs on the demo server; a pilot term with a school is on the [roadmap](../ROADMAP.md). |
| ❌ | SHOULD: the roadmap is shaped by several parties | Not yet. The roadmap is public and issues are open to anyone, but so far one person has written it. |
| ❌ | SHOULD: developed by several parties together | Not yet: one maintainer has access, two more are joining ([MAINTAINERS.md](../MAINTAINERS.md)). |
| ✅ | SHOULD: configuration adapts it to each context | The settings file ([configuration](install/configuration.md)), and **School settings** and **Features** in the app. |
| ✅ | SHOULD: can be translated | Six languages; adding one is described in [translating](developers/translating.md). |
| 🟡 | SHOULD NOT: situation-specific information | The legal documents use Luxembourg as the worked example and say so; the name contains the founder's surname ([NOTICE](../NOTICE)). |
| 🟡 | SHOULD: modules documented for reuse elsewhere | [Architecture](developers/architecture.md) lists every module, and [practice apps](developers/practice-apps.md) explains how to add one. The small stand-alone modules (Markdown, ZIP, PDF, XLSX) have no reuse guide of their own. |
| ✅ | SHOULD NOT: need a service from a single vendor | None is needed. The Android app can also be installed without Google Play. |

## 4. Welcome contributors

[The criterion](https://standard.publiccode.net/criteria/welcome-contributors.html)

| | Requirement | Notes and links |
| --- | --- | --- |
| ✅ | MUST: anyone can suggest changes | Issues and pull requests on Codeberg are open to anyone with a free account. |
| ✅ | MUST: contribution guidelines | [CONTRIBUTING.md](../CONTRIBUTING.md), including ways to help without code. |
| ✅ | MUST: governance is documented | [GOVERNANCE.md](../GOVERNANCE.md). |
| ❌ | SHOULD: say who pays for reviewing contributions | Not written down yet. |
| ➖ | SHOULD: show the commitment of the organisations involved | No organisation is involved yet; the maintainers are named in [MAINTAINERS.md](../MAINTAINERS.md). |
| ✅ | SHOULD: a public roadmap | [ROADMAP.md](../ROADMAP.md). |
| ✅ | SHOULD: publish activity statistics | Public on both forges: [Codeberg activity](https://codeberg.org/ndovu09/dyson-nestbox/activity) and [GitHub pulse](https://github.com/ndovu09/dyson-nestbox/pulse). |
| ✅ | OPTIONAL: a code of conduct | [CODE_OF_CONDUCT.md](../CODE_OF_CONDUCT.md). |

## 5. Make contributing easy

[The criterion](https://standard.publiccode.net/criteria/make-contributing-easy.html)

| | Requirement | Notes and links |
| --- | --- | --- |
| ✅ | MUST: a public issue tracker open to anyone | [Issues on Codeberg](https://codeberg.org/ndovu09/dyson-nestbox/issues), with the label *good first issue*. |
| ✅ | MUST: the documentation links to the tracker and to submitted changes | The README (section *Contributing*, since 1.35.3) and CONTRIBUTING.md. |
| 🟡 | MUST: communication channels for users and developers | The issue tracker and the maintainers' e-mail address. There is no mailing list or chat room yet. |
| ✅ | MUST: a closed channel for security reports | Private e-mail, in [SECURITY.md](../SECURITY.md) and in `/.well-known/security.txt` on every server. |
| ✅ | MUST: instructions for reporting security issues | [SECURITY.md](../SECURITY.md). |

## 6. Maintain version control

[The criterion](https://standard.publiccode.net/criteria/maintain-version-control.html)

| | Requirement | Notes and links |
| --- | --- | --- |
| ✅ | MUST: every file is under version control | Yes. One generated data file, the starter list of library books, is published with its release and checked by its SHA-256 ([releasing](developers/releasing.md), step 3a). |
| 🟡 | MUST: decisions are documented in commit messages | A release usually arrives as one commit. The reasons are written in the [changelog](../CHANGELOG.md) and the [security reviews](security/reviews.md) rather than in the commit message. |
| 🟡 | MUST: commit messages link to discussions and issues | Pull requests do; single commits mostly do not. |
| ✅ | SHOULD: a distributed version control system | Git, on Codeberg with a mirror on GitHub. |
| 🟡 | SHOULD: guidelines ask to group related changes | CONTRIBUTING.md asks for one topic per pull request. Releases by the maintainer bundle several topics. |
| ✅ | SHOULD: releases are marked | Signed tags `vX.Y.Z`; servers refuse an unsigned or changed tag. |
| ✅ | SHOULD: file formats whose changes are easy to read | Code, translations and documents are plain text. The printable guides (PDF) are built from Markdown by a script. |
| ✅ | OPTIONAL: signed commits with an e-mail address | Every commit is signed off under the Developer Certificate of Origin, and release tags are signed. |

## 7. Require review of contributions

[The criterion](https://standard.publiccode.net/criteria/require-review-of-contributions.html)

| | Requirement | Notes and links |
| --- | --- | --- |
| ❌ | MUST: every accepted contribution is reviewed by another contributor | **Not yet.** There is one maintainer, who merges his own pull requests once the tests pass. [GOVERNANCE.md](../GOVERNANCE.md) says so openly. On the day a second maintainer has access, Codeberg's rule for `main` is set to one required approval. |
| 🟡 | MUST: reviews cover source, policy, tests and documentation | [Reviewing a pull request](developers/code-review.md) lists all four. It takes full effect with the second reviewer. |
| 🟡 | MUST: feedback on every contribution that is not accepted | Intended, and asked of maintainers in the review guide; no outside contribution has been declined so far. |
| 🟡 | SHOULD: the review confirms the change fits the codebase's rules | The checklist in the review guide. |
| 🟡 | SHOULD: reviews include running the software and the tests | Codeberg runs the tests on every pull request; the guide has a section *Trying it*. |
| ❌ | SHOULD: review by someone from a different context | Not yet. |
| ❌ | SHOULD NOT: unreviewed changes in release versions | Not yet. Nobody can push to `main` directly, but the one maintainer can merge his own pull request. |
| 🟡 | SHOULD: reviews within two working days | [Working together](developers/working-together.md) asks for small pull requests merged within a day or two. |
| ❌ | OPTIONAL: several reviewers | Not yet. |

## 8. Document codebase objectives

[The criterion](https://standard.publiccode.net/criteria/document-codebase-objectives.html)

| | Requirement | Notes and links |
| --- | --- | --- |
| ✅ | MUST: objectives that developers and designers can understand | The [README](../README.md) (what it is and is not), the five principles in [GOVERNANCE.md](../GOVERNANCE.md), and the [roadmap](../ROADMAP.md) with a *Will not do* list. |
| ✅ | SHOULD: connect policy objectives and codebase objectives | [GDPR compliance](legal/compliance.md) sets each legal duty next to what the software does for it. |
| ✅ | OPTIONAL: objectives for the general public | The letter to parents, the page *What Dyson-Nestbox stores* and [how to check what Dyson-Nestbox does](transparency.md). |

## 9. Document the code

[The criterion](https://standard.publiccode.net/criteria/document-the-code.html)

| | Requirement | Notes and links |
| --- | --- | --- |
| ✅ | MUST: all functionality described in clear language | Guides for admins, teachers, parents and pupils in four to six languages ([index](index.md)), and the [API reference](developers/api.md). |
| ✅ | MUST: how to install and run | [The complete install guide](install/complete-guide.md) and one page per kind of server. |
| ✅ | MUST: examples of the key functionality | The demo school with invented pupils, on [dyson-nestbox.fr](https://dyson-nestbox.fr) and on any installation. |
| ✅ | SHOULD: an overview for a wide audience | The README and [transparency](transparency.md). |
| ✅ | SHOULD: how to run a stand-alone version with test data | `npm start` needs nothing else; the demo fills itself with a sample school. |
| 🟡 | SHOULD: examples for all functionality | The guides and the demo cover the main paths, not every setting. |
| ✅ | SHOULD: the main components and how they relate | [Architecture](developers/architecture.md), with a diagram and a table of modules. |
| 🟡 | SHOULD: automated tests of the documentation's quality | Every change is checked for missing translations, guides that fell behind their English version, anchors the app links to, and writing style. Broken links between documents are checked by hand at each full check. |
| ✅ | OPTIONAL: examples that make people want to try it | The public demo, with one tap per role. |

## 10. Use plain English

[The criterion](https://standard.publiccode.net/criteria/use-plain-english.html)

| | Requirement | Notes and links |
| --- | --- | --- |
| ✅ | MUST: the authoritative languages are documented | [Translating](developers/translating.md), *Which language counts* (since 1.35.3). |
| ✅ | MUST: English is one of them | English is the authoritative language. |
| ✅ | MUST: documentation is up to date in all authoritative languages | English is always written first. French, German and Luxembourgish are kept in step for everything a school reads, and a change is stopped when one falls behind. |
| ✅ | MUST: source code is in English | Yes: names, comments and commit messages. |
| ✅ | MUST: bundled policy is available in all authoritative languages | In English, and the main legal documents also in French, German and Luxembourgish. |
| 🟡 | SHOULD: no unexplained acronyms or special terms | The [writing style](developers/writing-style.md) asks for this and a script checks part of it. The legal and security documents still use terms such as DPIA and CSP, explained where they first appear in most places, not all. |
| 🟡 | SHOULD: aim for a lower-secondary reading level | Short sentences and plain words are the rule, with shorter ones for pupils. The reading level has not been measured. |
| ✅ | OPTIONAL: extra translations | Portuguese and Italian for families. |

## 11. Use open standards

[The criterion](https://standard.publiccode.net/criteria/use-open-standards.html)

| | Requirement | Notes and links |
| --- | --- | --- |
| ✅ | MUST: open standards for exchanging data | See the list below. |
| ✅ | MUST: non-open standards are recorded as such | See *Not open* below. |
| ✅ | MUST: every standard used is listed with a link | The list below (since 1.35.3). |
| ✅ | MUST NOT: non-open standards hinder collaboration and reuse | Each one is an optional connector; the same data can always go in and out as CSV. |
| ➖ | SHOULD: help develop a standard where none exists | Not needed so far. |
| ✅ | SHOULD: prefer standards that a machine can test | The tests read and write these formats with sample data. |
| ➖ | SHOULD: prefer machine-testable non-open standards | – |

**Open standards used**

| For | Standard |
| --- | --- |
| Lists of pupils, staff, books and marks, in and out | CSV ([RFC 4180](https://www.rfc-editor.org/rfc/rfc4180)), JSON ([RFC 8259](https://www.rfc-editor.org/rfc/rfc8259)), spreadsheets in Office Open XML ([ECMA-376](https://ecma-international.org/publications-and-standards/standards/ecma-376/)) |
| Class lists from a school's information system | [OneRoster 1.1](https://www.imsglobal.org/oneroster-v11-final-specification) (1EdTech) |
| Library records | [MARC 21](https://www.loc.gov/marc/) and ISBN |
| Calendar entries for families | iCalendar ([RFC 5545](https://www.rfc-editor.org/rfc/rfc5545)) |
| Staff sign-in with the school's own accounts | [OpenID Connect](https://openid.net/specs/openid-connect-core-1_0.html) with PKCE ([RFC 7636](https://www.rfc-editor.org/rfc/rfc7636)) |
| Two-step sign-in | TOTP ([RFC 6238](https://www.rfc-editor.org/rfc/rfc6238)) |
| Notifications | Web Push ([RFC 8030](https://www.rfc-editor.org/rfc/rfc8030), [RFC 8291](https://www.rfc-editor.org/rfc/rfc8291), [RFC 8292](https://www.rfc-editor.org/rfc/rfc8292)) |
| Video calls and live lessons | [WebRTC](https://www.w3.org/TR/webrtc/) with STUN and TURN ([RFC 8489](https://www.rfc-editor.org/rfc/rfc8489), [RFC 8656](https://www.rfc-editor.org/rfc/rfc8656)) |
| The pack a family takes away, and printable guides | ZIP with plain HTML inside; PDF ([ISO 32000-2](https://www.iso.org/standard/75839.html)) |
| Reporting security problems | `security.txt` ([RFC 9116](https://www.rfc-editor.org/rfc/rfc9116)) |
| Describing the project for catalogues and reviewers | [publiccode.yml](https://yml.publiccode.tools/), [REUSE](https://reuse.software/spec/) with SPDX licence names, [OpenSSF Security Insights](https://github.com/ossf/security-insights-spec), [Semantic Versioning](https://semver.org/) |
| Accessibility target | [WCAG 2.2](https://www.w3.org/TR/WCAG22/), level AA (EN 301 549) |

**Not open** (each one optional, off until a school turns it on)

- **iSAMS** – the connection to this school information system uses the vendor's own interface ([iSAMS](admin/isams.md)). CSV import does the same job without it.
- **Sign-in with Google or Microsoft** – the protocol is the open OpenID Connect, the account services are the vendors' own.
- **YouTube and Vimeo** – class videos can be played from these services through their own players.
- **Google Play and the App Store** – two of the ways to install the phone apps.

## 12. Use continuous integration

[The criterion](https://standard.publiccode.net/criteria/use-continuous-integration.html)

| | Requirement | Notes and links |
| --- | --- | --- |
| 🟡 | MUST: all functionality has automated tests | The server has 311 tests that cover 97 % of its lines, and one test calls every route with bad input. The screens in the browser have no automated tests: they are walked through by a script and by hand at each full check ([security reviews](security/reviews.md)). |
| ✅ | MUST: contributions pass all tests before they are admitted | Codeberg runs the tests on every pull request, and a pull request is merged only when they pass. |
| ✅ | MUST: guidelines on how to structure contributions | [CONTRIBUTING.md](../CONTRIBUTING.md), *Pull requests*. |
| ❌ | MUST: active contributors who can review | One maintainer today: see criterion 7. |
| ✅ | SHOULD: test results are public | On [Codeberg](https://codeberg.org/ndovu09/dyson-nestbox/actions) and [GitHub](https://github.com/ndovu09/dyson-nestbox/actions). |
| ✅ | SHOULD: one issue per contribution | "One topic per pull request" in CONTRIBUTING.md. |
| 🟡 | SHOULD: coverage of tests and documentation is monitored | A change that takes the server below 90 % of lines or 80 % of branches fails. Documentation coverage is checked for translations only. |
| 🟡 | OPTIONAL: test policy and documentation against the code | In part: see criterion 2. |
| 🟡 | OPTIONAL: test documentation for style and broken links | Style and the anchors the app links to: yes. All links: by hand. |
| ❌ | OPTIONAL: test the software with the examples in the documentation | Not done. |

## 13. Publish with an open license

[The criterion](https://standard.publiccode.net/criteria/publish-with-an-open-license.html)

| | Requirement | Notes and links |
| --- | --- | --- |
| 🟡 | MUST: code and documentation can be freely reused, changed and shared | Everything is under the EUPL-1.2, with **one exception**: the short summaries of the CSTA computer science standards in `server/standards/builtin.js` are under CC BY-NC-SA 4.0, as their source requires. That licence does not allow commercial use. The framework is optional, and [NOTICE](../NOTICE) says how to remove it. The bundled fonts are under the SIL Open Font License. |
| ✅ | MUST: an OSI-approved or FSF free licence for the code | [EUPL-1.2](../LICENSE). |
| ✅ | MUST: a licence file | `LICENSE`, and every licence text used in `LICENSES/`. |
| ✅ | MUST NOT: require contributors to hand over their copyright | Contributors keep it and sign off the Developer Certificate of Origin ([CONTRIBUTING.md](../CONTRIBUTING.md)). |
| ✅ | SHOULD: machine-readable copyright and licence for every file | [REUSE compliant](https://api.reuse.software/info/github.com/ndovu09/dyson-nestbox): every file, checked on every change. |
| ✅ | OPTIONAL: different licences for different kinds of files | Used only for third-party material (fonts, one build tool, one badge). |

## 14. Make the codebase findable

[The criterion](https://standard.publiccode.net/criteria/make-the-codebase-findable.html)

| | Requirement | Notes and links |
| --- | --- | --- |
| 🟡 | SHOULD: a descriptive name without branding | "Nestbox" describes it; "Dyson" is the founder's surname, and [NOTICE](../NOTICE) explains that there is no link to the company of that name. |
| ✅ | SHOULD: a short description | The first lines of the README and of `publiccode.yml`. |
| 🟡 | SHOULD: submitted to software catalogues | Listed at [OpenSSF Best Practices](https://www.bestpractices.dev/projects/18089). An application to the Digital Public Goods registry was sent on 17 December 2026. The EU Open Source Solutions Catalogue is a next step. |
| 🟡 | SHOULD: a website that explains the problem in the words of its different users | [dyson-nestbox.fr](https://dyson-nestbox.fr) is the demo and shows all the documentation; the README is ordered by reader. There is no separate site for decision-makers. |
| 🟡 | SHOULD: found by a search for its name | Not checked yet. |
| 🟡 | SHOULD: found by a search that describes the problem | Not checked yet. |
| ❌ | SHOULD: a unique and lasting identifier | Not yet. Planned: archive the repository at Software Heritage, which gives one. |
| ✅ | SHOULD: machine-readable metadata | [`publiccode.yml`](../publiccode.yml). |
| ✅ | OPTIONAL: its own domain name | dyson-nestbox.fr. |
| ❌ | OPTIONAL: regular talks at conferences | Not yet. |

## 15. Use a coherent style

[The criterion](https://standard.publiccode.net/criteria/use-a-coherent-style.html)

| | Requirement | Notes and links |
| --- | --- | --- |
| ✅ | MUST: a style guide for code or writing | *Code style* in [CONTRIBUTING.md](../CONTRIBUTING.md), and the [writing style](developers/writing-style.md) for every text people read. |
| ✅ | SHOULD: contributions pass automated style tests | `npm run lint` is part of the tests on every pull request. |
| ✅ | SHOULD: the guide says what to expect of comments and documentation | Comments explain *why*; every file starts with its copyright and licence lines. |
| ✅ | OPTIONAL: plain English in the style guide | The writing style is about exactly this. |

## 16. Document codebase maturity

[The criterion](https://standard.publiccode.net/criteria/document-codebase-maturity.html)

| | Requirement | Notes and links |
| --- | --- | --- |
| ✅ | MUST: the codebase is versioned | Every release has a number and a signed tag. |
| ✅ | MUST: say clearly which versions are ready to use | The README, *Status and known limitations*: tagged releases are for use, the project is in beta, and no release has yet been through a term with real pupils. Also [releasing](developers/releasing.md), *Which versions are ready to use*. |
| ✅ | MUST: ready versions depend only on ready versions of other codebases | No outside libraries; a released Node.js and the operating system's stable packages. |
| ✅ | SHOULD: a log of changes | [CHANGELOG.md](../CHANGELOG.md). |
| ✅ | SHOULD: the way version numbers are chosen is documented | [GOVERNANCE.md](../GOVERNANCE.md), *Releases*, and [releasing](developers/releasing.md), step 3. |
| ✅ | OPTIONAL: semantic versioning | Used. |

## What happens next

1. **A second reviewer.** When Alek or Kevin has access, one approval becomes required on Codeberg, and criterion 7 and the last open item of criterion 12 are met.
2. **A pilot term with a school,** which starts to answer criterion 3.
3. **The CSTA summaries:** ask CSTA for permission, or move them out of the default install into an import.
4. **Small steps:** archive the repository at Software Heritage; say in CONTRIBUTING.md who covers the cost of reviews; a mailing list or chat room once there are people to use it; ask the EU catalogue for a listing.
5. **A formal assessment** by the Foundation for Public Code, once items 1 and 2 are done.
