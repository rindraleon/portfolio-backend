import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { ContentStatus } from '../../common/enums/domain.enums';

export class CreateExperienceDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  role: string;

  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  company: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  companyUrl?: string;

  @ApiPropertyOptional({ default: 'Madagascar' })
  @IsOptional()
  @IsString()
  @MaxLength(140)
  location?: string;

  @ApiPropertyOptional({ default: 'Temps plein' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  employmentType?: string;

  @ApiProperty({ example: '2024-01' })
  @IsString()
  @MaxLength(30)
  startDate: string;

  @ApiPropertyOptional({ example: '2026-06' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  endDate?: string | null;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isCurrent?: boolean;

  @ApiProperty()
  @IsString()
  @MinLength(5)
  summary: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  highlights?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  technologies?: string[];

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

export class UpdateExperienceDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  role?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  company?: string;

  @IsOptional()
  @IsString()
  companyUrl?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(140)
  location?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  employmentType?: string;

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
  summary?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  highlights?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  technologies?: string[];

  @IsOptional()
  @IsEnum(ContentStatus)
  status?: ContentStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  displayOrder?: number;
}
