import {
  CallHandler,
  ExecutionContext,
  HttpStatus,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import {
  API_SIGNATURE,
  API_SIGNATURE_HEADER,
  API_VERSION,
  API_VERSION_HEADER,
} from '../constants/api.constants';
import { API_MESSAGE_KEY, SKIP_TRANSFORM_KEY } from '../decorators/common.decorators';
import { ApiResponse, PaginatedData } from '../interfaces/api-response.interface';

function defaultMessage(statusCode: number): string {
  switch (statusCode as HttpStatus) {
    case HttpStatus.CREATED:
      return 'Ressource créée avec succès';
    case HttpStatus.NO_CONTENT:
      return 'Opération réussie';
    default:
      return 'Opération effectuée avec succès';
  }
}

function isPaginatedData(value: unknown): value is PaginatedData<unknown> {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const candidate = value as Partial<PaginatedData<unknown>>;
  return Array.isArray(candidate.items) && typeof candidate.meta === 'object';
}

@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<T, ApiResponse<unknown>> {
  intercept(context: ExecutionContext, next: CallHandler<T>): Observable<ApiResponse<unknown>> {
    const ctx = context.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const statusCode = response.statusCode ?? HttpStatus.OK;
    const handler = context.getHandler();

    if (typeof response.setHeader === 'function') {
      response.setHeader(API_SIGNATURE_HEADER, API_SIGNATURE);
      response.setHeader(API_VERSION_HEADER, API_VERSION);
    }

    if (Reflect.getMetadata(SKIP_TRANSFORM_KEY, handler)) {
      return next.handle() as unknown as Observable<ApiResponse<unknown>>;
    }

    const metadataMessage = Reflect.getMetadata(API_MESSAGE_KEY, handler) as string | undefined;
    const message = metadataMessage ?? defaultMessage(statusCode);

    return next.handle().pipe(
      map((data: T) => {
        const metaFields = {
          signature: API_SIGNATURE,
          timestamp: new Date().toISOString(),
          path: request?.originalUrl ?? request?.url ?? '',
        };

        if (isPaginatedData(data)) {
          return {
            statusCode,
            message,
            data: data.items,
            meta: data.meta,
            ...metaFields,
          };
        }

        return {
          statusCode,
          message,
          data: data ?? null,
          ...metaFields,
        };
      }),
    );
  }
}
