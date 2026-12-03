import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { API_BEARER_AUTH_NAME } from '../common/constants/api.constants';
import { CurrentUser, Public, Roles } from '../common/decorators/common.decorators';
import { ReorderDto } from '../common/dto/pagination.dto';
import { UserRole } from '../common/enums/domain.enums';
import { AuthenticatedUser } from '../common/interfaces/api-response.interface';
import { CreateExperienceDto, UpdateExperienceDto } from './dto/experience.dto';
import { ExperiencesService } from './experiences.service';

@ApiTags('Experiences')
@Controller({ path: 'experiences', version: '1' })
export class ExperiencesController {
  constructor(private readonly experiencesService: ExperiencesService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Lister les expériences publiées (public)' })
  findPublic() {
    return this.experiencesService.findPublic();
  }

  @Get('admin')
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN, UserRole.EDITOR, UserRole.VIEWER)
  @ApiOperation({ summary: 'Lister toutes les expériences (Back-office)' })
  findAll() {
    return this.experiencesService.findAll();
  }

  @Post()
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  @ApiOperation({ summary: 'Créer une expérience' })
  create(@Body() dto: CreateExperienceDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.experiencesService.create(dto, actor);
  }

  @Patch('reorder')
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  @ApiOperation({ summary: 'Réordonner les expériences' })
  reorder(@Body() dto: ReorderDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.experiencesService.reorder(dto, actor);
  }

  @Patch(':id')
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  @ApiOperation({ summary: 'Modifier une expérience' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateExperienceDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.experiencesService.update(id, dto, actor);
  }

  @Delete(':id')
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Supprimer une expérience' })
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthenticatedUser) {
    return this.experiencesService.remove(id, actor);
  }
}
