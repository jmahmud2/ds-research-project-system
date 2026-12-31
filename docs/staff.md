# Staff user manual

**DS Research Project System**  
Department of Data Science, City University of Hong Kong

This booklet is for **department staff** who run **research-project** allocation for taught master’s groups. Students form a group, apply to a faculty topic, and a professor accepts. It walks through the screens in the order you usually use them. You do not need to know how the software is built.

If a label on screen differs from this booklet, follow the screen.

---

## 1. What you are running

You lock each programme to one course and a group size, add people, allocate how many **groups** each professor may take this term, open rounds on the calendar, and archive the term when it is finished.

A typical term looks like this:

1. Set the **academic year** on Stage Management. The first term is **Sem B**; after you archive it, **Summer** runs. You cannot skip or reverse that order.
2. On **Programme Management**, set each programme’s course code and group min/max (for example MSDS with its course, MSAIFS with its course).
3. Add professors and students. A student’s course is filled from their programme; they cannot mix pairs. Do not set Sem B or Summer on the account. Archive the live term first; those students are recorded as that term. Then upload the next cohort.
4. On **Supervision Quota**, give every **active** professor a group number greater than zero.
5. Enable round 1, set dates, then **Start**. Professors add topics in round 1. You may add a topic for a professor **at any time**, even if topic-entry is closed.
6. Students form groups (a group number is assigned automatically). They apply to **one live topic per round**. If a professor rejects them, they may apply to **another** topic in the same round; the rejected topic stays hidden.
7. If groups are still unplaced, you can enable and start the next round without waiting for the current stage dates (apply + select only — no new professor topic-entry). Professors and students still follow those dates.
8. Email results from Accepted Groups if needed. Click **End Session**, then **Archive** the term (type ARCHIVE in the centre of the screen to confirm). If you archive by mistake, **Undo archive** on Stage Management before you add students or start the next session.

Quota is counted in **groups**, not individual students.

---

## 2. Sign in

**Step 1.** Open the system address (on a shared host this is the hostname plus `/research`, not the site root). You should see this page.

<div class="shot">

![Figure 1. Login page.](figures/shared/login-callouts.png)

*Figure 1. This is the first screen. Username is always EID.*

</div>

**Step 2.** Type your **EID** in the first box (not email).

<div class="shot">

![Figure 2. Typing your EID.](figures/shared/login-eid.png)

*Figure 2. Type your EID in the first box.*

</div>

**Step 3.** Type your password in the second box. Both boxes should now be filled.

<div class="shot">

![Figure 3. EID and password filled in.](figures/shared/login-ready.png)

*Figure 3. EID and Password filled. You are ready to log in.*

</div>

**Step 4.** Click the **eye icon** if you want to check the password, then click **Login**.

<div class="shot">

![Figure 4. Password visible.](figures/shared/login-password-shown.png)

*Figure 4. The eye shows the password. Click it again to hide it.*

</div>

**Forgot Password?** is under Login.

<div class="shot">

![Figure 5. Forgot password.](figures/shared/forgot.png)

*Figure 5. Forgot password. Type your EID in the box.*

</div>

Type the same **EID**, then click **Send new password**.

<div class="shot">

![Figure 6. Forgot password with EID filled.](figures/shared/forgot-filled.png)

*Figure 6. EID filled. Click Send new password.*

</div>

**First time:** password is usually your **EID**. Click your name at the top right to change it or sign out.

<div class="shot">

![Figure 7. Your name menu.](figures/shared/account-menu.png)

*Figure 7. Change password or Sign out.*

</div>

<div class="shot">

![Figure 8. Change Password.](figures/shared/change-password.png)

*Figure 8. Type New Password and Re-type New Password.*

</div>

Fill both boxes the same way, then Submit.

<div class="shot">

![Figure 9. Change Password filled in.](figures/shared/change-password-filled.png)

*Figure 9. Both password boxes filled. Click Submit only when you mean to change it.*

</div>

Staff and professors first password is **EID**; students use **Student ID**. The sun/moon icon is light/dark appearance only.

---

## 3. Finding your way around

**Dashboard** is the home page with a button for each area. On a computer the **left menu** has the same places. On a phone or tablet, tap the **three-line menu** at the top left. Wide tables stay as tables: swipe sideways to see every column.

| Menu item | What you do there |
|---|---|
| **Dashboard** | Shortcuts |
| **User Management** | Add, edit, import, email, or remove people |
| **Programme Management** | Programme name, locked course, and group size |
| **Stage Management** | Academic year, Sem B then Summer, Enable / Start round, archive the term |
| **Supervision Quota** | How many **groups** each professor may take this term; Active or Inactive |
| **Topic Management** | All faculty topics; show or hide; add for a professor at any time |
| **Applications** | Every group application this term |
| **Accepted Groups** | Accepted placements; automatic group numbers (you may override); leftover placement |
| **Academic Year** | Archived student projects by year and term |
| **User Manual Management** | Upload, preview, or replace the Staff, Professor, and Student PDF manuals |
| **Email Templates** | Wording of the emails the system sends |
| **Email Log** | What was sent, to whom, and whether it arrived |

The **banner** at the top shows whether a stage is open. After you **Start** a round it names the current work. If it is red and says **The next stage is not yet ready**, that work is closed.

<div class="shot">

![Figure 10. Every page: left menu, banner, View as, your name.](figures/staff/layout.png)

*Figure 10. CityU logo and menu on the left. Banner, View as, theme, and your name at the top.*

</div>

<div class="shot">

![Figure 11. Staff Dashboard after you sign in.](figures/staff/dashboard.png)

*Figure 11. Staff Dashboard. Each card is a shortcut. The banner names the open work.*

</div>

### View as (preview)

**View as** lets you look at Professor or Student screens. You **cannot save changes** while previewing. Switch back to **Staff** before you edit.

<div class="shot">

![Figure 12. View as.](figures/staff/view-as.png)

*Figure 12. View as is a drop-down: Staff, Professor, or Student. Switch back to Staff before you edit.*

</div>

---

## 4. Programme Management

Open **Programme Management**. Each row is a master’s programme, the **one course** it is locked to, and the allowed **group size**.

<div class="shot">

![Figure 13. Programme Management.](figures/staff/programmes.png)

*Figure 13. Programme Management. Set the locked course and group min/max for each programme.*

</div>

If the department changes a course code, edit it here. Students, topics, and groups on that programme are retargeted to the new code.

Students on User Management pick a programme; the course field is filled from this pair and cannot be mixed (for example the MSDS programme cannot be saved with the MSAIFS course).

You cannot delete a programme still assigned to a user.

---

## 5. Add people (User Management)

Open **User Management**.

<div class="shot">

![Figure 14. User Management.](figures/staff/users.png)

*Figure 14. User Management. Add, edit, import, email, or send passwords. Filter the table if you need a shorter list.*

</div>

**Roles:** Staff, Professor, Student.

Students need a **Student ID** and a **programme**. Course is filled from Programme Management. Term is not set when you add them; it is recorded when you archive that term. Professors are DS faculty.

Surnames are stored in capital letters. Names show as **SURNAME Given names**.

### Add one person

**Step 1.** Click **Add User**. The form opens empty.

<div class="shot">

![Figure 15. Add User (empty).](figures/staff/add-user.png)

*Figure 15. Add User. Fill the boxes, then save. Password blank means the default is used.*

</div>

**Step 2.** Choose the role. For a student, pick the programme (course fills in). Fill EID, names, and email. Leave Password blank to use EID or Student ID.

<div class="shot">

![Figure 16. Add User filled in.](figures/staff/add-user-filled.png)

*Figure 16. Demonstration data filled in. Save when the required fields are complete.*

</div>

**Step 3.** Save. The page does **not** print the password.

You cannot delete your own account.

### Add many people at once

Click **Batch upload users**. Drop a CSV, TSV, Excel (.xls or .xlsx), or OpenDocument (.ods) file, or **Choose File**, then **Upload**. **Download Sample** gives the same formats. On User Management, **Download Users** uses those formats too. Duplicate EIDs are reported per row and skipped.

<div class="shot">

![Figure 17. Batch upload users.](figures/staff/users-upload.png)

*Figure 17. Upload Users. Drop a spreadsheet file, then Upload. Download Sample if you need the column titles (CSV, Excel, or OpenDocument).*

</div>

### Email

Tick rows, then **Send email to selected users**. Compose has **To**, **Cc**, **Bcc**, extra files (up to five, 5 MB each), and a tick box to attach that person’s **role manual**. Mail is from `ds.go@cityu.edu.hk`. Check **Email Log**.

<div class="shot">

![Figure 18. Send email.](figures/staff/send-email.png)

*Figure 18. Send email. Tick people first, then fill subject and body.*

</div>

---

## 6. Supervision quota

Open **Supervision Quota** **before** you start round 1 of a term.

<div class="shot">

![Figure 19. Supervision Quota.](figures/staff/quota.png)

*Figure 19. Supervision Quota. Allocated is a number of groups, not students. Active professors need more than zero before you Start round 1.*

</div>

For each professor:

- **Allocated** — how many **groups** they may supervise this term.
- **STATUS** — **Active** or **Inactive**.

Every **Active** professor must have allocated **more than 0**, or you will not be able to start topic-entry.

Inactive professors cannot add topics, and students will not see their topics.

When you **archive** the term, allocated goes back to **0**. Set it again before the next term.

---

## 7. Open and close rounds (Stage Management)

Open **Stage Management**.

<div class="shot">

![Figure 20. Stage Management.](figures/staff/stages.png)

*Figure 20. Stage Management. Set the year, Enable a round, type dates, then Start. Archive the term when it is finished.*

</div>

Set the academic year (shown `2026 - 2027`). The live term is Sem B until you archive it, then Summer.

Each round has stages. In **round 1** they include professors entering topics, then students applying, then professors selecting groups. Later rounds skip topic entry.

### Enable, then Start

- **Enable** puts the round on the calendar so you can type dates. Nobody can work yet.
- **Start** actually opens the round.

Set every stage’s dates **before** you Start. Dates are calendar days (a one-day window is open that whole day).

Staff are **not** blocked by stage dates when enabling or starting a round, or when ending the session. Professors and students remain limited to those dates (topic-entry, apply, accept/reject).

**Archive this term** is available **only after End Session**, and only if no applications are still waiting. A confirmation opens in the centre of the screen; type **ARCHIVE** there (not in a browser pop-up). That copies accepted groups to Academic Year, removes students, and opens the next term (Summer after Sem B). If you clicked Archive by mistake, use **Undo archive** on the same page before you add students or start the next session (that confirmation is also in the centre of the screen). Undo restores the students, groups, and applications and removes that archive snapshot.

If email is slow after a stage change, wait and look at **Email Log**. Do not keep restarting the system to “push” mail.

---

## 8. Topics (Topic Management)

Open **Topic Management**.

- You may **add a topic for a professor** at any time (choose the owner). Professors add their own only while topic-entry is open.
- Each topic must have a **programme**; the course is filled from Programme Management.
- **Show** / **Hide** controls whether students see a topic. Inactive professors’ topics stay hidden.
- You can **upload** a spreadsheet of topics (CSV, TSV, Excel, or OpenDocument). **Download Sample** on that page, and **Download** on Topic Management, use CSV, Excel (.xlsx or .xls), or OpenDocument (.ods).

<div class="shot">

![Figure 21. Topic Management.](figures/staff/topics.png)

*Figure 21. Topic Management. Show or hide topics.*

</div>

Click **Add Topic** to add one for a professor at any time (choose the owner). The form opens empty.

<div class="shot">

![Figure 22. Add New Topic (staff).](figures/staff/add-topic.png)

*Figure 22. Add New Topic. Choose the professor and programme first.*

</div>

Fill **title**, **description**, and **group quota**, then click **Add Topic**.

<div class="shot">

![Figure 23. Add New Topic filled in.](figures/staff/add-topic-filled.png)

*Figure 23. Title and description filled. Check the programme and group quota, then Add Topic.*

</div>

---

## 9. After professors accept groups

**Applications** lists every group application. **Download** is CSV, Excel (.xlsx or .xls), or OpenDocument (.ods). Delete matches the usual staff list tools.

<div class="shot">

![Figure 24. Applications.](figures/staff/applications.png)

*Figure 24. Applications. Every group application this term.*

</div>

**Accepted Groups** is the accepted mapping. From here you can:

- email results,
- override the **official group number** if needed (assigned automatically when the group is formed; unique per course; professors never see this field),
- **assign** an unplaced group onto a topic (the professor is not emailed; quotas still apply),
- open **unassigned** students.

<div class="shot">

![Figure 25. Accepted Groups.](figures/staff/accepted.png)

*Figure 25. Accepted Groups. Group numbers are assigned automatically; you can override them. Professors never see that field.*

</div>

Students still see a saved group number; professors do not.

---

## 10. Academic Year (archives)

Open **Academic Year** for snapshots by year. **Term** is its own column (Sem B / Summer). You can upload a previous-years spreadsheet; that does not create accounts. To reverse an accidental live archive, use **Undo archive** on Stage Management — deleting a year here only removes stored history.

<div class="shot">

![Figure 26. Academic Year.](figures/staff/academic-year.png)

*Figure 26. Academic Year. Archived terms by year.*

</div>

Upload a previous-years spreadsheet from the upload page; that does not create accounts. **Download Sample** there is CSV, Excel, or OpenDocument.

<div class="shot">

![Figure 27. Upload an archive.](figures/staff/archives-upload.png)

*Figure 27. Archive upload. Choose the year and a spreadsheet file. History only — live users are not changed.*

</div>

---

## 11. User Manual Management

Open **User Manual Management** to upload a PDF for **Staff**, **Professor**, and **Student**.

When a PDF is in place, the system attaches that role’s file to stock emails, including **Send Password**, **Forgot Password**, **Applications Window Open**, group invitations, quota allocated, and the other stock templates. Staff compose also attaches it unless you untick the box. If a role has no file yet, the “user manual is attached” sentence is left out.

Use a PDF of 10 MB or smaller.

<div class="shot">

![Figure 28. User Manual Management.](figures/staff/manuals.png)

*Figure 28. User Manual Management. Upload or replace the three role PDFs.*

</div>

**Download** opens a preview of the stored file.

<div class="shot">

![Figure 29. Preview a user manual.](figures/staff/manuals-preview.png)

*Figure 29. Preview. Check the pages, then Close.*

</div>

---

## 12. Emails

Open **Email Templates** to edit subject and body. Keep `{system_link}` in every template. That placeholder becomes the public login URL on the production server.

**Email Log** shows each send. **Send test email** does **not** attach the booklet.

Outgoing mail is from `ds.go@cityu.edu.hk`.

Accept/reject **result** emails to students go out after the professor select-stage **end date**, not at the moment a professor clicks Accept or Reject.

<div class="shot">

![Figure 30. Email Templates.](figures/staff/templates.png)

*Figure 30. Email Templates. Open a row to edit subject and body.*

</div>

<div class="shot">

![Figure 31. Edit a template.](figures/staff/template-edit.png)

*Figure 31. Edit template. Keep {system_link} in the body.*

</div>

<div class="shot">

![Figure 32. Email Log.](figures/staff/email-log.png)

*Figure 32. Email Log. Check whether a message was sent, then resend a failed row if needed.*

</div>

---

## 13. If something goes wrong

| What you see | What to try |
|---|---|
| Cannot start round 1 | Give every Active professor an allocated **group** number above 0. Set the academic year. |
| Students see no topics | Applications may not be open, topics hidden, professor Inactive, or the topic is for a different programme. |
| Cannot mix programme and course | That pair is locked on Programme Management. Change it there if the department needs a new course code. |
| Professor cannot add a topic | Topic-entry is closed. Staff can still add a topic for them. |
| Preview cannot save | Switch **View as** back to Staff. |
| Email Log shows failure | Wait and resend. Campus mail may be limiting how fast messages go out. |
