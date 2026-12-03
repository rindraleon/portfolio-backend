import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { API_BEARER_AUTH_NAME } from '../common/constants/api.constants';
import { CurrentUser, Public, Roles } from '../common/decorators/common.decorators';
import { ReorderDto } from '../common/dto/pagination.dto';
import { UserRole } from '../common/enums/domain.enums';
import { AuthenticatedUser } from '../common/interfaces/api-response.interface';
import {
  CreateProjectDto,
  QueryProjectsDto,
  UpdateProjectDto,
  UpdateProjectStatusDto,
} from './dto/project.dto';
import { ProjectsService } from './projects.service';

@ApiTags('Projects')
@Controller({ path: 'projects', version: '1' })
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Lister les projets publiés (public)' })
  findPublic(@Query() query: QueryProjectsDto) {
    return this.projectsService.findPublic(query);
  }

  @Get('admin')
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN, UserRole.EDITOR, UserRole.VIEWER)
  @ApiOperation({
    summary: 'Lister tous les projets y compris brouillons et archivés (Back-office)',
  })
  findAdmin(@Query() query: QueryProjectsDto) {
    return this.projectsService.findAdmin(query);
  }

  @Get('admin/:id')
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN, UserRole.EDITOR, UserRole.VIEWER)
  @ApiOperation({ summary: 'Consulter un projet par ID (Back-office)' })
  findOneAdmin(@Param('id', ParseUUIDPipe) id: string) {
    return this.projectsService.findOne(id);
  }

  @Public()
  @Get(':slug')
  @ApiOperation({ summary: 'Consulter le détail d’un projet publié par slug' })
  findBySlug(@Param('slug') slug: string) {
    return this.projectsService.findBySlugPublic(slug);
  }

  @Post()
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  @ApiOperation({ summary: 'Créer un projet' })
  create(@Body() dto: CreateProjectDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.projectsService.create(dto, actor);
  }

  @Patch('reorder')
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  @ApiOperation({ summary: 'Réordonner les projets' })
  reorder(@Body() dto: ReorderDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.projectsService.reorder(dto, actor);
  }

  @Patch(':id/status')
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  @ApiOperation({ summary: 'Modifier le statut éditorial d’un projet (DRAFT/PUBLISHED/ARCHIVED)' })
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProjectStatusDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.projectsService.updateStatus(id, dto.status, actor);
  }

  @Patch(':id')
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  @ApiOperation({ summary: 'Mettre à jour un projet' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProjectDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.projectsService.update(id, dto, actor);
  }

  @Delete(':id')
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Supprimer un projet' })
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthenticatedUser) {
    return this.projectsService.remove(id, actor);
  }
}
