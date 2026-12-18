import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateScreenDto {
  @ApiProperty({ example: 'Screen 1' })
  name!: string;

  @ApiProperty({ example: 1 })
  number!: number;

  @ApiPropertyOptional({ enum: ['STANDARD', 'IMAX', 'VIP', 'RECLINER', 'PRIVATE'] })
  type?: 'STANDARD' | 'IMAX' | 'VIP' | 'RECLINER' | 'PRIVATE';

  @ApiPropertyOptional({ example: 'Main auditorium' })
  description?: string;

  @ApiProperty({ example: 120 })
  capacity!: number;

  @ApiPropertyOptional({ enum: ['ACTIVE', 'INACTIVE', 'MAINTENANCE'] })
  status?: 'ACTIVE' | 'INACTIVE' | 'MAINTENANCE';
}

export class UpdateScreenDto {
  @ApiPropertyOptional({ example: 'Screen 1' })
  name?: string;

  @ApiPropertyOptional({ example: 1 })
  number?: number;

  @ApiPropertyOptional({ enum: ['STANDARD', 'IMAX', 'VIP', 'RECLINER', 'PRIVATE'] })
  type?: 'STANDARD' | 'IMAX' | 'VIP' | 'RECLINER' | 'PRIVATE';

  @ApiPropertyOptional({ example: 'Main auditorium' })
  description?: string;

  @ApiPropertyOptional({ example: 120 })
  capacity?: number;

  @ApiPropertyOptional({ enum: ['ACTIVE', 'INACTIVE', 'MAINTENANCE'] })
  status?: 'ACTIVE' | 'INACTIVE' | 'MAINTENANCE';
}

export class ScreenStatusDto {
  @ApiProperty({ enum: ['ACTIVE', 'INACTIVE', 'MAINTENANCE'], example: 'INACTIVE' })
  status!: 'ACTIVE' | 'INACTIVE' | 'MAINTENANCE';
}
