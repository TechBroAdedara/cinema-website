const { prisma } = require('@cinema/database');
const { abuleEgbaSchedule: schedule } = require('./heritage-abule-egba-schedule.ts');

const branchCode = 'ABULEEGBADEMO';
const apply = process.argv.includes('--apply');

async function main() {
  const screenings = schedule.movies.reduce((count, movie) => count + movie.times.flat().length, 0);
  console.info(`${schedule.locationName}: ${screenings} screenings, ${schedule.dates[0]} to ${schedule.dates.at(-1)}`);
  console.info('Four demo screens, six standard seats each. Existing branches and bookings are preserved.');
  if (!apply) {
    console.info('Dry run only. Pass --apply to import.');
    return;
  }

  // This importer is intended for the local Compose database only.
  const url = new URL(process.env.DATABASE_URL ?? '');
  if (!['localhost', '127.0.0.1'].includes(url.hostname) || url.port !== '5434' || url.pathname !== '/cinema') {
    throw new Error('Use the local Compose cinema database on localhost:5434.');
  }

  const result = await prisma.$transaction(async (tx) => {
    const legacy = await tx.location.findUnique({ where: { branchCode: 'ABULEEGBA-DEMO' } });
    if (legacy) {
      if (legacy.name !== schedule.locationName || await tx.location.findUnique({ where: { branchCode } })) {
        throw new Error('Review the existing Abule-Egba branch codes before importing.');
      }
      await tx.location.update({ where: { id: legacy.id }, data: { branchCode } });
    }
    const location = await tx.location.upsert({
      where: { branchCode }, update: {},
      create: {
        branchCode, name: schedule.locationName, streetAddress: schedule.address,
        city: 'Lagos', state: 'Lagos', country: 'Nigeria', timezone: schedule.timezone,
        currency: schedule.currency, phone: 'Not provided', email: 'abule-egba@example.invalid',
        description: 'Abule-Egba schedule with temporary demo screens.', status: 'ACTIVE',
      },
    });
    if (location.name !== schedule.locationName || location.timezone !== schedule.timezone) {
      throw new Error('The demo branch code belongs to a different location.');
    }
    let created = 0;
    for (const [index, entry] of schedule.movies.entries()) {
      const movie = await tx.movie.upsert({
        where: { slug: entry.slug }, update: {},
        create: { slug: entry.slug, title: entry.title, synopsis: '', durationMinutes: entry.durationMinutes, status: 'NOW_SHOWING' },
      });
      const screen = await tx.screen.upsert({
        where: { locationId_number: { locationId: location.id, number: index + 1 } }, update: {},
        create: { locationId: location.id, number: index + 1, name: `Demo Screen ${index + 1}`, capacity: 6 },
      });
      if (screen.name !== `Demo Screen ${index + 1}` || screen.capacity !== 6) {
        throw new Error('A demo screen has been changed. Review it before importing.');
      }
      const seats = Array.from({ length: 6 }, (_, n) => ({
        rowLabel: 'A', seatNumber: String(n + 1), identifier: `A${n + 1}`,
        category: 'STANDARD', status: 'ACTIVE', isWheelchair: false, isBlocked: false,
        positionX: n + 1, positionY: 1,
      }));
      const layout = await tx.seatLayoutVersion.upsert({
        where: { screenId_version: { screenId: screen.id, version: 1 } }, update: {},
        create: { screenId: screen.id, version: 1, rowsCount: 1, seatsCount: 6, layoutData: seats, isActive: true },
      });
      if (screen.activeLayoutVersionId && screen.activeLayoutVersionId !== layout.id) {
        throw new Error('A demo screen has a different active layout.');
      }
      await tx.seat.createMany({ data: seats.map((seat) => ({ ...seat, screenId: screen.id, layoutVersionId: layout.id })), skipDuplicates: true });
      await tx.screen.update({ where: { id: screen.id }, data: { activeLayoutVersionId: layout.id } });
      const savedSeats = await tx.seat.findMany({ where: { screenId: screen.id, layoutVersionId: layout.id, deletedAt: null } });
      if (savedSeats.length !== 6 || savedSeats.some((seat) => seat.category !== 'STANDARD')) {
        throw new Error('The demo seat layout has changed.');
      }
      for (const [day, times] of entry.times.entries()) {
        for (const time of times) {
          const startsAt = new Date(`${schedule.dates[day]}T${time}:00+01:00`);
          const existing = await tx.showtime.findFirst({ where: { screenId: screen.id, startsAt } });
          if (existing) {
            if (existing.movieId !== movie.id) throw new Error('A demo screen has a conflicting screening.');
            continue;
          }
          const show = await tx.showtime.create({ data: {
            movieId: movie.id, locationId: location.id, screenId: screen.id, layoutVersionId: layout.id,
            startsAt, endsAt: new Date(startsAt.getTime() + entry.durationMinutes * 60_000),
            bufferBeforeMinutes: 0, bufferAfterMinutes: 0, status: 'SCHEDULED',
          } });
          await tx.screeningSeat.createMany({ data: savedSeats.map((seat) => ({
            showtimeId: show.id, seatId: seat.id, layoutVersionId: layout.id, state: 'AVAILABLE',
          })) });
          await tx.showtimePrice.create({ data: {
            showtimeId: show.id, seatCategory: 'STANDARD', amountMinor: schedule.ticketAmountMinor,
            currency: schedule.currency, isOverride: true,
          } });
          created++;
        }
      }
    }
    return created;
  }, { timeout: 120_000 });
  console.info(`Imported ${result} new screenings. Existing records were retained.`);
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
