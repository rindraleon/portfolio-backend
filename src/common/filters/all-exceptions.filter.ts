import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { MulterError } from 'multer';
import { QueryFailedError } from 'typeorm';
import {
  API_SIGNATURE,
  API_SIGNATURE_HEADER,
  API_VERSION,
  API_VERSION_HEADER,
} from '../constants/api.constants';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const { statusCode, message, errors } = this.resolveError(exception);

    if (statusCode >= 500) {
      this.logger.error(
        `[${request?.method} ${request?.originalUrl}] ${message}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    response.setHeader(API_SIGNATURE_HEADER, API_SIGNATURE);
    response.setHeader(API_VERSION_HEADER, API_VERSION);
    response.status(statusCode).json({
      statusCode,
      message,
      ...(errors ? { errors } : {}),
      data: null,
      signature: API_SIGNATURE,
      timestamp: new Date().toISOString(),
      path: request?.originalUrl ?? request?.url ?? '',
    });
  }

  private resolveError(exception: unknown): {
    statusCode: number;
    message: string;
    errors?: string[];
  } {
    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'string') {
        return { statusCode, message: body };
      }
      if (typeof body === 'object' && body !== null) {
        const record = body as Record<string, unknown>;
        if (Array.isArray(record.message)) {
          const msgs = record.message.map((item) => String(item));
          return {
            statusCode,
            message: msgs[0] ?? 'Données invalides',
            errors: msgs,
          };
        }
        return {
          statusCode,
          message: typeof record.message === 'string' ? record.message : exception.message,
        };
      }
      return { statusCode, message: exception.message };
    }

    if (exception instanceof MulterError) {
      if (exception.code === 'LIMIT_FILE_SIZE') {
        return {
          statusCode: HttpStatus.BAD_REQUEST,
          message: 'Fichier trop volumineux (15 Mo maximum).',
        };
      }
      return {
        statusCode: HttpStatus.BAD_REQUEST,
        message: 'Erreur lors du téléversement du fichier.',
      };
    }

    if (exception instanceof QueryFailedError) {
      const code = (exception.driverError as { code?: string } | undefined)?.code;
      if (code === '23505') {
        return {
          statusCode: HttpStatus.CONFLICT,
          message: 'Cette valeur existe déjà (champ unique en conflit).',
        };
      }
      if (code === '23503') {
        return {
          statusCode: HttpStatus.BAD_REQUEST,
          message: 'Référence invalide : ressource liée introuvable.',
        };
      }
      if (code === '23502') {
        return {
          statusCode: HttpStatus.BAD_REQUEST,
          message: 'Un champ obligatoire est manquant.',
        };
      }
      if (code === '22P02') {
        return {
          statusCode: HttpStatus.BAD_REQUEST,
          message: 'Format d’identifiant ou de paramètre invalide.',
        };
      }
    }

    const isProduction = process.env.NODE_ENV === 'production';
    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message:
        isProduction || !(exception instanceof Error)
          ? 'Erreur interne du serveur'
          : exception.message,
    };
  }
}
