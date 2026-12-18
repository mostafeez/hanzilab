# Card payments with Stripe
How it works: the student picks "Credit / debit card" on the Premium page. We create a pending payment (amount from the plan and promo, never from the browser) and send them to Stripe's secure page. Premium is activated ONLY when Stripe's signed webhook says the payment succeeded, the amount matches, and the event has not been processed before. Closing the browser or opening the success link by hand grants nothing.
Setup
1. Create a Stripe account (stripe.com) in a country Stripe supports for businesses, and check that your plan currency is supported (Stripe does not settle every currency, for example BDT).
2. Put your secret key in `STRIPE_SECRET_KEY`. Also set `SUPABASE_SERVICE_ROLE_KEY` (the webhook needs it to activate plans).
3. Stripe > Developers > Webhooks > Add endpoint: `https://yourdomain.com/api/webhooks/payments`. Events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`. Put the signing secret in `STRIPE_WEBHOOK_SECRET`.
4. Run migration `0009_online_payments_push.sql`, then redeploy.
5. Test in Stripe test mode with card 4242 4242 4242 4242. The payment shows as approved automatically in Admin > Payments and on the student's invoice.
Admin > Site settings > Integrations shows whether this is ready.
Tested here: the database rules (amount check, duplicate events, rejection) and the signature check. Not tested: the live call to Stripe itself.
