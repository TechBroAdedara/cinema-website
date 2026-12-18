import { SetMetadata } from '@nestjs/common';

export const LOCATION_SCOPE_KEY = 'auth:locationScope';

export type LocationScopeSource =
  | 'params.location'
  | 'params.locationId'
  | 'params.screen'
  | 'params.screenId'
  | 'params.layoutId'
  | 'params.banner'
  | 'params.showtime'
  | 'params.seat'
  | 'body.locationId'
  | 'query.locationId';

export const LocationScope = (source: LocationScopeSource): ReturnType<typeof SetMetadata> =>
  SetMetadata(LOCATION_SCOPE_KEY, source);
