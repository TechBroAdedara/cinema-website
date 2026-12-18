import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AssignUserLocationDto {
  @ApiProperty()
  userId!: string;

  @ApiProperty()
  locationId!: string;

  @ApiProperty()
  primaryRoleId!: string;
}

export class GrantRoleDto {
  @ApiProperty()
  userId!: string;

  @ApiProperty()
  roleId!: string;

  @ApiPropertyOptional({ nullable: true })
  locationId?: string | null;
}

export class PermissionOverrideDto {
  @ApiProperty()
  userId!: string;

  @ApiProperty()
  permissionId!: string;

  @ApiPropertyOptional({ nullable: true })
  locationId?: string | null;

  @ApiProperty({ enum: ['GRANT', 'DENY'] })
  effect!: 'GRANT' | 'DENY';

  @ApiPropertyOptional()
  reason?: string;
}
