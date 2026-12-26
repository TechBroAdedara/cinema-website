import type { Field, Resource } from './admin-resource';

const text = (key: string, label: string, required = false): Field => ({ key, label, required });
const select = (key: string, label: string, values: string[], initial = values[0]): Field => ({
  key, label, type: 'select', required: true, initial, options: values.map((value) => ({ value, label: value })),
});
const number = (key: string, label: string, initial?: number): Field => ({ key, label, type: 'number', required: true, initial });
const json = (key: string, label: string, initial: unknown): Field => ({ key, label, type: 'json', initial: JSON.stringify(initial, null, 2) });
const date = (key: string, label: string, required = true): Field => ({ key, label, type: 'datetime', required });
const bool = (key: string, label: string, initial = false): Field => ({ key, label, type: 'boolean', initial });

export const resources: Record<string, Resource> = {
  locations: {
    title: 'Locations', path: '/locations', permission: 'locations', nameKey: 'name', deletable: true, statusPath: 'PATCH',
    fields: [text('name', 'Cinema name', true), text('branchCode', 'Branch code', true),
      { key: 'description', label: 'Description', type: 'textarea' }, text('streetAddress', 'Street address', true),
      text('city', 'City', true), text('state', 'State', true), { ...text('country', 'Country', true), initial: 'Nigeria' },
      text('postalCode', 'Postal code'), text('phone', 'Phone', true), text('email', 'Email', true),
      { ...text('timezone', 'Timezone', true), initial: 'Africa/Lagos' }, { ...text('currency', 'Currency', true), initial: 'NGN' },
      json('operatingHours', 'Operating hours', {}), select('status', 'Status', ['ACTIVE', 'INACTIVE', 'MAINTENANCE'])],
  },
  movies: {
    title: 'Movies', path: '/movies', permission: 'movies', nameKey: 'title', deletable: true,
    fields: [text('title', 'Title', true), text('slug', 'URL slug'), { key: 'synopsis', label: 'Synopsis', type: 'textarea', required: true },
      number('durationMinutes', 'Duration in minutes'), { key: 'posterUrl', label: 'Poster image', type: 'image' }, { key: 'backdropUrl', label: 'Backdrop image', type: 'image' },
      text('trailerUrl', 'Trailer URL'), text('director', 'Director'), json('cast', 'Cast names', []),
      { key: 'genreIds', label: 'Genres', type: 'multi', source: '/genres', initial: [] },
      text('releaseDate', 'Release date (YYYY-MM-DD)'), text('ageClassification', 'Age classification'),
      { ...text('language', 'Language', true), initial: 'EN' }, select('status', 'Status', ['DRAFT', 'COMING_SOON', 'NOW_SHOWING', 'ARCHIVED']), bool('isFeatured', 'Featured')],
  },
  genres: {
    title: 'Genres', path: '/genres', permission: 'genres', managePermission: 'genres.manage', nameKey: 'name', deletable: true,
    fields: [text('name', 'Name', true), text('slug', 'URL slug'), { key: 'description', label: 'Description', type: 'textarea' }],
  },
  screens: {
    title: 'Screens', path: '/screens', createPath: '/locations/:locationId/screens', permission: 'screens',
    nameKey: 'name', locationScoped: true, deletable: true,
    fields: [{ key: 'locationId', label: 'Cinema', type: 'select', source: 'locations', required: true },
      text('name', 'Room name', true), number('number', 'Room number'), number('capacity', 'Admission capacity'),
      select('type', 'Room type', ['STANDARD', 'IMAX', 'VIP', 'RECLINER', 'PRIVATE']),
      { key: 'description', label: 'Description', type: 'textarea' }, select('status', 'Status', ['ACTIVE', 'INACTIVE', 'MAINTENANCE'])],
  },
  showtimes: {
    title: 'Showtimes', path: '/showtimes', permission: 'showtimes', nameKey: 'id', locationScoped: true, deletable: true,
    fields: [{ key: 'movieId', label: 'Movie', type: 'select', source: '/movies', required: true },
      { key: 'locationId', label: 'Cinema', type: 'select', source: 'locations', required: true },
      { key: 'screenId', label: 'Room', type: 'select', source: '/screens', required: true },
      date('startsAt', 'Start time'), { key: 'prices', label: 'Ticket price (minor currency units)', type: 'price', required: true, initial: 500000 }],
  },
  banners: {
    title: 'Banners', path: '/banners', permission: 'cms', managePermission: 'cms.manage', nameKey: 'title', deletable: true,
    fields: [text('title', 'Title', true), { key: 'desktopImageUrl', label: 'Desktop image', type: 'image', required: true },
      { key: 'mobileImageUrl', label: 'Mobile image', type: 'image' }, text('linkUrl', 'Link URL'),
      { key: 'locationId', label: 'Cinema', type: 'select', source: 'locations' },
      date('startsAt', 'Starts at', false), date('endsAt', 'Ends at', false), bool('isActive', 'Active'), number('sortOrder', 'Display order', 0)],
  },
  cms: {
    title: 'Content pages', path: '/cms/pages', permission: 'cms', managePermission: 'cms.manage', nameKey: 'title', deletable: true,
    fields: [text('title', 'Title', true), text('slug', 'URL slug', true), json('body', 'Content blocks', []),
      select('status', 'Status', ['DRAFT', 'PUBLISHED']), text('seoTitle', 'SEO title'), text('seoDescription', 'SEO description')],
  },
  promotions: {
    title: 'Promotions', path: '/promotions', permission: 'promotions', nameKey: 'name', deletable: true,
    fields: [text('name', 'Name', true), text('code', 'Promotion code'), select('type', 'Discount type', ['PERCENTAGE', 'FIXED']),
      number('value', 'Value (basis points or minor units)'), { ...text('currency', 'Currency', true), initial: 'NGN' },
      date('startsAt', 'Starts at'), date('endsAt', 'Ends at'), number('minimumAmountMinor', 'Minimum amount', 0),
      { key: 'usageLimit', label: 'Usage limit', type: 'number' },
      select('customerEligibility', 'Eligibility', ['ALL', 'REGISTERED', 'GUEST']),
      select('status', 'Status', ['DRAFT', 'ACTIVE', 'INACTIVE', 'EXPIRED', 'ARCHIVED']), bool('stackable', 'Stackable'),
      { key: 'locationIds', label: 'Cinemas (empty for all)', type: 'multi', source: 'locations', initial: [] },
      { key: 'movieIds', label: 'Movies (empty for all)', type: 'multi', source: '/movies', initial: [] },
      { key: 'showtimeIds', label: 'Showtimes (empty for all)', type: 'multi', source: '/showtimes', initial: [] }],
  },
};
