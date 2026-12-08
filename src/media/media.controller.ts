import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { memoryStorage } from 'multer';
import { API_BEARER_AUTH_NAME } from '../common/constants/api.constants';
import { CurrentUser, Public, Roles, SkipTransform } from '../common/decorators/common.decorators';
import { MediaFolder, UserRole } from '../common/enums/domain.enums';
import { AuthenticatedUser } from '../common/interfaces/api-response.interface';
import { QueryMediaDto, UploadMediaDto } from './dto/media.dto';
import { MediaService } from './media.service';

@ApiTags('Media')
@Controller({ path: 'media', version: '1' })
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  @Post('upload')
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Téléverser une image (convertie en WebP) ou un PDF' })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 15 * 1024 * 1024 },
    }),
  )
  upload(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UploadMediaDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.mediaService.upload(file, dto.folder ?? MediaFolder.GENERAL, dto.altText, actor);
  }

  @Get()
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN, UserRole.EDITOR, UserRole.VIEWER)
  @ApiOperation({ summary: 'Lister les fichiers de la médiathèque' })
  findAll(@Query() query: QueryMediaDto) {
    return this.mediaService.findAll(query);
  }

  @Public()
  @SkipTransform()
  @Get('files/:folder/:filename')
  @ApiOperation({ summary: 'Accéder à un fichier média stocké' })
  async serveFile(
    @Param('folder') folder: string,
    @Param('filename') filename: string,
    @Res() res: Response,
  ) {
    const { stream, mimeType, contentLength } = await this.mediaService.getFileStream(
      folder,
      filename,
    );
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Content-Disposition', 'inline');
    if (contentLength !== undefined) res.setHeader('Content-Length', contentLength);
    stream.on('error', () => {
      res.destroy();
    });
    res.on('close', () => stream.destroy());
    stream.pipe(res);
  }

  @Delete(':id')
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  @ApiOperation({ summary: 'Supprimer un fichier média' })
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthenticatedUser) {
    return this.mediaService.remove(id, actor);
  }
}
