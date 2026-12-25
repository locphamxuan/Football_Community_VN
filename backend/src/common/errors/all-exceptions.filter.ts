import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { AppException, type ErrorBody } from './app.exception.js';

const INTERNAL_ERROR = {
  code: 'INTERNAL_ERROR',
  message: 'Hệ thống gặp lỗi, vui lòng thử lại sau',
};

/** Errors raised by the framework itself, such as an unknown route or malformed JSON. */
const FRAMEWORK_ERRORS: Partial<Record<number, Omit<ErrorBody, 'details'>>> = {
  [HttpStatus.BAD_REQUEST]: { code: 'BAD_REQUEST', message: 'Yêu cầu không hợp lệ' },
  [HttpStatus.UNAUTHORIZED]: { code: 'UNAUTHORIZED', message: 'Bạn cần đăng nhập' },
  [HttpStatus.FORBIDDEN]: {
    code: 'FORBIDDEN',
    message: 'Bạn không có quyền thực hiện thao tác này',
  },
  [HttpStatus.NOT_FOUND]: { code: 'NOT_FOUND', message: 'Không tìm thấy dữ liệu' },
  [HttpStatus.PAYLOAD_TOO_LARGE]: { code: 'PAYLOAD_TOO_LARGE', message: 'Dữ liệu gửi lên quá lớn' },
};

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const { status, body } = this.toResponse(exception);
    host.switchToHttp().getResponse<Response>().status(status).json(body);
  }

  private toResponse(exception: unknown): { status: number; body: ErrorBody } {
    if (exception instanceof AppException) {
      return { status: exception.getStatus(), body: exception.body };
    }
    if (exception instanceof HttpException && exception.getStatus() < 500) {
      const status = exception.getStatus();
      const known = FRAMEWORK_ERRORS[status] ?? {
        code: 'REQUEST_FAILED',
        message: 'Không thực hiện được yêu cầu',
      };
      return { status, body: { ...known, details: null } };
    }
    this.logger.error(exception instanceof Error ? exception.stack : exception);
    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      body: { ...INTERNAL_ERROR, details: null },
    };
  }
}
