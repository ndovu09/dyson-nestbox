# Outside reviews before real pupils use Dyson Nestbox

Dyson Nestbox has automatic tests, but some things need people. Before pupils' real work goes in, ask for these four reviews. Each pack below says what to send the reviewer, what to ask and how long it usually takes.

| Review | Who | Pack | Typical time |
|---|---|---|---|
| Data protection | The school's or commune's data protection officer (DPO) | [dpo.md](dpo.md) | 2–4 hours, plus a meeting |
| Translations | A native speaker for each language (Luxembourgish first) | [translators.md](translators.md) | 4–8 hours per language |
| Accessibility | Someone who uses a screen reader, or an accessibility auditor | [accessibility.md](accessibility.md) | 1 day |
| Security | A security reviewer (a university, a CERT, an experienced volunteer) | [security.md](security.md) | 2–5 days |

Keep the answers. Write down what changed because of each review in the CHANGELOG, so families and the DPO can see it.

**A test server for reviewers:** never give reviewers access to the real school. Install a second copy (see [install/vps.md](../install/vps.md)) with `DEMO_ENABLED=true`, or let them use the demo on the live site: the demo is separate and saves nothing.
