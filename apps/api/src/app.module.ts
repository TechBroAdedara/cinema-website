import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EmailModule } from './notifications/email.module';
import { AdminModule } from './admin/admin.module';
import { AuthModule } from './auth/auth.module';
import { BannersModule } from './banners/banners.module';
import { BookingsModule } from './bookings/bookings.module';
import { CmsModule } from './cms/cms.module';
import { ConcessionsModule } from './concessions/concessions.module';
import { CartsModule } from './carts/carts.module';
import { DatabaseModule } from './database/database.module';
import { MediaModule } from './media/media.module';
import { MoviesModule } from './movies/movies.module';
import { PaymentsModule } from './payments/payments.module';
import { HealthModule } from './health/health.module';
import { LocationsModule } from './locations/locations.module';
import { PromotionsModule } from './promotions/promotions.module';
import { RedisModule } from './redis/redis.module';
import { ScreensModule } from './screens/screens.module';
import { SeatsModule } from './seats/seats.module';
import { ShowtimesModule } from './showtimes/showtimes.module';
import { UsersModule } from './users/users.module';
import { configuration, envFilePaths } from './config/configuration';
import { WebhooksModule } from './webhooks/webhooks.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      envFilePath: envFilePaths(),
      load: [configuration],
    }),
    DatabaseModule,
    EmailModule,
    RedisModule,
    UsersModule,
    AuthModule,
    HealthModule,
    LocationsModule,
    ScreensModule,
    SeatsModule,
    ShowtimesModule,
    AdminModule,
    MoviesModule,
    MediaModule,
    BannersModule,
    BookingsModule,
    PaymentsModule,
    CmsModule,
    ConcessionsModule,
    CartsModule,
    PromotionsModule,
    WebhooksModule,
  ],
})
export class AppModule {}
