import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { MediaFolder } from '../../common/enums/domain.enums';

export class UploadMediaDto {
  @ApiPropertyOptional({ enum: MediaFolder, default: MediaFolder.GENERAL })
  @IsOptional()
  @IsEnum(MediaFolder)
  folder?: MediaFolder;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  altText?: string;
}

export class QueryMediaDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: MediaFolder })
  @IsOptional()
  @IsEnum(MediaFolder)
  folder?: MediaFolder;
}
