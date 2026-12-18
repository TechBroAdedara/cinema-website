import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { PermissionGuard } from './permission.guard';
import { LocationScopeGuard } from './location-scope.guard';

@Module({
  imports: [UsersModule],
  controllers: [AuthController],
  providers: [AuthService, JwtAuthGuard, PermissionGuard, LocationScopeGuard],
  exports: [AuthService, JwtAuthGuard, PermissionGuard, LocationScopeGuard],
})
export class AuthModule {}
