# Admin guide
Open `/control-center` (404 unless your account has a staff role).
- **Chapters / Import**: upload chapter JSON as draft, then publish. Export downloads the latest saved version. Free/premium is switched per chapter.
- **Mock exams**: upload exam JSON; publish from the import form.
- **Resources**: needs the service-role key and a private Storage bucket named `resources`. Students get 60-second download links.
- **Announcements / Notifications**: announcements appear on the home page (audience "all") and in students' inbox; notifications are in-app only.
- **Plans / Payments**: create plans (price, currency, duration). Students submit a payment reference; approve or reject it. Approving unlocks premium for the plan's duration; refunding removes it.
- **Support**: reply to students, set Open / Pending / Resolved. Students see replies after refreshing (no live updates yet).
- **Users**: suspend or restore accounts (needs the service-role key). Roles can be added or removed on the Users page by a super admin (the first super admin is created with SQL).
- **Site settings**: site name, hero text, contact email, maintenance mode.
- **Audit log**: every sensitive action is recorded.
Role permissions live in the `role_permissions` table.

## New in this version
- **Master dashboard**: user counts, active users (1/7/30 days), signups, premium users, page views (14-day chart), top pages, pending payments, open support chats and quick links.
- **Users**: spreadsheet-style table. Search by name, user ID (HL-000001) or email; filter by status, role and plan; edit name, country and status in the row and press the check icon; add or remove roles (super admin only); export the current filter to CSV. Suspending needs no service key any more.
- **Lessons**: Edit opens lesson details and an editable word table (add, change, delete words). Delete lesson removes the lesson and all student progress for it. Texts, dialogues, grammar and exercises still change by JSON import.
- **Send notification**: everyone, free users, premium users, or one user by ID, email or name. Students see an unread dot until they open it.

## Premium, payments and subscriptions
- **Plans and offers**: edit the cards students see (name, price, days, badge, features, order). Add or hide plans.
- **Premium switch** (Site settings): turn it off and the whole site becomes free; the Premium page leaves the student sidebar. Turn it on again and existing subscriptions work as before.
- **Payments**: a red dot or badge means a new request you have not opened. Open it to see the student, plan, details, the uploaded proof and a checklist, then Approve or Reject (a reason is required). The student gets a pending notice when they submit, and a congratulations (or rejection) notification with details afterwards.
- **Subscriptions**: everyone with premium; extend by 30 days or revoke. Grant premium manually from a user's page.
- **Users**: click a row to open the user: edit the profile, suspend, send a notification, grant or extend premium, send a password reset email, manage staff roles, or delete the account (super admin).
