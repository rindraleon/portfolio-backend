import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { ContactMessageStatus } from '../../common/enums/domain.enums';

export class CreateContactMessageDto {
  @ApiProperty({ example: 'Jean Rakoto' })
  @IsString()
  @MinLength(2)
  @MaxLength(140)
  name: string;

  @ApiProperty({ example: 'jean@entreprise.mg' })
  @IsEmail()
  email: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  company?: string;

  @ApiProperty({ example: 'Refonte d’une application web' })
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  subject: string;

  @ApiProperty({ example: 'Bonjour Rindra, nous souhaitons discuter d’un projet...' })
  @IsString()
  @MinLength(10)
  @MaxLength(5000)
  message: string;

  @ApiPropertyOptional({ description: 'Champ honeypot anti-spam (doit rester vide)' })
  @IsOptional()
  @IsString()
  website?: string;
}

export class QueryContactMessagesDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ContactMessageStatus })
  @IsOptional()
  @IsEnum(ContactMessageStatus)
  status?: ContactMessageStatus;
}

export class UpdateContactStatusDto {
  @ApiProperty({ enum: ContactMessageStatus })
  @IsEnum(ContactMessageStatus)
  status: ContactMessageStatus;
}

export class ReplyContactMessageDto {
  @ApiProperty()
  @IsString()
  @MinLength(3)
  @MaxLength(5000)
  replyContent: string;
}
