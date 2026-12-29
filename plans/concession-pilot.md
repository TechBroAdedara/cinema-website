# Concession pickup pilot

## Enable one cinema

Apply the Prisma migration and deploy the API and web app. In Administration → Locations, edit the pilot cinema and enable **Enable concession ordering pilot**. Other cinemas remain disabled by default. Add available menu items under Administration → Concessions and set stock limits as needed.

Staff with the concession collection permission can open **Pickups** from the site header or the staff ticket scanner. Select the cinema, find the customer's pickup reference, check the items and confirm collection. The queue also shows collected and cancelled orders.

## Monitor and pause

The pickup page shows seven-day cart confirmation counts, payment reviews, collection counts and pickup exceptions. Review these daily alongside the payment provider's records. Investigate repeated collection attempts and unknown references before expanding the pilot.

Disable the location's pilot switch to stop new concession checkouts. Existing paid orders remain available for collection and existing pending bookings may still be paid. Ticket-only checkout continues.

## Refunds and email

Open refund requests block collection until reviewed. An approved refund cancels the pickup. A collected order requires manual review before a refund can be approved. If the provider response is uncertain, reconcile the approved refund before taking further action.

Confirmation emails include the pickup reference and items when email delivery is configured. Failed deliveries are retried by the notification outbox. The customer can also open the booking receipt from the payment return or tickets page.
