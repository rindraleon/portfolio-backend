import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

class HeroStatDto {
  @IsString()
  value: string;

  @IsString()
  label: string;
}

class ServiceItemDto {
  @IsString()
  num: string;

  @IsString()
  name: string;

  @IsString()
  description: string;
}

class ProcessStepDto {
  @IsString()
  num: string;

  @IsString()
  title: string;

  @IsString()
  description: string;
}

class TestimonialDto {
  @IsString()
  quote: string;

  @IsString()
  author: string;

  @IsString()
  role: string;

  @IsOptional()
  @IsString()
  avatarUrl?: string;
}

class HighlightDto {
  @IsString()
  title: string;

  @IsString()
  category: string;
}

export class UpdateProfileDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(140)
  fullName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(180)
  headline?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  heroTagline?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  bio?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  secondaryBio?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  avatarUrl?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  heroBackgroundUrl?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  phone?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(140)
  location?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  availabilityText?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  cvUrl?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(220)
  cvFilename?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  githubUrl?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  linkedinUrl?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  twitterUrl?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  websiteUrl?: string | null;

  @ApiPropertyOptional({ type: [HeroStatDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => HeroStatDto)
  heroStats?: HeroStatDto[];

  @ApiPropertyOptional({ type: [ServiceItemDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ServiceItemDto)
  services?: ServiceItemDto[];

  @ApiPropertyOptional({ type: [ProcessStepDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProcessStepDto)
  processSteps?: ProcessStepDto[];

  @ApiPropertyOptional({ type: [TestimonialDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TestimonialDto)
  testimonials?: TestimonialDto[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  clients?: string[];

  @ApiPropertyOptional({ type: [HighlightDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => HighlightDto)
  highlights?: HighlightDto[];
}
