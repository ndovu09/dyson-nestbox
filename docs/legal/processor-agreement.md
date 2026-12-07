# Data processing agreement (GDPR Art. 28) — template

> For when someone other than the school hosts Dyson Nestbox: an IT provider, the commune’s IT service, a school group or a hosting company. Have it reviewed by both parties’ legal advisers. The European Commission’s Standard Contractual Clauses for controllers and processors (Implementing Decision (EU) 2021/915) may be used instead or alongside.

**Between**
**[School / organising body]**, [address] (“the Controller”), and
**[Hosting organisation]**, [address, RCS number] (“the Processor”).

## 1. Subject and duration

The Processor hosts and operates an installation of the open-source software Dyson Nestbox for the Controller, at [URL], from [date] until the end of the main service agreement. Annex 1 describes the processing.

## 2. Instructions

The Processor processes personal data only on documented instructions from the Controller, including the settings the Controller makes in Dyson Nestbox, and this agreement. If an instruction seems to breach data protection law, the Processor informs the Controller immediately.

## 3. Confidentiality

People authorised by the Processor to access the data are bound by confidentiality, have a need to know, and are trained in data protection.

## 4. Security

The Processor implements the measures in Annex 2 and keeps them up to date, in particular: installing Dyson Nestbox security releases within [7] days, operating system updates, disk encryption, encrypted backups, access control to the server, and logging of administrative access.

## 5. Sub-processors

The Controller authorises the sub-processors in Annex 3. The Processor informs the Controller at least [30] days before adding or replacing one; the Controller may object. The Processor imposes the same obligations on each sub-processor and remains liable for them. No processing outside the EU/EEA without the Controller’s prior written consent and appropriate safeguards (Chapter V GDPR).

## 6. Assistance

The Processor helps the Controller to respond to data subjects’ requests (Dyson Nestbox provides export, correction and deletion functions to school admins), with security, breach notification, DPIAs and prior consultation.

## 7. Personal data breaches

The Processor notifies the Controller **without undue delay and at most within [24] hours** after becoming aware of a breach, with the information in Art. 33(3) GDPR as far as available, and supports the Controller’s investigation.

## 8. End of the service

At the end, the Processor, at the Controller’s choice, returns all personal data (a database export and the files folder) and then deletes it, including backups within [30] days, and confirms deletion in writing — unless EU or Luxembourg law requires storage.

## 9. Audits

The Processor makes available all information necessary to demonstrate compliance, and allows and contributes to audits, including inspections by the Controller or an auditor it mandates, with reasonable notice.

## 10a. Printers (school yearbook)

> Use this short clause, or the whole template above, when the school sends yearbook photos to a printer (1.20.0).

The printer [name, address] processes photos and videos of pupils on behalf of the school [name] only to print the school yearbook [year], according to the school's written order. The printer: keeps the files confidential and lets only the staff who prepare the print see them; does not use them for anything else (no advertising, no samples, no training of software); keeps them on its own systems in the EU/EEA and does not pass them to anyone else without the school's written agreement; protects them (access control, no public links); tells the school without delay of any breach; and **deletes the files and any copies within [30] days after the yearbook is delivered**, confirming the deletion in writing. The school sends only photos of children whose families agreed to the yearbook, preferably with neutral file names (`class-0001.jpg`) that do not show names.

## 10. Multi-school servers

Where the Processor runs several schools on one installation (`MULTI_SCHOOL=true`), the Processor ensures that only the platform owner account it controls can create or delete schools, keeps platform owner access to a minimum, and does not access a school’s data except to provide support at that school’s request or for security.

---

**Annex 1 – Description of processing:** see the Controller’s [record of processing](record-of-processing.md): purposes, categories of data subjects and data, retention.

**Annex 2 – Technical and organisational measures:** [data centre certification], [disk encryption], [backup method and location], [access control and MFA for server administrators], [monitoring], [update policy], plus the built-in measures of Dyson Nestbox listed in [docs/security](../security/).

**Annex 3 – Authorised sub-processors:**

| Name | Service | Location |
|---|---|---|
| [Data centre / cloud provider] | Server hosting | [Luxembourg / EU] |
| [Email provider] | Sending notification emails | [EU] |
| [Backup storage provider] | Encrypted off-site backups | [EU] |

Signed in [place] on [date].
