import {
  Body,
  Controller,
  Delete,
  Get,
  Patch,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import { API_BEARER_AUTH_NAME } from '../common/constants/api.constants';
import { CurrentUser, Public, Roles } from '../common/decorators/common.decorators';
import { UserRole } from '../common/enums/domain.enums';
import { AuthenticatedUser } from '../common/interfaces/api-response.interface';
import { UpdateProfileDto } from './dto/profile.dto';
import { ProfileService } from './profile.service';

@ApiTags('Profile')
@Controller({ path: 'profile', version: '1' })
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Récupérer le profil public, services, méthode, témoignages et CV' })
  getProfile() {
    return this.profileService.getProfile();
  }

  @Patch()
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  @ApiOperation({ summary: 'Mettre à jour le profil personnel' })
  updateProfile(@Body() dto: UpdateProfileDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.profileService.updateProfile(dto, actor);
  }

  @Post('cv')
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Téléverser un nouveau CV PDF' })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  uploadCv(@UploadedFile() file: Express.Multer.File, @CurrentUser() actor: AuthenticatedUser) {
    return this.profileService.uploadCv(file, actor);
  }

  @Delete('cv')
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Supprimer le CV actif' })
  deleteCv(@CurrentUser() actor: AuthenticatedUser) {
    return this.profileService.deleteCv(actor);
  }
}
