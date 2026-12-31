# DS Research Project System

Department of Data Science, City University of Hong Kong.

Single-semester research projects for **DSC6002** (MSDS) and **DSC6022** (MSAIFS). Terms are **Sem B** and **Summer** only. DSC6002 is Semester B or Summer. DSC6022 is Semester B.

Staff set the academic year and enable allocation rounds (Capstone-style). Professors post topics in round 1. Students form a group (a group number is assigned automatically) and apply to one live topic per round; a rejected group may apply to another topic in the same round. A professor accepts or rejects during that round’s select stage. Staff are not blocked by stage dates. Ending the session resets quotas for the semester. Staff can record a leftover placement without emailing that professor. Course registration stays outside this system.

## What this build does

- Staff set an academic year from a dropdown (shown as `2026 - 2027`) and one term on Stage Management, then Enable / Start rounds. Round 1 includes topic entry; later rounds are apply and select only. A stage is open on those calendar days after the round is started.
- Staff allocate **group** supervision quotas per professor for the current term. Inactive professors are hidden from students. Active professors need a quota before round 1 can start. Ending the session resets allocated quota to 0.
- Staff can add or batch-upload topics (pick the professor owner). Professors add topics only while topic entry is open.
- The first time the application stage is open, students are emailed.
- DSC6002 groups have exactly 5 students. DSC6022 groups have 4 or 5. The leader types EID, SID, surname, given names, and email for each member (must match User Management). Those members receive an invitation; they accept or decline on Invitations. The leader applies only after every member has accepted. Choose topic lists title, supervisor, and vacancy; description is on the Enter details screen. One live application per round. Rejected topics stay hidden; the group may apply to another topic in the same round. Group numbers are assigned automatically (staff may override).
- Accepting a group uses one place in that topic’s group quota and withdraws other waiting applications for those students. Students are emailed the outcome after the professor accept/reject end date, not at the moment of the decision.
- Ending the session clears the round schedule and resets every professor’s allocated quota to 0. Archiving the term then stores accepted groups, removes students and groups, and keeps topics.
- Login is EID. Default password is EID (staff and professors) or Student ID (students). Names are LAST First. No password complexity rule.
- Staff, professor (`teacher` in the database), and student roles. Staff can view the other screens.
- User Management, Programme Management (name, course code, and group size), participating departments, email templates and log, user manuals, and forgot password are included.

## Stack

- **Frontend:** Next.js 15 — laptop port **3020**, public path **`/research`**, package `ds-research-frontend`
- **Backend:** Express 5, Prisma 6.19.3 — laptop port **3021**, package `ds-research-backend`
- **Database:** MySQL 8, database name `research`, session cookie `ds_research.sid`

## Local run

1. MySQL database `research` and user `research` (see [ENV.md](ENV.md)).
2. `cd backend` → copy `.env.example` to `.env` and fill in the database password.
3. `npm ci`
4. `npm run db:generate` then `npm run db:deploy` then `npm run db:seed`
5. `npm run dev` (API on 3021). Do not start the API against a live mail relay if you do not want mail sent.
6. `cd ../frontend` → `npm ci` then `npm run dev` → http://localhost:3020/research

Demo logins (laptop seed only, not live campus accounts):

| Role | EID | Password |
|---|---|---|
| Staff | dsstaff | dsstaff |
| Professor | jmahmud | jmahmud |
| Professor | plam | plam |
| Student (DSC6002) | mlwong8 | 50000001 |
| Student (DSC6022) | mli29 | 50000006 |

Do not commit `.env`. Use **`npm run db:generate`** / **`npm run db:deploy`**. Do not `npx prisma`.


## Deploy (campus host)

Production OS is **Ubuntu 22.04.5 LTS**. Step-by-step: **[docs/deploy-ubuntu.md](docs/deploy-ubuntu.md)**. Environment variables: **[ENV.md](ENV.md)**.

Do not commit `.env` or `.env.local`. First staff user on a new database: `npx tsx scripts/bootstrap-staff.ts` (see [docs/deploy-ubuntu.md](docs/deploy-ubuntu.md) §6). Do not run `seed-demo.ts` on a live host.
