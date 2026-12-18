# Push notifications (Web Push)
Students turn alerts on for one device in Settings > "Notifications on this device". Alerts are sent for: notifications and announcements you send from Admin, payment approval or rejection, and support replies.
Setup
1. Generate keys: `npx web-push generate-vapid-keys`.
2. Set `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (a `mailto:` address or your website address) and `SUPABASE_SERVICE_ROLE_KEY`. Redeploy.
3. Run migration `0009_online_payments_push.sql`.
4. Optional, to push EVERY notification the database creates: Supabase > Database > Webhooks > new webhook on table `notifications`, event Insert, POST to `https://yourdomain.com/api/push/dispatch`, header `x-webhook-secret` = your `PUSH_WEBHOOK_SECRET`.
Notes: browsers need HTTPS (localhost works for testing). On iPhone, push works only after "Add to Home Screen". Devices that unsubscribe are removed automatically.
Tested here: the signed, encrypted push request and removal of expired devices. Not tested: delivery to a real phone.
