import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { BookingsModule } from '../bookings/bookings.module';
import { TicketsService } from '../tickets/tickets.service';
import { TicketTokenService } from '../tickets/ticket-token.service';
import { TicketsController } from '../tickets/tickets.controller';
import { PaystackAdapter } from './paystack.adapter';
import { PaymentProvider } from './payment-provider';
import { NotificationOutboxService } from './notification-outbox.service';
import { PaymentReconciliationService } from './payment-reconciliation.service';
import { RefundsService } from './refunds.service';
import { AdminRefundsController, RefundRequestController } from './refunds.controller';
import { PaymentConfirmationService } from './payment-confirmation.service';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';

@Module({
  imports: [AuthModule, BookingsModule],
  controllers: [PaymentsController, TicketsController, AdminRefundsController, RefundRequestController],
  providers: [PaystackAdapter, { provide: PaymentProvider, useExisting: PaystackAdapter }, PaymentConfirmationService, PaymentsService, TicketTokenService, TicketsService, NotificationOutboxService, RefundsService, PaymentReconciliationService],
  exports: [PaymentsService, PaymentConfirmationService, PaymentProvider, TicketTokenService, TicketsService],
})
export class PaymentsModule {}
