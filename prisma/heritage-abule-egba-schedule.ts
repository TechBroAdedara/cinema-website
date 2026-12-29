// Transcribed from Heritage Cinemas' schedule posted on 26 December 2026.
export const abuleEgbaSchedule = {
  source: 'https://www.instagram.com/heritage_cinemas/p/DhZ6YHuCNPJ/?hl=en',
  locationName: 'Heritage Cinemas Abule-Egba',
  address: '117a, Lagos-Abeokuta Expressway, U-Turn, Abule-Egba, Lagos',
  timezone: 'Africa/Lagos',
  currency: 'NGN',
  ticketAmountMinor: 900000,
  ticketNote: '₦9,000 + drinks',
  dates: ['2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31'],
  movies: [
    {
      slug: 'the-four-no-one-fights-alone', title: 'The Four: No One Fights Alone', durationMinutes: 120,
      times: [['12:00', '14:15', '18:40'], ['12:00', '16:30', '18:50'], ['12:00', '16:30', '18:50'],
        ['12:00', '16:30', '18:50'], ['12:00', '16:30', '18:50'], ['12:00', '16:30', '18:50'], ['12:00', '16:30', '18:50']],
    },
    {
      slug: 'avengers-doomsday', title: 'Avengers: Doomsday', durationMinutes: 120,
      times: [['16:15'], ['14:15'], ['14:15'], ['14:15'], ['14:15'], ['14:15'], ['14:15']],
    },
    {
      slug: 'bestie', title: 'Bestie', durationMinutes: 120,
      times: [['12:00', '14:10'], ['14:00', '16:10'], ['14:00', '16:10'],
        ['14:00', '16:10'], ['14:00', '16:10'], ['14:00', '16:10'], ['14:00', '16:10']],
    },
    {
      slug: 'the-secret-lives-of-baba-segis-wives', title: "The Secret Lives of Baba Segi's Wives", durationMinutes: 120,
      times: [['16:15', '18:15'], ['12:00', '18:10'], ['12:00', '18:10'],
        ['12:00', '18:10'], ['12:00', '18:10'], ['12:00', '18:10'], ['12:00', '18:10']],
    },
  ],
} as const;
