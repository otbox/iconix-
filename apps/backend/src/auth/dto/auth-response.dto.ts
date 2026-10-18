import { ApiProperty } from '@nestjs/swagger';

export class UserProfileDto {
  @ApiProperty({ example: 'Sergio' })
  name!: string;

  @ApiProperty({ example: 'Administrador' })
  role!: string;
}

export class AuthResponseDto {
  @ApiProperty({
    description:
      'JWT de 15 minutos, enviado em Authorization: Bearer nas rotas protegidas.',
  })
  accessToken!: string;

  @ApiProperty({ type: UserProfileDto })
  user!: UserProfileDto;
}
