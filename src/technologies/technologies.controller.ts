import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { API_BEARER_AUTH_NAME } from '../common/constants/api.constants';
import { CurrentUser, Public, Roles } from '../common/decorators/common.decorators';
import { ReorderDto } from '../common/dto/pagination.dto';
import { UserRole } from '../common/enums/domain.enums';
import { AuthenticatedUser } from '../common/interfaces/api-response.interface';
import { CreateTechnologyDto, UpdateTechnologyDto } from './dto/technology.dto';
import { TechnologiesService } from './technologies.service';

@ApiTags('Technologies')
@Controller({ path: 'technologies', version: '1' })
export class TechnologiesController {
  constructor(private readonly technologiesService: TechnologiesService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Lister les technologies' })
  findAll() {
    return this.technologiesService.findAll();
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Consulter une technologie par ID' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.technologiesService.findOne(id);
  }

  @Post()
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  @ApiOperation({ summary: 'Créer une technologie' })
  create(@Body() dto: CreateTechnologyDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.technologiesService.create(dto, actor);
  }

  @Patch('reorder')
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  @ApiOperation({ summary: 'Réordonner les technologies' })
  reorder(@Body() dto: ReorderDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.technologiesService.reorder(dto, actor);
  }

  @Patch(':id')
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  @ApiOperation({ summary: 'Modifier une technologie' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTechnologyDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.technologiesService.update(id, dto, actor);
  }

  @Delete(':id')
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Supprimer une technologie' })
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthenticatedUser) {
    return this.technologiesService.remove(id, actor);
  }
}
