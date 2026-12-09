# DS Research Project System

Department of Data Science, City University of Hong Kong.

Single-semester research projects for **DSC6002** (MSDS) and **DSC6022** (MSAIFS). Terms are Sem A, Sem B, and Summer. DSC6002 is usually Semester B or Summer. DSC6022 is usually Semester B.

Professors post topics while topic collection is open. Students form a group (the leader lists member EIDs) and apply to one topic while applications are open. A professor accepts or rejects. Staff can record a leftover placement without emailing that professor. Course registration stays outside this system.

## What this build does

- Staff set an academic year (for example `2026-27`) and one term on Windows. Both windows start closed.
- Opening applications emails students.
- DSC6002 groups have exactly 5 students. DSC6022 groups have 4 or 5. Only the leader applies. One waiting application at a time. After a rejection they may apply to another topic.
- Accepting a group uses one place in that topic’s group quota and withdraws other waiting applications for those students.
- Archiving the term stores accepted groups (members, topic, supervisor), clears live topics and groups, and resets Windows (year unset, both windows closed).
- Login is EID. Default password is EID (staff and professors) or Student ID (students). Names are LAST First. No password complexity rule.
- Staff, professor (`teacher` in the database), and student roles. Staff can view the other screens.
- User Management, programmes (MSDS, MSAIFS), courses (DSC6002, DSC6022), participating departments, email templates and log, user manuals, and forgot password are included.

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
