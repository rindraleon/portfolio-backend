import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { ContentStatus, EducationType } from '../../common/enums/domain.enums';

export class CreateEducationDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  title: string;

  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  institution: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(140)
  location?: string;

  @ApiPropertyOptional({ enum: EducationType, default: EducationType.EDUCATION })
  @IsOptional()
  @IsEnum(EducationType)
  type?: EducationType;

  @ApiProperty({ example: '2021' })
  @IsString()
  @MaxLength(30)
  startDate: string;

  @ApiPropertyOptional({ example: '2024' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  endDate?: string | null;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isCurrent?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  credentialId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  credentialUrl?: string;

  @ApiPropertyOptional({ enum: ContentStatus, default: ContentStatus.PUBLISHED })
  @IsOptional()
  @IsEnum(ContentStatus)
  status?: ContentStatus;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  displayOrder?: number;
}

export class UpdateEducationDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  title?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(180)
  institution?: string;

  @IsOptional()
  @IsString()
  @MaxLength(140)
  location?: string | null;

  @IsOptional()
  @IsEnum(EducationType)
  type?: EducationType;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  startDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  endDate?: string | null;

  @IsOptional()
  @IsBoolean()
  isCurrent?: boolean;

  @IsOptional()
  @IsString()
  description?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  credentialId?: string | null;

  @IsOptional()
  @IsString()
  credentialUrl?: string | null;

  @IsOptional()
  @IsEnum(ContentStatus)
  status?: ContentStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  displayOrder?: number;
}
