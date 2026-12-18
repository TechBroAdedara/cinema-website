import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard, OptionalJwtAuthGuard } from './jwt-auth.guard';
import { PermissionGuard } from './permission.guard';
import { LocationScopeGuard } from './location-scope.guard';

@Module({
  imports: [UsersModule],
  controllers: [AuthController],
  providers: [AuthService, JwtAuthGuard, OptionalJwtAuthGuard, PermissionGuard, LocationScopeGuard],
  exports: [AuthService, JwtAuthGuard, OptionalJwtAuthGuard, PermissionGuard, LocationScopeGuard],
})
export class AuthModule {}
