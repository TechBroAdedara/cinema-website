import bcrypt from 'bcryptjs';
import { Prisma, prisma } from '@cinema/database';

const permissions = [
  'locations.create',
  'locations.read',
  'locations.update',
  'locations.delete',
  'screens.create',
  'screens.read',
  'screens.update',
  'screens.delete',
  'seats.create',
  'seats.read',
  'seats.update',
  'movies.create',
  'movies.read',
  'movies.update',
  'movies.delete',
  'genres.manage',
  'showtimes.create',
  'showtimes.read',
  'showtimes.update',
  'showtimes.delete',
  'bookings.create',
  'bookings.read',
  'bookings.cancel',
  'payments.create',
  'payments.read',
  'refunds.create',
  'refunds.read',
  'tickets.read',
  'tickets.validate',
  'tickets.cancel',
  'customers.read',
  'customers.update',
  'promotions.create',
  'promotions.read',
  'promotions.update',
  'promotions.delete',
  'cms.manage',
  'media.sign',
  'reports.read',
  'staff.manage',
  'roles.manage',
  'settings.manage',
  'audit.read',
  'notifications.manage',
];

const rolePermissions: Record<string, string[]> = {
  SUPER_ADMIN: permissions,
  LOCATION_MANAGER: [
    'locations.read',
    'locations.update',
    'screens.create',
    'screens.read',
    'screens.update',
    'seats.create',
    'seats.read',
    'seats.update',
    'movies.create',
    'movies.read',
    'movies.update',
    'movies.delete',
    'genres.manage',
    'showtimes.create',
    'showtimes.read',
    'showtimes.update',
    'showtimes.delete',
    'bookings.create',
    'bookings.read',
    'bookings.cancel',
    'payments.create',
    'payments.read',
    'tickets.read',
    'tickets.validate',
    'customers.read',
    'customers.update',
    'promotions.create',
    'promotions.read',
    'promotions.update',
    'promotions.delete',
    'cms.manage',
    'media.sign',
    'reports.read',
    'staff.manage',
    'audit.read',
  ],
  LOCATION_STAFF: [
    'locations.read',
    'screens.read',
    'seats.read',
    'movies.read',
    'showtimes.read',
    'bookings.create',
    'bookings.read',
    'tickets.read',
    'tickets.validate',
    'customers.read',
  ],
  CASHIER: [
    'locations.read',
    'showtimes.read',
    'bookings.create',
    'bookings.read',
    'bookings.cancel',
    'payments.create',
    'payments.read',
    'tickets.read',
    'customers.read',
    'customers.update',
  ],
  SCANNER: ['locations.read', 'showtimes.read', 'bookings.read', 'tickets.read', 'tickets.validate'],
  CUSTOMER: ['customers.read', 'customers.update', 'bookings.create', 'bookings.read', 'bookings.cancel', 'tickets.read'],
};

const settings = [
  { key: 'company.name', value: { value: 'Heritage Cinema' }, isSecret: false },
  { key: 'company.logoUrl', value: { value: '' }, isSecret: false },
  { key: 'booking.holdDurationMinutes', value: { value: 10 }, isSecret: false },
  { key: 'booking.maxSeatsPerHold', value: { value: 10 }, isSecret: false },
  { key: 'booking.maxHoldRenewals', value: { value: 1 }, isSecret: false },
  { key: 'billing.defaultCurrency', value: { value: 'NGN' }, isSecret: false },
  { key: 'billing.defaultTimezone', value: { value: 'Africa/Lagos' }, isSecret: false },
  { key: 'showtime.bufferBeforeMinutes', value: { value: 15 }, isSecret: false },
  { key: 'showtime.bufferAfterMinutes', value: { value: 15 }, isSecret: false },
  { key: 'ticket.entryCutoffMinutes', value: { value: 30 }, isSecret: false },
  { key: 'payment.provider', value: { value: 'PAYSTACK' }, isSecret: false },
  { key: 'refund.policy', value: { value: { requiresApproval: true, cancellationDoesNotRefund: true } }, isSecret: false },
];

const seedLocations = [
  {
    name: 'Heritage Lagos',
    branchCode: 'LAGOS001',
    description: 'Lagos flagship cinema',
    streetAddress: '1 Heritage Way',
    city: 'Lagos',
    state: 'Lagos',
    country: 'Nigeria',
    phone: '+2348010000001',
    email: 'lagos@heritage.local',
    timezone: 'Africa/Lagos',
    currency: 'NGN',
    operatingHours: { open: '09:00', close: '23:00' },
    latitude: 6.5244,
    longitude: 3.3792,
  },
  {
    name: 'Heritage Abuja',
    branchCode: 'ABUJA001',
    description: 'Abuja cinema',
    streetAddress: '1 Heritage Avenue',
    city: 'Abuja',
    state: 'FCT',
    country: 'Nigeria',
    phone: '+2348010000002',
    email: 'abuja@heritage.local',
    timezone: 'Africa/Lagos',
    currency: 'NGN',
    operatingHours: { open: '09:00', close: '23:00' },
    latitude: 9.0765,
    longitude: 7.3986,
  },
] as const;

const defaultPriceAmounts = [
  { seatCategory: 'STANDARD', amountMinor: 500000 },
  { seatCategory: 'VIP', amountMinor: 750000 },
  { seatCategory: 'PREMIUM', amountMinor: 1000000 },
  { seatCategory: 'COUPLE', amountMinor: 1500000 },
] as const;

const defaultPriceEffectiveFrom = new Date('2020-01-01T00:00:00.000Z');

const seedGenres = [
  { name: 'Action', slug: 'action' },
  { name: 'Adventure', slug: 'adventure' },
  { name: 'Animation', slug: 'animation' },
  { name: 'Comedy', slug: 'comedy' },
  { name: 'Drama', slug: 'drama' },
  { name: 'Epic', slug: 'epic' },
  { name: 'Fantasy', slug: 'fantasy' },
  { name: 'Family', slug: 'family' },
  { name: 'Science Fiction', slug: 'science-fiction' },
] as const;

const seedMovies = [
  {
    title: 'The Four: No One Fights Alone',
    slug: 'the-four-no-one-fights-alone',
    posterUrl: 'https://i0.wp.com/bluepicturesng.com/wp-content/uploads/2026/12/The-Four-poster.jpg?fit=800%2C972&ssl=1',
    backdropUrl: 'https://img.youtube.com/vi/ZRvPE_soiuI/maxresdefault.jpg',
    trailerUrl: 'https://www.youtube.com/watch?v=ZRvPE_soiuI',
    synopsis: 'Four women bound by friendship face a powerful, corrupt system when the son of one of them is wrongfully imprisoned.',
    durationMinutes: 145,
    director: 'Funke Akindele',
    cast: ['Funke Akindele', 'Chioma Akpotha', 'Waje'],
    releaseDate: new Date('2026-12-11T00:00:00.000Z'),
    ageClassification: null,
    language: 'English',
    status: 'NOW_SHOWING',
    isFeatured: true,
    genreSlugs: ['drama'],
  },
  {
    title: "The Secret Lives of Baba Segi's Wives",
    slug: 'the-secret-lives-of-baba-segis-wives',
    posterUrl: 'https://i0.wp.com/bluepicturesng.com/wp-content/uploads/2026/11/The-Secret-Lives-of-Baba-Segis-Wives_poster.webp?fit=470%2C700&ssl=1',
    backdropUrl: 'https://img.youtube.com/vi/_e55mukOB8Y/maxresdefault.jpg',
    trailerUrl: 'https://www.youtube.com/watch?v=_e55mukOB8Y',
    synopsis: 'A wealthy patriarch’s household is unsettled by the arrival of his educated fourth wife, whose inability to conceive begins to expose long-held family secrets.',
    durationMinutes: 120,
    director: 'Daniel Oriahi',
    cast: ['Bimbo Ademoye', 'Bisola Aiyeola', 'Iyabo Ojo', 'Mercy Aigbe'],
    releaseDate: new Date('2026-12-04T00:00:00.000Z'),
    ageClassification: '12A',
    language: 'English',
    status: 'NOW_SHOWING',
    isFeatured: false,
    genreSlugs: ['drama'],
  },
  {
    title: 'Bestie',
    slug: 'bestie',
    posterUrl: 'https://www.bellanaija.com/wp-content/uploads/2026/12/SaveClip.App_930591377_18656942122019535_3669276647318005071_n.jpg',
    backdropUrl: 'https://img.youtube.com/vi/RaS7TWoMl5U/maxresdefault.jpg',
    trailerUrl: 'https://www.youtube.com/watch?v=RaS7TWoMl5U',
    synopsis: 'A resilient single mother’s life is unsettled when the superstar who once abandoned her returns, testing the meaning of friendship, love and loyalty.',
    durationMinutes: 120,
    director: 'Toyin Abraham',
    cast: ['Toyin Abraham', 'Pete Edochie', 'Sola Sobowale', 'Zubby Michael', 'Maurice Sam'],
    releaseDate: new Date('2026-12-16T00:00:00.000Z'),
    ageClassification: null,
    language: 'English',
    status: 'NOW_SHOWING',
    isFeatured: false,
    genreSlugs: ['drama'],
  },
  {
    title: 'Avengers: Doomsday',
    slug: 'avengers-doomsday',
    posterUrl: 'https://lumiere-a.akamaihd.net/v1/images/g_movies_avengersdoomsday_final_poster_53e86aac.jpeg?region=0%2C0%2C1300%2C730',
    backdropUrl: 'https://lumiere-a.akamaihd.net/v1/images/g_disneymovies_avengers_doomsday_13_1a170d61.jpeg?region=0%2C0%2C1300%2C730',
    trailerUrl: 'https://video.disney.com/watch/avengers-doomsday-final-trailer-in-theaters-december-18-660f643edd5a3deb74251fcd',
    synopsis: 'Heroes from across the Marvel universe unite to face Doctor Doom and a threat that could change everything.',
    durationMinutes: 165,
    director: 'Anthony Russo, Joe Russo',
    cast: ['Anthony Mackie', 'Chris Hemsworth', 'Robert Downey Jr.', 'Pedro Pascal'],
    releaseDate: new Date('2026-12-18T00:00:00.000Z'),
    ageClassification: null,
    language: 'English',
    status: 'NOW_SHOWING',
    isFeatured: true,
    genreSlugs: ['action', 'adventure', 'science-fiction'],
  },
  {
    title: 'Dune: Part Three',
    slug: 'dune-part-three',
    posterUrl: 'https://www.dunemovie.com/toolkit/media/official_art/DUNE3_VERT_STANDOFF_2764x4096_DOM.jpg',
    backdropUrl: 'https://img.youtube.com/vi/NdvqHc56lE0/maxresdefault.jpg',
    trailerUrl: 'https://www.youtube.com/watch?v=NdvqHc56lE0',
    synopsis: 'The third chapter of Denis Villeneuve’s Dune saga follows Paul Atreides as emperor, facing returning allies, new threats and the consequences of his rule.',
    durationMinutes: 140,
    director: 'Denis Villeneuve',
    cast: ['Timothée Chalamet', 'Zendaya', 'Florence Pugh', 'Jason Momoa', 'Anya Taylor-Joy'],
    releaseDate: new Date('2026-12-18T00:00:00.000Z'),
    ageClassification: null,
    language: 'English',
    status: 'NOW_SHOWING',
    isFeatured: true,
    genreSlugs: ['adventure', 'science-fiction'],
  },
  {
    title: 'The Angry Birds Movie 3',
    slug: 'the-angry-birds-movie-3',
    posterUrl: 'https://www.impawards.com/2026/posters/angry_birds_movie_three_ver1.jpg',
    backdropUrl: 'https://img.youtube.com/vi/FjYzudbOzlY/maxresdefault.jpg',
    trailerUrl: 'https://www.youtube.com/watch?v=FjYzudbOzlY',
    synopsis: 'Red and Silver take on the chaos of parenthood while working together to save the world.',
    durationMinutes: 90,
    director: 'John Rice',
    cast: ['Jason Sudeikis', 'Rachel Bloom', 'Josh Gad', 'Keke Palmer'],
    releaseDate: new Date('2026-12-23T00:00:00.000Z'),
    ageClassification: 'G',
    language: 'English',
    status: 'COMING_SOON',
    isFeatured: false,
    genreSlugs: ['animation', 'comedy', 'family'],
  },
  {
    title: 'The Beekeeper 2',
    slug: 'the-beekeeper-2',
    posterUrl: 'https://images.fandango.com/ImageRenderer/820/0/redesign/static/img/default_poster.png/0/images/masterrepository/fandango/248219/BK2_KEY_Press_1Sht_2765x4096_825_F1.jpg',
    backdropUrl: 'https://img.youtube.com/vi/5HK3wimDxBI/maxresdefault.jpg',
    trailerUrl: 'https://www.youtube.com/watch?v=5HK3wimDxBI',
    synopsis: 'Adam Clay is pulled back into the fight when a rogue Beekeeper organisation sets its sights on controlling the government.',
    durationMinutes: 117,
    director: 'Timo Tjahjanto',
    cast: ['Jason Statham', 'Jeremy Irons', 'Pom Klementieff', 'Adam Copeland', 'Jemma Redgrave'],
    releaseDate: new Date('2027-01-15T00:00:00.000Z'),
    ageClassification: 'R',
    language: 'English',
    status: 'COMING_SOON',
    isFeatured: true,
    genreSlugs: ['action'],
  },
  {
    title: 'Children of Blood and Bone',
    slug: 'children-of-blood-and-bone',
    posterUrl: 'https://www.impawards.com/2027/posters/children_of_blood_and_bone_ver1.jpg',
    backdropUrl: 'https://img.youtube.com/vi/HnWvg90lQt8/maxresdefault.jpg',
    trailerUrl: 'https://www.youtube.com/watch?v=HnWvg90lQt8',
    synopsis: 'Zélie and her allies fight to restore magic to Orïsha after a ruthless king orders the eradication of the maji.',
    durationMinutes: 146,
    director: 'Gina Prince-Bythewood',
    cast: ['Thuso Mbedu', 'Damson Idris', 'Amandla Stenberg', 'Tosin Cole', 'Viola Davis', 'Idris Elba'],
    releaseDate: new Date('2027-01-15T00:00:00.000Z'),
    ageClassification: '12A',
    language: 'English',
    status: 'COMING_SOON',
    isFeatured: true,
    genreSlugs: ['adventure', 'fantasy'],
  },
] as const;

const fictionalDemoSlugs = [
  'midnight-on-the-mainland',
  'the-last-lantern',
  'tomorrows-tide',
  'a-sunday-in-surulere',
  'the-quiet-room',
] as const;

function buildFormulatedShowtimeFixtures(now: Date): Array<{ branchCode: string; movieSlug: string; startsAt: Date }> {
  const fixtures: Array<{ branchCode: string; movieSlug: string; startsAt: Date }> = [];
  const branches = ['LAGOS001', 'ABUJA001'];
  const nowShowingSlugs = seedMovies.filter((movie) => movie.status === 'NOW_SHOWING').map((movie) => movie.slug);
  const sessionHours = [9, 13, 17, 21];

  for (let dayOffset = 0; dayOffset < 3; dayOffset += 1) {
    for (let hourIndex = 0; hourIndex < sessionHours.length; hourIndex += 1) {
      const startsAt = new Date(now);
      startsAt.setDate(startsAt.getDate() + dayOffset);
      startsAt.setHours(sessionHours[hourIndex], 0, 0, 0);
      if (startsAt.getTime() <= now.getTime() + 30 * 60_000) continue;

      branches.forEach((branchCode, branchIndex) => {
        const slug = nowShowingSlugs[(dayOffset * 2 + hourIndex + branchIndex) % nowShowingSlugs.length];
        if (slug) fixtures.push({ branchCode, movieSlug: slug, startsAt });
      });
    }
  }

  return fixtures;
}

const seedScreens = [
  {
    branchCode: 'LAGOS001',
    name: 'Screen 1',
    number: 1,
    type: 'STANDARD',
    capacity: 6,
  },
  {
    branchCode: 'ABUJA001',
    name: 'Screen 1',
    number: 1,
    type: 'STANDARD',
    capacity: 6,
  },
] as const;

function buildSeedSeats() {
  const seats: Array<{
    rowLabel: string;
    seatNumber: string;
    category: 'STANDARD' | 'VIP';
    status: 'ACTIVE';
    isWheelchair: boolean;
    isBlocked: boolean;
    positionX: number;
    positionY: number;
  }> = [];

  for (const rowLabel of ['A', 'B']) {
    for (let seatNumber = 1; seatNumber <= 3; seatNumber += 1) {
      seats.push({
        rowLabel,
        seatNumber: String(seatNumber),
        category: rowLabel === 'A' ? 'VIP' : 'STANDARD',
        status: 'ACTIVE',
        isWheelchair: false,
        isBlocked: false,
        positionX: seatNumber,
        positionY: rowLabel === 'A' ? 1 : 2,
      });
    }
  }

  return seats;
}

async function seedFilmCatalogue(): Promise<Map<string, { id: string; durationMinutes: number }>> {
  const genreIds = new Map<string, string>();
  for (const genre of seedGenres) {
    const saved = await prisma.genre.upsert({
      where: { slug: genre.slug },
      update: { name: genre.name },
      create: genre,
    });
    genreIds.set(genre.slug, saved.id);
  }

  const movieIds = new Map<string, { id: string; durationMinutes: number }>();
  for (const movie of seedMovies) {
    const data = {
      title: movie.title,
      slug: movie.slug,
      synopsis: movie.synopsis,
      posterUrl: movie.posterUrl,
      backdropUrl: movie.backdropUrl,
      trailerUrl: movie.trailerUrl,
      durationMinutes: movie.durationMinutes,
      director: movie.director,
      cast: [...movie.cast] as Prisma.InputJsonValue,
      releaseDate: movie.releaseDate,
      ageClassification: movie.ageClassification,
      language: movie.language,
      status: movie.status,
      isFeatured: movie.isFeatured,
    };
    const savedMovie = await prisma.movie.upsert({
      where: { slug: movie.slug },
      update: data,
      create: data,
    });
    movieIds.set(movie.slug, { id: savedMovie.id, durationMinutes: savedMovie.durationMinutes });

    for (const genreSlug of movie.genreSlugs) {
      const genreId = genreIds.get(genreSlug);
      if (!genreId) continue;
      await prisma.movieGenre.upsert({
        where: { movieId_genreId: { movieId: savedMovie.id, genreId } },
        update: {},
        create: { movieId: savedMovie.id, genreId },
      });
    }
  }
  return movieIds;
}

async function removeFictionalDemoCatalogue(): Promise<void> {
  const oldMovies = await prisma.movie.findMany({
    where: { slug: { in: [...fictionalDemoSlugs] } },
    select: { id: true },
  });
  if (!oldMovies.length) return;

  const ids = oldMovies.map((movie) => movie.id);
  await prisma.showtime.deleteMany({ where: { movieId: { in: ids } } });
  await prisma.movie.deleteMany({ where: { id: { in: ids } } });
  console.info(`Removed ${oldMovies.length} fictional demo movies and their generated showtimes`);
}

async function seedFormulatedShowtimes(
  locationIds: Map<string, string>,
  movieIds: Map<string, { id: string; durationMinutes: number }>,
  createdById: string,
): Promise<void> {
  const now = new Date();
  for (const fixture of buildFormulatedShowtimeFixtures(now)) {
    if (fixture.startsAt <= now) continue;
    const locationId = locationIds.get(fixture.branchCode);
    const movie = movieIds.get(fixture.movieSlug);
    if (!locationId || !movie) continue;

    const screen = await prisma.screen.findFirst({
      where: { locationId, status: 'ACTIVE', deletedAt: null, activeLayoutVersionId: { not: null } },
      select: { id: true, activeLayoutVersionId: true },
    });
    if (!screen?.activeLayoutVersionId) continue;

    const existing = await prisma.showtime.findFirst({
      where: { locationId, movieId: movie.id, startsAt: fixture.startsAt },
      select: { id: true },
    });
    if (existing) continue;

    const showtime = await prisma.showtime.create({
      data: {
        movieId: movie.id,
        locationId,
        screenId: screen.id,
        layoutVersionId: screen.activeLayoutVersionId,
        startsAt: fixture.startsAt,
        endsAt: new Date(fixture.startsAt.getTime() + movie.durationMinutes * 60_000),
        bufferBeforeMinutes: 15,
        bufferAfterMinutes: 15,
        status: 'SCHEDULED',
        createdById,
      },
    });

    const seats = await prisma.seat.findMany({
      where: { screenId: screen.id, layoutVersionId: screen.activeLayoutVersionId, deletedAt: null },
      select: { id: true, category: true, status: true, isBlocked: true },
    });
    await prisma.screeningSeat.createMany({
      data: seats.map((seat) => ({
        showtimeId: showtime.id,
        seatId: seat.id,
        layoutVersionId: screen.activeLayoutVersionId!,
        state: seat.isBlocked || seat.status !== 'ACTIVE' ? 'BLOCKED' as const : 'AVAILABLE' as const,
      })),
      skipDuplicates: true,
    });

    for (const seatCategory of Array.from(new Set(seats.map((seat) => seat.category)))) {
      const price = await prisma.defaultPrice.findFirst({
        where: {
          locationId,
          seatCategory,
          effectiveFrom: { lte: now },
          OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
        },
        orderBy: { effectiveFrom: 'desc' },
      });
      if (!price) continue;
      await prisma.showtimePrice.upsert({
        where: { showtimeId_seatCategory: { showtimeId: showtime.id, seatCategory } },
        update: { amountMinor: price.amountMinor, currency: price.currency, isOverride: false },
        create: {
          showtimeId: showtime.id,
          seatCategory,
          amountMinor: price.amountMinor,
          currency: price.currency,
          isOverride: false,
        },
      });
    }
    console.info(`Seeded formulated ${fixture.movieSlug} E2E fixture at ${fixture.branchCode}`);
  }
}

async function seedCmsContent(): Promise<void> {
  const now = new Date();
  const featured = seedMovies.filter((movie) => movie.status === 'NOW_SHOWING' && movie.backdropUrl).slice(0, 3);

  for (const [index, movie] of featured.entries()) {
    const existing = await prisma.banner.findFirst({ where: { title: movie.title } });
    const data = {
      title: movie.title,
      desktopImageUrl: movie.backdropUrl!,
      mobileImageUrl: movie.posterUrl,
      linkUrl: `/movies/${movie.slug}`,
      isActive: true,
      sortOrder: index,
    };
    if (existing) {
      await prisma.banner.update({ where: { id: existing.id }, data });
    } else {
      await prisma.banner.create({ data });
    }
  }

  const pages = [
    {
      slug: 'about',
      title: 'About Heritage Cinema',
      seoTitle: 'About Heritage Cinema',
      seoDescription: 'Discover Heritage Cinema: modern screens, local stories, and a welcoming experience across Nigeria.',
      body: [
        'Heritage Cinema brings the best of local and international film to communities across Nigeria, with comfortable auditoriums, carefully curated programming, and warm hospitality.',
        'From Nollywood premieres to family favourites and major studio releases, every screening is designed to make going to the movies feel like an occasion.',
        'Explore our locations, browse what is showing now, and reserve your seats online before you arrive.',
      ] as Prisma.InputJsonValue,
    },
    {
      slug: 'contact',
      title: 'Contact Heritage Cinema',
      seoTitle: 'Contact Heritage Cinema',
      seoDescription: 'Get in touch with Heritage Cinema or find directions to our Lagos and Abuja locations.',
      body: [
        'Have a question about a booking, a screening, or hosting an event? Reach out to our team at hello@heritagecinema.ng or call your nearest Heritage Cinema location.',
        'Our Lagos and Abuja cinema pages include addresses, phone numbers, and directions to help you plan your visit.',
      ] as Prisma.InputJsonValue,
    },
  ];

  for (const page of pages) {
    await prisma.cmsPage.upsert({
      where: { slug: page.slug },
      update: { ...page, status: 'PUBLISHED', publishedAt: now },
      create: { ...page, status: 'PUBLISHED', publishedAt: now },
    });
  }

  await prisma.promotion.upsert({
    where: { code: 'HERITAGE10' },
    update: { endsAt: new Date(now.getTime() + 90 * 86_400_000), status: 'ACTIVE' },
    create: {
      code: 'HERITAGE10',
      name: 'Heritage Welcome Offer — 10% off',
      type: 'PERCENTAGE',
      value: 1000,
      currency: 'NGN',
      startsAt: new Date(now.getTime() - 86_400_000),
      endsAt: new Date(now.getTime() + 90 * 86_400_000),
      status: 'ACTIVE',
      customerEligibility: 'ALL',
      minimumAmountMinor: 0,
      priority: 10,
    },
  });
}

async function main() {
  const permissionIds = new Map<string, string>();

  for (const key of permissions) {
    const permission = await prisma.permission.upsert({
      where: { key },
      update: { description: key.replaceAll('.', ' ') },
      create: { key, description: key.replaceAll('.', ' ') },
    });
    permissionIds.set(key, permission.id);
  }

  for (const [name, keys] of Object.entries(rolePermissions)) {
    const role = await prisma.role.upsert({
      where: { name },
      update: {},
      create: { name, description: `${name.replaceAll('_', ' ').toLowerCase()} role`, isSystem: true },
    });

    for (const key of keys) {
      const permissionId = permissionIds.get(key);
      if (!permissionId) {
        continue;
      }
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId } },
        update: {},
        create: { roleId: role.id, permissionId },
      });
    }
  }

  for (const setting of settings) {
    await prisma.systemSetting.upsert({
      where: { key: setting.key },
      update: setting,
      create: setting,
    });
  }

  const adminEmail = process.env.SEED_ADMIN_EMAIL;
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword) {
    throw new Error('SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD are required for seeding');
  }

  const passwordHash = await bcrypt.hash(adminPassword, 12);
  const admin = await prisma.user.upsert({
    where: { email: adminEmail.toLowerCase() },
    update: { emailVerifiedAt: new Date() },
    create: {
      email: adminEmail.toLowerCase(),
      passwordHash,
      firstName: 'Heritage',
      lastName: 'Administrator',
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
    },
  });

  await prisma.customer.upsert({
    where: { userId: admin.id },
    update: {},
    create: {
      userId: admin.id,
      email: admin.email,
      firstName: admin.firstName,
      lastName: admin.lastName,
    },
  });

  const superAdminRole = await prisma.role.findUniqueOrThrow({ where: { name: 'SUPER_ADMIN' } });
  const existingAdminRole = await prisma.userRole.findFirst({
    where: { userId: admin.id, roleId: superAdminRole.id, locationId: null },
  });
  if (!existingAdminRole) {
    await prisma.userRole.create({ data: { userId: admin.id, roleId: superAdminRole.id } });
  }

  const locationIds = new Map<string, string>();
  const seedSeats = buildSeedSeats();

  for (const location of seedLocations) {
    const savedLocation = await prisma.location.upsert({
      where: { branchCode: location.branchCode },
      update: { ...location, operatingHours: location.operatingHours },
      create: { ...location, operatingHours: location.operatingHours },
    });
    locationIds.set(location.branchCode, savedLocation.id);

    for (const price of defaultPriceAmounts) {
      await prisma.defaultPrice.upsert({
        where: {
          locationId_seatCategory_effectiveFrom: {
            locationId: savedLocation.id,
            seatCategory: price.seatCategory,
            effectiveFrom: defaultPriceEffectiveFrom,
          },
        },
        update: {
          amountMinor: price.amountMinor,
          currency: savedLocation.currency,
          effectiveTo: null,
        },
        create: {
          locationId: savedLocation.id,
          seatCategory: price.seatCategory,
          amountMinor: price.amountMinor,
          currency: savedLocation.currency,
          effectiveFrom: defaultPriceEffectiveFrom,
        },
      });
    }

    for (const screen of seedScreens.filter((item) => item.branchCode === location.branchCode)) {
      const savedScreen = await prisma.screen.upsert({
        where: { locationId_name: { locationId: savedLocation.id, name: screen.name } },
        update: {
          number: screen.number,
          type: screen.type,
          capacity: screen.capacity,
          status: 'ACTIVE',
        },
        create: {
          locationId: savedLocation.id,
          name: screen.name,
          number: screen.number,
          type: screen.type,
          capacity: screen.capacity,
          status: 'ACTIVE',
        },
      });

      const layout = await prisma.seatLayoutVersion.upsert({
        where: { screenId_version: { screenId: savedScreen.id, version: 1 } },
        update: {},
        create: {
          screenId: savedScreen.id,
          version: 1,
          rowsCount: new Set(seedSeats.map((seat) => seat.rowLabel)).size,
          seatsCount: seedSeats.length,
          layoutData: seedSeats,
          isActive: true,
          createdById: admin.id,
        },
      });

      for (const seat of seedSeats) {
        const identifier = `${seat.rowLabel}${seat.seatNumber}`;
        await prisma.seat.upsert({
          where: {
            screenId_layoutVersionId_identifier: {
              screenId: savedScreen.id,
              layoutVersionId: layout.id,
              identifier,
            },
          },
          update: {
            category: seat.category,
            status: seat.status,
            isWheelchair: seat.isWheelchair,
            isBlocked: seat.isBlocked,
            positionX: seat.positionX,
            positionY: seat.positionY,
          },
          create: {
            screenId: savedScreen.id,
            layoutVersionId: layout.id,
            rowLabel: seat.rowLabel,
            seatNumber: seat.seatNumber,
            identifier,
            category: seat.category,
            status: seat.status,
            isWheelchair: seat.isWheelchair,
            isBlocked: seat.isBlocked,
            positionX: seat.positionX,
            positionY: seat.positionY,
          },
        });
      }

      await prisma.screen.update({
        where: { id: savedScreen.id },
        data: { activeLayoutVersionId: layout.id },
      });
    }
  }

  await removeFictionalDemoCatalogue();
  const seededMovies = await seedFilmCatalogue();
  console.info(`Seeded ${seededMovies.size} researched movies with release-month metadata`);
  await seedFormulatedShowtimes(locationIds, seededMovies, admin.id);
  await seedCmsContent();

  const managerRole = await prisma.role.findUniqueOrThrow({ where: { name: 'LOCATION_MANAGER' } });
  const staffRole = await prisma.role.findUniqueOrThrow({ where: { name: 'LOCATION_STAFF' } });
  const staffPassword = process.env.SEED_STAFF_PASSWORD ?? adminPassword;
  const staffPasswordHash = await bcrypt.hash(staffPassword, 12);
  const staffUsers = [
    {
      email: (process.env.SEED_MANAGER_EMAIL ?? 'manager.lagos@heritage.test').toLowerCase(),
      firstName: 'Lagos',
      lastName: 'Manager',
      branchCode: 'LAGOS001',
      role: managerRole,
    },
    {
      email: (process.env.SEED_STAFF_EMAIL ?? 'staff.abuja@heritage.test').toLowerCase(),
      firstName: 'Abuja',
      lastName: 'Staff',
      branchCode: 'ABUJA001',
      role: staffRole,
    },
  ];

  for (const staffUser of staffUsers) {
    const user = await prisma.user.upsert({
      where: { email: staffUser.email },
      update: { emailVerifiedAt: new Date() },
      create: {
        email: staffUser.email,
        passwordHash: staffPasswordHash,
        firstName: staffUser.firstName,
        lastName: staffUser.lastName,
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
      },
    });

    await prisma.customer.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        userId: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
      },
    });

    const locationId = locationIds.get(staffUser.branchCode);
    if (!locationId) {
      continue;
    }

    await prisma.userLocation.upsert({
      where: { userId_locationId: { userId: user.id, locationId } },
      update: { primaryRoleId: staffUser.role.id, status: 'ACTIVE' },
      create: {
        userId: user.id,
        locationId,
        primaryRoleId: staffUser.role.id,
        status: 'ACTIVE',
        assignedById: admin.id,
      },
    });

    await prisma.userRole.upsert({
      where: {
        userId_roleId_locationId: {
          userId: user.id,
          roleId: staffUser.role.id,
          locationId,
        },
      },
      update: {},
      create: {
        userId: user.id,
        roleId: staffUser.role.id,
        locationId,
        grantedById: admin.id,
      },
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
