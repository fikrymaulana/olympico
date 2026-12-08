# Olympico: Maths and Science practice for primary school

Olympico is a web app that helps children in Primary 1 to 6 practise
Mathematics and Science with questions in the style of the JISMO competition.
Children practise and try timed mock exams, parents follow their children's
progress, and a small team prepares the questions.

Olympico runs on your own server. Family data is not handed to outside
services.

> **Status:** ready for a pilot with invited families. The app's screens are
> in English.

![Olympico home page with a sample question answered](docs/screenshots/home.png)

---

## Who it is for, and how it helps

**Children (students)**
- Practise questions for their own grade, with hints, explanations and
  step-by-step solutions when they get stuck.
- Questions they got wrong come back a few days later, so weak spots keep
  being practised until they are learned.
- Try timed mock exams that feel like the real competition.
- See their own progress this week and per topic.

**Parents**
- Create a family account and add their children. Children cannot sign up on
  their own, so parents always know who is using the app.
- See what each child has practised and which topics they have or have not
  mastered, explained in plain words.

**The team running Olympico (admins)**
- Manage the question bank: check answers, add topics and difficulty, and
  publish questions once they are checked.
- Bring in JISMO questions that a separate tool (`jismo-paper-importer`) has
  taken out of the PDF papers.
- Record permission to use each paper. Students only see questions whose
  permission is recorded.
- Build mock exams, make sign-up codes for invited families, and help people
  who forgot their password.

---

## What it looks like

The screenshots use made-up sample questions and test accounts.

**Practice.** After a wrong answer the child sees the right one, an
explanation, and the solution one step at a time.

![A practice question with feedback and the first step of the solution](docs/screenshots/practice.png)

**Mock exam.** A timed test with a countdown, limited pauses, and flags for
questions to check again.

![A mock exam with the timer, question numbers and answer choices](docs/screenshots/mock-exam.png)

**Parent view.** What a child has practised this week, what is due for review,
and how each topic is going.

![A parent's view of their child's progress by topic](docs/screenshots/parent-progress.png)

**Admin question bank.** Filter questions and see which are published.

![The admin question bank filtered to sample Mathematics questions](docs/screenshots/admin-questions.png)

**On a phone.** The screens also work on a phone; here, signing up with a code.

<img src="docs/screenshots/register-phone.png" alt="Creating a parent account with a sign-up code on a phone" width="320">

---

## What works today

**Accounts and families**
- Parents sign up with a code from an admin (during the pilot).
- Parents add a child and get a link for them; the child chooses their own
  password.
- "Keep me signed in for 30 days" on a personal device.
- Forgotten password: during the pilot, an admin makes a link to choose a new
  one.
- The app works with no email at all. Email can be turned on later.

**Practice**
- Choose how to practise: by subject, by topic, a random mix, or "questions I
  got wrong".
- Choose the number of questions (5, 10, 20 or 30) and the difficulty (easy,
  medium, hard, or adjusting to the child).
- Answers are marked straight away or at the end of the session.
- Hints, explanations and step-by-step solutions.

**Mock exams**
- The timer keeps running even if the page is closed, with pause rules that
  can be set per exam.
- Flag questions to check again; answers are saved as you go.
- Afterwards the child sees the score, the answers, or the explanations,
  depending on the exam's settings. Exam answers also count toward review and
  topic mastery.

**Progress**
- A progress page for each child.
- A progress page per child for parents.

**Admin**
- Question bank with a check, approve and publish workflow, and a history of
  changes.
- Import of JISMO questions with their pictures, and tools to finish them one
  by one.
- Papers and the permission to use them.
- Mock exam builder.
- Sign-up codes for families, and account lookup to make a password reset
  link. Every admin action is recorded.

**Questions**
- Mathematics for Primary 1 to 6, Science for Primary 2 to 6.
- For now: made-up sample questions for trying the app, plus one imported
  JISMO paper (Spring 2026 Math P2) whose answers are not filled in yet.

---

## Not done yet (to do)

**Before the pilot starts**
- [ ] Install and try the app on a real server. The guide exists, but
      installing with Docker has not been tried yet.
- [ ] The content team finishes the imported JISMO questions (answers,
      topics, difficulty, picture descriptions), publishes them, and records
      the permission to use them.
- [ ] Review the privacy notice and the parent consent text. Both are drafts
      that a lawyer has not checked.
- [ ] Work through the pilot launch checklist:
      [docs/PILOT_LAUNCH.md](docs/PILOT_LAUNCH.md).

**Later**
- [ ] Parents can withdraw consent and delete their family's data. Until
      then, such requests are handled directly on the server.
- [ ] Mock exams made from original JISMO papers (needs permission for those
      papers).
- [ ] Practice by competition year.
- [ ] Two-step sign-in for admin accounts.
- [ ] Sending email (sign-up confirmation, forgotten password, child
      invitations).
- [ ] Screens in Indonesian.
- [ ] Payments or subscriptions. Not built yet, but there is room for them.

---

## Try it on your own computer

These steps run the app on a laptop, to try it out or to work on it. To
install it on a server for families, see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

### What you need

- **Node.js** version 20 or newer: <https://nodejs.org>
- **PostgreSQL** version 16, the database where the app keeps its data. Pick
  one:
  - On a Mac: install [Postgres.app](https://postgresapp.com), open it, and
    click "Initialize".
  - With Docker, run:

    ```bash
    docker run -d --name olympico-db -e POSTGRES_USER=jismo -e POSTGRES_PASSWORD=jismo -e POSTGRES_DB=jismo -p 5432:5432 postgres:16
    ```

### Step 1: install the app's packages

Open a terminal in this project's folder and run:

```bash
npm install
```

### Step 2: create the database

If you used Docker as above, the `jismo` database already exists; go to
step 3.

With Postgres.app, create a database called `jismo`:

```bash
/Applications/Postgres.app/Contents/Versions/latest/bin/createdb jismo
```

### Step 3: fill in the settings

Copy the example settings:

```bash
cp .env.example .env
```

Open `.env` in a text editor. Only two lines need filling in:

| Line | What to put there |
|---|---|
| `DATABASE_URL` | The database address. If you used Docker as above, leave it as it is. With Postgres.app: `postgresql://YOUR_MAC_USERNAME@localhost:5432/jismo` (your Mac user name, no password). |
| `SESSION_SECRET` | A long random text (at least 32 characters). Make one with the command below and paste it in. |

To make a random text:

```bash
openssl rand -base64 32
```

Leave the other lines as they are. Email is turned off (`MAIL_TRANSPORT=off`),
so the link for a child shows on screen.

### Step 4: prepare the database

Create the tables:

```bash
npm run db:migrate
```

Add the starting data (subjects, grades, and sample questions to try):

```bash
npm run db:seed
```

### Step 5: create your admin account

Replace the email and name with your own. You will be asked to type a
password (it stays hidden while you type).

```bash
npm run admin:create -- --email admin@example.com --first Your --last Name
```

The password needs at least 8 characters, with an uppercase letter, a
lowercase letter and a number.

### Step 6: start the app

```bash
npm run dev
```

Open <http://localhost:3000> in your browser. To stop the app, press `Ctrl+C`
in the terminal.

### Step 7: try it as a family

1. Sign in with your admin account (**Sign in**).
2. Open **Sign-up codes**, click **Make a sign-up code**, and copy the sign-up
   link that appears.
3. Click **Sign out**, open that link, and create a parent account. You are
   signed in straight away.
4. Fill in **Invite a child**. The child's link shows on screen; open it in a
   private (incognito) window and choose the child's password.
5. As the child, try **Practise Mathematics** and **See mock exams**.
6. Sign in as the parent again to see the child's progress.

### If something goes wrong

- **`npm run db:migrate` cannot connect**: make sure PostgreSQL is running
  (Postgres.app is open, or the Docker container `olympico-db` is started) and
  that `DATABASE_URL` in `.env` is right.
- **A message about `SESSION_SECRET`**: fill in that line in `.env` with a
  random text of at least 32 characters, then run `npm run dev` again.
- **Forgot the admin password**:

  ```bash
  npm run admin:reset-password -- --email admin@example.com
  ```

---

## For developers

- How the team works, and the rules for anyone changing the code, AI agents
  included: [AGENTS.md](AGENTS.md)
- Current, checked state: [project-management/CURRENT_STATUS.md](project-management/CURRENT_STATUS.md)
- Tasks and plans: [project-management/TASKS.md](project-management/TASKS.md),
  [project-management/NEXT_STEPS.md](project-management/NEXT_STEPS.md)
- Running tests and other checks: [docs/DEVELOPMENT_WORKFLOW.md](docs/DEVELOPMENT_WORKFLOW.md)
- Decisions made so far: [docs/DECISIONS/](docs/DECISIONS/README.md)
- Visual direction: [DESIGN.md](DESIGN.md)
- Security and privacy: [docs/SECURITY_AND_PRIVACY.md](docs/SECURITY_AND_PRIVACY.md)

Built with Next.js, PostgreSQL and Docker Compose.

## Licence

Private project. All rights reserved.
