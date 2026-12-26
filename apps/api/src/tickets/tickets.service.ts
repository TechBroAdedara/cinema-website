import { ConflictException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { TicketTokenService } from './ticket-token.service';

@Injectable()
export class TicketsService {
  constructor(private readonly prisma: PrismaService, private readonly tokens: TicketTokenService) {}

  decorate<T extends { tokenNonce?: string | null }>(ticket: T): T & { qrToken: string | null } {
    return { ...ticket, qrToken: ticket.tokenNonce ? this.tokens.issue(ticket.tokenNonce) : null };
  }

  async listForBooking(bookingId: string) {
    const tickets = await this.prisma.ticket.findMany({
      where: { bookingId },
      include: { booking: {
        include: { showtime: { include: { movie: true, location: true, screen: true } } },
      } },
      orderBy: { createdAt: 'asc' },
    });
    return tickets.map((ticket) => this.decorate(ticket));
  }

  async use(tokenOrReference: string, locationId: string) {
    const nonce = this.tokens.verify(tokenOrReference);
    if (this.tokens.isSignedTokenFormat(tokenOrReference) && !nonce) {
      throw new UnauthorizedException('Invalid ticket QR signature');
    }

    return this.prisma.$transaction(async (tx) => {
      const ticket = nonce
        ? await tx.ticket.findFirst({ where: { tokenNonce: nonce, booking: { showtime: { locationId } } } })
        : await tx.ticket.findFirst({ where: { reference: tokenOrReference, booking: { showtime: { locationId } } } });
      if (!ticket) throw new NotFoundException('Ticket not found at this location');
      const changed = await tx.ticket.updateMany({
        where: { id: ticket.id, status: 'VALID' },
        data: { status: 'USED', usedAt: new Date() },
      });
      if (!changed.count) throw new ConflictException('Ticket is no longer valid');
      return tx.ticket.findUniqueOrThrow({ where: { id: ticket.id } });
    });
  }
}
