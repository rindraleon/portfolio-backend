import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { API_BEARER_AUTH_NAME } from '../common/constants/api.constants';
import { CurrentUser, Public, Roles } from '../common/decorators/common.decorators';
import { UserRole } from '../common/enums/domain.enums';
import { AuthenticatedUser } from '../common/interfaces/api-response.interface';
import { UpdateSettingsDto } from './dto/settings.dto';
import { SettingsService } from './settings.service';

@ApiTags('Settings & SEO')
@Controller({ path: 'settings', version: '1' })
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Public()
  @Get('public')
  @ApiOperation({ summary: 'Récupérer les paramètres publics et métadonnées SEO' })
  getPublicSettings() {
    return this.settingsService.getSettings();
  }

  @Get()
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN, UserRole.EDITOR, UserRole.VIEWER)
  @ApiOperation({ summary: 'Consulter tous les paramètres et le statut système (Back-office)' })
  getAdminSettings() {
    return this.settingsService.getAdminSettings();
  }

  @Patch()
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  @ApiOperation({ summary: 'Mettre à jour les paramètres du site et la configuration SEO' })
  update(@Body() dto: UpdateSettingsDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.settingsService.updateSettings(dto, actor);
  }
}
