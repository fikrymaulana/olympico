# Pilot launch checklist

Written for T-705 (2026-11-22). Work through it in order before the first
invited family signs up. The pilot runs without email and with one sign-up
code per family (ADR 0016). Setting up the server is in `docs/DEPLOYMENT.md`.

## 1. Server

- [ ] The server runs (`docs/DEPLOYMENT.md`, steps 1 to 3), and
      `https://your-domain/api/health` shows `"status":"ok"`.
- [ ] The site opens over HTTPS with a valid certificate, and `http://`
      redirects to `https://`.
- [ ] `.env` has `MAIL_TRANSPORT=off` and `SIGNUP_MODE=invite`.
- [ ] Every secret in `.env` was generated with `openssl rand -hex 32`, `.env`
      is `chmod 600`, and a copy is kept in a password manager.

## 2. Admins

- [ ] Create your admin account (`docs/DEPLOYMENT.md`, step 4) and sign in.
- [ ] Optional: a second admin, so someone can help families when you are away.
      Admin passwords can only be reset on the server.

## 3. Content

Students see a question only when it is **published** and its paper has a
**current rights grant** for enrolled students.

- [ ] Import each Question Pack on the server (`docs/DEPLOYMENT.md`, step 5).
      Work done on the development database does not carry over.
- [ ] For each question: check the answer, add a topic and difficulty, and
      describe each picture (Question bank, "Still needs" filter). In the
      Spring 2026 Math P2 paper, section 2 question 6 has picture choices with
      no exported picture: re-export it or leave it unpublished (KI-094).
- [ ] Publish the finished questions.
- [ ] Record the rights grant for each paper (Papers and rights): rights
      holder, grant type, scope "enrolled students", dates and evidence.

## 4. Try it as a family

Use a test family you keep for checking (accounts cannot be deleted yet).

- [ ] Sign-up codes: make a code with the note "Test family".
- [ ] In a private browser window, open the sign-up link and create a parent
      account. You are signed in straight away.
- [ ] Add a child: copy the join link shown, open it in another private
      window, and choose the child's password.
- [ ] As the child: start practice and a mock exam; pictures show, and answers
      are not visible before submitting.
- [ ] As the parent: the child's progress page shows the practice.
- [ ] Accounts: find the test parent and make a password reset link; using it
      sets a new password.

## 5. Backups

- [ ] The daily backup is scheduled (`docs/DEPLOYMENT.md`, section 6).
- [ ] Backups are copied to another machine.
- [ ] A restore was tried once, before real families joined.

## 6. Privacy and consent

- [ ] Read the privacy notice (`/privacy`) and the consent wording on "Add a
      child". Both are drafts that a lawyer has not reviewed; decide whether
      they are good enough for a small invited pilot, and tell families so.
- [ ] Decide how to handle a family that wants to leave or withdraw consent:
      there is no screen for it yet (T-303, deferred). Until then, note the
      request and ask the developer to remove the data on the server.

## 7. Inviting families

For each family:

1. Make a sign-up code (Sign-up codes page). Add a note so you know whose it
   is, for example "Pilot family 4". The code is shown once.
2. Send the family the sign-up link (it has the code filled in) by your usual
   channel, for example WhatsApp.
3. Tell them:
   - JISMO does not send email during the pilot; nothing will arrive.
   - The parent signs up first, then adds each child, gets a link for each
     child, and opens it on the child's device.
   - Forgotten password: contact you.

## 8. During the pilot

- **Forgotten password** (parent or child): Accounts page, find them by the
  email they sign in with, make a reset link, send it to them. It works once,
  for 24 hours, and signs them out everywhere.
- **A child's join link lost**: the parent cancels the invitation under
  "Waiting to join" and adds the child again to get a new link.
- **A code was not used**: cancel it on the Sign-up codes page.
- **Something broke**: `docker compose logs app` on the server.

## Adding email later

Any SMTP account works. Common choices are the mail service that hosts your
domain's email, or a sending service for apps (for example Brevo, Mailgun,
Amazon SES or Postmark; check their current prices and limits yourself).

1. Set up the domain's DNS records the provider asks for (usually SPF and
   DKIM, and a DMARC record), so email does not land in spam.
2. In `.env`: `MAIL_TRANSPORT=smtp`, and `SMTP_HOST`, `SMTP_PORT`,
   `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` from the provider.
3. Run `sh deploy/update.sh`.

From then on, new parents confirm their email by a link, "Forgot your
password?" sends a link, and child invitations are emailed. Sign-up codes stay
required while `SIGNUP_MODE=invite`. Admin reset links keep working.
