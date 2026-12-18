import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateLocationDto {
  @ApiProperty({ example: 'Heritage Lagos' })
  name!: string;

  @ApiProperty({ example: 'LAGOS001' })
  branchCode!: string;

  @ApiPropertyOptional({ example: 'Main island cinema' })
  description?: string;

  @ApiProperty({ example: '1 Heritage Way' })
  streetAddress!: string;

  @ApiProperty({ example: 'Lagos' })
  city!: string;

  @ApiProperty({ example: 'Lagos' })
  state!: string;

  @ApiPropertyOptional({ example: 'Nigeria' })
  country?: string;

  @ApiPropertyOptional({ example: '100001' })
  postalCode?: string;

  @ApiProperty({ example: '+2348012345678' })
  phone!: string;

  @ApiProperty({ example: 'lagos@heritage.local' })
  email!: string;

  @ApiPropertyOptional({ example: 'Africa/Lagos' })
  timezone?: string;

  @ApiPropertyOptional({ example: 'NGN' })
  currency?: string;

  @ApiPropertyOptional({ example: {} })
  operatingHours?: Record<string, unknown>;

  @ApiPropertyOptional({ example: 6.5244 })
  latitude?: number;

  @ApiPropertyOptional({ example: 3.3792 })
  longitude?: number;
}

export class UpdateLocationDto {
  @ApiPropertyOptional({ example: 'Heritage Lagos Central' })
  name?: string;

  @ApiPropertyOptional({ example: 'LAGOS001' })
  branchCode?: string;

  @ApiPropertyOptional({ example: 'Main island cinema' })
  description?: string;

  @ApiPropertyOptional({ example: '1 Heritage Way' })
  streetAddress?: string;

  @ApiPropertyOptional({ example: 'Lagos' })
  city?: string;

  @ApiPropertyOptional({ example: 'Lagos' })
  state?: string;

  @ApiPropertyOptional({ example: 'Nigeria' })
  country?: string;

  @ApiPropertyOptional({ example: '100001' })
  postalCode?: string;

  @ApiPropertyOptional({ example: '+2348012345678' })
  phone?: string;

  @ApiPropertyOptional({ example: 'lagos@heritage.local' })
  email?: string;

  @ApiPropertyOptional({ example: 'Africa/Lagos' })
  timezone?: string;

  @ApiPropertyOptional({ example: 'NGN' })
  currency?: string;

  @ApiPropertyOptional({ example: {} })
  operatingHours?: Record<string, unknown>;

  @ApiPropertyOptional({ example: 6.5244 })
  latitude?: number;

  @ApiPropertyOptional({ example: 3.3792 })
  longitude?: number;
}

export class LocationStatusDto {
  @ApiProperty({ enum: ['ACTIVE', 'INACTIVE', 'MAINTENANCE'], example: 'INACTIVE' })
  status!: 'ACTIVE' | 'INACTIVE' | 'MAINTENANCE';
}
