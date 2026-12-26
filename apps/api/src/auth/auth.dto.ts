import { ApiProperty } from '@nestjs/swagger';

export class EmailVerificationRequestDto {
  @ApiProperty({ example: 'customer@example.com' })
  email!: string;
}

export class RegisterDto {
  @ApiProperty({ example: 'customer@example.com' })
  email!: string;

  @ApiProperty({ example: 'StrongPassword123!' })
  password!: string;

  @ApiProperty({ example: 'Ada' })
  firstName!: string;

  @ApiProperty({ example: 'Okafor' })
  lastName!: string;

  @ApiProperty({ required: false, example: '+2348012345678' })
  phone?: string;

  @ApiProperty({ example: '123456' })
  verificationCode!: string;
}

export class LoginDto {
  @ApiProperty({ example: 'customer@example.com' })
  email!: string;

  @ApiProperty({ example: 'StrongPassword123!' })
  password!: string;
}

export class ForgotPasswordDto {
  @ApiProperty({ example: 'customer@example.com' })
  email!: string;
}

export class ResetPasswordDto {
  @ApiProperty()
  token!: string;

  @ApiProperty({ example: 'NewStrongPassword123!' })
  password!: string;
}
