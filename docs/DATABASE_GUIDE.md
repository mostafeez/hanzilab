# Database guide
Apply `supabase/migrations/0001_core.sql`, `0002_payments_support_exams.sql` and `0003_chapter_counts.sql` in order.
Main areas: roles/permissions; courses, chapters, chapter_versions; vocabulary, passages (+lines), language_points, exercises (+keys); learning_progress, bookmarks, notes, attempts; plans, entitlements, payments, payment_events; announcements, notifications; support_conversations/messages; exams, questions (+keys), attempts; resources; platform_settings; admin_audit_logs.
Key functions: import_chapter, import_exam, check_exercise, complete_chapter, start_exam, submit_exam, submit_manual_payment, review_payment, send_notification, open_conversation, send_support_message.
Storage: create a private bucket named `resources` in the Supabase dashboard.
Not yet in the schema: user_settings, chapter_sections, saved_dialogues, learning_activities (the app does not use them).
