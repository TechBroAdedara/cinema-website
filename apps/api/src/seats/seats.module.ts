import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ScreensModule } from '../screens/screens.module';
import { SeatsController } from './seats.controller';
import { SeatsService } from './seats.service';

@Module({
  imports: [AuthModule, ScreensModule],
  controllers: [SeatsController],
  providers: [SeatsService],
  exports: [SeatsService],
})
export class SeatsModule {}
