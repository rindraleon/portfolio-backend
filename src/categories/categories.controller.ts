import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { API_BEARER_AUTH_NAME } from '../common/constants/api.constants';
import { CurrentUser, Public, Roles } from '../common/decorators/common.decorators';
import { ReorderDto } from '../common/dto/pagination.dto';
import { UserRole } from '../common/enums/domain.enums';
import { AuthenticatedUser } from '../common/interfaces/api-response.interface';
import { CategoriesService } from './categories.service';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';

@ApiTags('Categories')
@Controller({ path: 'categories', version: '1' })
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Lister les catégories de projets' })
  findAll() {
    return this.categoriesService.findAll();
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Obtenir une catégorie par ID' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.categoriesService.findOne(id);
  }

  @Post()
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  @ApiOperation({ summary: 'Créer une catégorie' })
  create(@Body() dto: CreateCategoryDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.categoriesService.create(dto, actor);
  }

  @Patch('reorder')
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  @ApiOperation({ summary: 'Réordonner les catégories' })
  reorder(@Body() dto: ReorderDto, @CurrentUser() actor: AuthenticatedUser) {
    return this.categoriesService.reorder(dto, actor);
  }

  @Patch(':id')
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  @ApiOperation({ summary: 'Modifier une catégorie' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCategoryDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.categoriesService.update(id, dto, actor);
  }

  @Delete(':id')
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Supprimer une catégorie' })
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthenticatedUser) {
    return this.categoriesService.remove(id, actor);
  }
}
