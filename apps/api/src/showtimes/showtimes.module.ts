import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PublicShowtimesController, ShowtimesController } from './showtimes.controller';
import { ShowtimesService } from './showtimes.service';

@Module({
  imports: [AuthModule],
  controllers: [ShowtimesController, PublicShowtimesController],
  providers: [ShowtimesService],
  exports: [ShowtimesService],
})
export class ShowtimesModule {}
