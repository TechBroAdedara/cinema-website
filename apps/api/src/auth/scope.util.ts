import type { AuthenticatedUser } from '@cinema/shared-types';
import type { LocationScopeSource } from '../common/location-scope.decorator';
import type { PrismaService } from '../database/prisma.service';

export interface ScopeRequest {
  user?: AuthenticatedUser;
  params?: Record<string, string | undefined>;
  body?: Record<string, unknown>;
  query?: Record<string, unknown>;
}

function stringValue(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

export async function resolveLocationId(
  request: ScopeRequest,
  prisma: PrismaService,
  source: LocationScopeSource | undefined,
): Promise<string | undefined> {
  if (!source) {
    return undefined;
  }

  const params = request.params ?? {};
  const body = request.body ?? {};
  const query = request.query ?? {};

  if (source === 'params.location') {
    return stringValue(params.id);
  }
  if (source === 'params.locationId') {
    return stringValue(params.locationId);
  }
  if (source === 'body.locationId') {
    return stringValue(body.locationId);
  }
  if (source === 'query.locationId') {
    return stringValue(query.locationId);
  }

  if (source === 'params.screen' || source === 'params.screenId') {
    const screenId = stringValue(source === 'params.screen' ? params.id : params.screenId);
    if (!screenId) {
      return undefined;
    }
    const screen = await prisma.screen.findUnique({
      where: { id: screenId },
      select: { locationId: true },
    });
    return screen?.locationId;
  }

  if (source === 'params.banner') {
    const bannerId = stringValue(params.id);
    if (!bannerId) {
      return undefined;
    }
    const banner = await prisma.banner.findUnique({
      where: { id: bannerId },
      select: { locationId: true },
    });
    return banner?.locationId ?? undefined;
  }

  if (source === 'params.showtime') {
    const showtimeId = stringValue(params.id);
    if (!showtimeId) {
      return undefined;
    }
    const showtime = await prisma.showtime.findUnique({
      where: { id: showtimeId },
      select: { locationId: true },
    });
    return showtime?.locationId;
  }

  if (source === 'params.layoutId') {
    const layoutId = stringValue(params.layoutId);
    if (!layoutId) {
      return undefined;
    }
    const layout = await prisma.seatLayoutVersion.findUnique({
      where: { id: layoutId },
      select: { screen: { select: { locationId: true } } },
    });
    return layout?.screen.locationId;
  }

  const seatId = stringValue(params.id);
  if (!seatId) {
    return undefined;
  }
  const seat = await prisma.seat.findUnique({
    where: { id: seatId },
    select: { screen: { select: { locationId: true } } },
  });
  return seat?.screen.locationId;
}
