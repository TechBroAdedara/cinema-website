import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PromotionsModule } from '../promotions/promotions.module';
import { RedisModule } from '../redis/redis.module';
import { BookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';
import { AdmissionBookingsService } from './admission-bookings.service';
import { AdmissionBookingsController } from './admission-bookings.controller';

@Module({
  imports: [AuthModule, PromotionsModule, RedisModule],
  controllers: [BookingsController, AdmissionBookingsController],
  providers: [BookingsService, AdmissionBookingsService],
  exports: [BookingsService],
})
export class BookingsModule {}
