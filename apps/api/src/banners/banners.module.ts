import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { BannersController, PublicBannersController } from './banners.controller';
import { BannersService } from './banners.service';

@Module({
  imports: [AuthModule],
  controllers: [BannersController, PublicBannersController],
  providers: [BannersService],
  exports: [BannersService],
})
export class BannersModule {}
