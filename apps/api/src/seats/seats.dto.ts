import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SeatDefinitionDto {
  @ApiProperty({ example: 'A' })
  rowLabel!: string;

  @ApiProperty({ example: '1' })
  seatNumber!: string;

  @ApiPropertyOptional({ enum: ['STANDARD', 'VIP', 'PREMIUM', 'COUPLE'] })
  category?: 'STANDARD' | 'VIP' | 'PREMIUM' | 'COUPLE';

  @ApiPropertyOptional({ enum: ['ACTIVE', 'UNAVAILABLE', 'BLOCKED'] })
  status?: 'ACTIVE' | 'UNAVAILABLE' | 'BLOCKED';

  @ApiPropertyOptional({ example: false })
  isWheelchair?: boolean;

  @ApiPropertyOptional({ example: false })
  isBlocked?: boolean;

  @ApiPropertyOptional({ example: 1 })
  positionX?: number;

  @ApiPropertyOptional({ example: 1 })
  positionY?: number;
}

export class CreateLayoutDto {
  @ApiProperty({ type: [SeatDefinitionDto] })
  seats!: SeatDefinitionDto[];

  @ApiPropertyOptional({ example: true })
  activate?: boolean;
}

export class UpdateSeatStatusDto {
  @ApiProperty({ enum: ['ACTIVE', 'UNAVAILABLE', 'BLOCKED'], example: 'BLOCKED' })
  status!: 'ACTIVE' | 'UNAVAILABLE' | 'BLOCKED';

  @ApiPropertyOptional({ example: true })
  isBlocked?: boolean;
}
