import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { LocationsController, PublicLocationsController } from './locations.controller';
import { LocationsService } from './locations.service';

@Module({
  imports: [AuthModule],
  controllers: [LocationsController, PublicLocationsController],
  providers: [LocationsService],
  exports: [LocationsService],
})
export class LocationsModule {}
