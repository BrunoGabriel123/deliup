import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import { DomainError } from '@deliup/domain';
import type { Request, Response } from 'express';

const STATUS_BY_CODE: Record<string, number> = {
  INVALID_CREDENTIALS: 401,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  EMAIL_TAKEN: 409,
  SLUG_TAKEN: 409,
  CART_RESTAURANT_CONFLICT: 409,
  ORDER_CONFLICT: 409,
  ORDER_INVALID_TRANSITION: 409,
  IDEMPOTENCY_CONFLICT: 409,
  IDEMPOTENCY_IN_PROGRESS: 409,
  ACCOUNT_LOCKED: 423,
  PAYMENT_DECLINED: 402,
  RESTAURANT_REQUIRED: 422,
};

@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();
    const request = http.getRequest<Request>();
    const requestId = request.requestId;
    if (exception instanceof DomainError) {
      const status = STATUS_BY_CODE[exception.code] ?? 422;
      response.status(status).json(problem(status, exception.code, exception.message, request, requestId));
      return;
    }
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      const record = typeof body === 'string' ? { message: body } : (body as Record<string, unknown>);
      const messages = Array.isArray(record.message) ? record.message.map(String) : [];
      const message = messages[0] ?? String(record.message ?? exception.message);
      response.status(status).json({
        ...problem(status, status === 400 ? 'VALIDATION_ERROR' : httpName(status), message, request, requestId),
        details: messages.map((item) => ({ field: 'body', message: item })),
      });
      return;
    }
    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json(
      problem(500, 'INTERNAL', 'Erro interno.', request, requestId),
    );
  }
}

function problem(status: number, code: string, message: string, request: Request, requestId?: string) {
  return {
    type: 'about:blank',
    title: httpName(status),
    status,
    detail: message,
    message,
    code,
    instance: request.originalUrl,
    requestId,
  };
}

function httpName(status: number): string {
  return HttpStatus[status] ?? 'Error';
}
