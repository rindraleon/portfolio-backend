import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { API_BEARER_AUTH_NAME } from '../common/constants/api.constants';
import { CurrentUser, Public, Roles } from '../common/decorators/common.decorators';
import { ReorderDto } from '../common/dto/pagination.dto';
import { UserRole } from '../common/enums/domain.enums';
import { AuthenticatedUser } from '../common/interfaces/api-response.interface';
import { CreateEducationDto, UpdateEducationDto } from './dto/education.dto';
import { EducationService } from './education.service';

@ApiTags('Education')
@Controller({ path: 'education', version: '1' })
export class EducationController {
  constructor(private readonly educationService: EducationService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Lister les formations et certifications publiées (public)' })
  findPublic() {
    return this.educationService.findPublic();
  }

  @Get('admin')
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN, UserRole.EDITOR, UserRole.VIEWER)
  @ApiOperation({ summary: 'Lister toutes les formations et certifications (Back-office)' })
  findAll() {
    return this.educationService.findAll();
  }

  @Post()
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  @ApiOperation({ summary: 'Créer une formation ou certification' })
  create(@Body() dto: CreateEducationDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.educationService.create(dto, actor);
  }

  @Patch('reorder')
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  @ApiOperation({ summary: 'Réordonner les formations et certifications' })
  reorder(@Body() dto: ReorderDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.educationService.reorder(dto, actor);
  }

  @Patch(':id')
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  @ApiOperation({ summary: 'Modifier une formation ou certification' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateEducationDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.educationService.update(id, dto, actor);
  }

  @Delete(':id')
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Supprimer une formation ou certification' })
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthenticatedUser) {
    return this.educationService.remove(id, actor);
  }
}
