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
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { API_BEARER_AUTH_NAME } from '../common/constants/api.constants';
import { ApiMessage, CurrentUser, Public, Roles } from '../common/decorators/common.decorators';
import { UserRole } from '../common/enums/domain.enums';
import { AuthenticatedUser } from '../common/interfaces/api-response.interface';
import { ContactService } from './contact.service';
import {
  CreateContactMessageDto,
  QueryContactMessagesDto,
  ReplyContactMessageDto,
  UpdateContactStatusDto,
} from './dto/contact.dto';

@ApiTags('Contact')
@Controller({ path: 'contact', version: '1' })
export class ContactController {
  constructor(private readonly contactService: ContactService) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post()
  @ApiMessage('Votre message a bien été envoyé')
  @ApiOperation({ summary: 'Soumettre un message via le formulaire de contact public' })
  submit(@Body() dto: CreateContactMessageDto, @Req() req: Request) {
    return this.contactService.submit(dto, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });
  }

  @Get()
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN, UserRole.EDITOR, UserRole.VIEWER)
  @ApiOperation({ summary: 'Lister les messages de contact (Back-office)' })
  findAll(@Query() query: QueryContactMessagesDto) {
    return this.contactService.findAll(query);
  }

  @Get(':id')
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN, UserRole.EDITOR, UserRole.VIEWER)
  @ApiOperation({ summary: 'Consulter un message de contact' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.contactService.findOne(id);
  }

  @Patch(':id/status')
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  @ApiOperation({ summary: 'Changer le statut d’un message (NEW/READ/REPLIED/ARCHIVED)' })
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateContactStatusDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.contactService.updateStatus(id, dto.status, actor);
  }

  @Post(':id/reply')
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  @ApiOperation({ summary: 'Répondre à un message de contact via SMTP' })
  reply(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReplyContactMessageDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.contactService.reply(id, dto, actor);
  }

  @Post(':id/retry-email')
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN, UserRole.EDITOR)
  @ApiOperation({ summary: 'Relancer les notifications SMTP en échec pour ce message' })
  retryEmail(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthenticatedUser) {
    return this.contactService.retryEmails(id, actor);
  }

  @Delete(':id')
  @ApiBearerAuth(API_BEARER_AUTH_NAME)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Supprimer un message de contact' })
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthenticatedUser) {
    return this.contactService.remove(id, actor);
  }
}
