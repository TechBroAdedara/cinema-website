# Abule-Egba schedule import

The schedule in `prisma/heritage-abule-egba-schedule.ts` transcribes the [Heritage Cinemas post](https://www.instagram.com/heritage_cinemas/p/DhZ6YHuCNPJ/?hl=en) for 25–31 December 2026. Times are local to Lagos.

The import creates the `ABULEEGBA-DEMO` branch with four temporary screens, six standard seats per screen, and a ₦9,000 ticket price. The poster mentions drinks separately, so no drinks are included in the ticket price. Screen assignments, capacity and zero-minute buffers are temporary assumptions. Existing branches and bookings are retained.

With `DATABASE_URL` set to the local Compose database on `localhost:5434/cinema`, run the preview and then the import with Node 24.

```powershell
node prisma/import-heritage-abule-egba.cjs
node prisma/import-heritage-abule-egba.cjs --apply
```

Repeated imports skip screenings already present on the demo screens. The script restricts writes to the local Compose database. Replace the demo inventory with verified screen details before taking real bookings.
