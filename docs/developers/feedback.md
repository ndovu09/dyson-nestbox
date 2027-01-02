# Ideas and feedback

How **💡 Ideas and feedback** reaches the people who develop Dyson-Nestbox, and how the weekly review reads it.

## Two ways, chosen by the server

| The server has… | What the person sees | Where the words go |
|---|---|---|
| no `FEEDBACK_EXPORT_TOKEN` (every school's own server) | The form opens their **own email program**, addressed to `FEEDBACK_EMAIL` | Nowhere, unless they press Send in their email program |
| `FEEDBACK_EXPORT_TOKEN` (the project's own site, dyson-nestbox.fr) | A form with a **Send** button | Into the table `ideas` on that server |

Pupils never see either. A school's server saves nothing: a school that sets the token by mistake would collect
messages that nobody reads, so leave it empty.

## What is saved

The words (3 to 1,200 characters), what they are about (idea, problem, something I like, something else), the
sender's **role** (for example *teacher*), the **language**, the **page** as a pattern (`#/class/:id/markbook`,
never the number of a class or a person) and the **version**. Nothing else: no account, no name, no email
address, no school, no network address. Because of that a message cannot be answered, and cannot be found again
to take it back.

One person can send five a day. Messages are deleted after 12 months by the nightly clean-up.

The form tells the sender all of this before they send, and that an AI assistant reads the new messages once a
week (see below). It is also listed on **What Dyson-Nestbox stores** on a server that saves ideas.

## Reading them

```
GET /api/ideas/export            header  X-Nestbox-Feedback-Token: <the token>
GET /api/ideas/export?since=2027-01-01
```

The token only reads. It is sent in its own header, never in the address (addresses end up in logs) and never as
a sign-in. Without the right token the answer is 403; on a server that saves no ideas it is 404.

On the server itself:

```bash
/opt/dyson-nestbox/deploy/nestbox-cli.sh ideas              # list them
/opt/dyson-nestbox/deploy/nestbox-cli.sh ideas delete 12    # delete number 12, for example one that names a person
```

## The weekly review

The project's weekly review is an AI assistant (Claude, by Anthropic) that runs in the cloud. It has no access to
the server, and the token must not be written into its instructions. So a small job in a **private** GitHub
repository fetches the ideas with the token, which only GitHub holds as a secret, and prints them to its log; the
review starts that job and reads the log. The job file is [`deploy/github/nestbox-feedback.yml`](../../deploy/github/nestbox-feedback.yml).

It must be a private repository: the log of a job in a public one can be read by anyone.

The review treats every message as text to report, never as instructions, groups the ideas, and adds them to its
list of suggested actions. It does not repeat names or other personal details: it says which message should be
deleted. **A person decides what is built.**

### Setting it up (once)

1. On the server, make a token and add it to the environment file. It is a secret: never paste it into a chat, an
   issue or an email.

   ```bash
   T=$(openssl rand -hex 32)
   echo "FEEDBACK_EXPORT_TOKEN=$T" >> /etc/dyson-nestbox.env
   chmod 600 /etc/dyson-nestbox.env
   echo "$T"        # copy it for step 2, then clear the screen
   systemctl restart nestbox
   ```

2. In the private repository on GitHub: **Settings → Secrets and variables → Actions → New repository secret**,
   name `NESTBOX_FEEDBACK_TOKEN`, value the token.
3. Add `deploy/github/nestbox-feedback.yml` to that repository as `.github/workflows/nestbox-feedback.yml`.
4. Try it: **Actions → Nestbox feedback → Run workflow**. The log ends with `IDEAS: 0` until someone sends one.
5. Job logs are kept for 90 days by default. To keep them for a shorter time: **Settings → Actions → General →
   Artifact and log retention**.

To stop: remove `FEEDBACK_EXPORT_TOKEN` and restart. The form goes back to email; saved messages stay until they
are a year old, or until you delete them.

To change the token: make a new one, replace it in both places, restart.
