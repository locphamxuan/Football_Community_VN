import { HttpException, type HttpStatus } from '@nestjs/common';

export interface ErrorBody {
  /** Fixed English code for programs. */
  code: string;
  /** Vietnamese message for people. */
  message: string;
  details: unknown;
}

/** Error with a fixed code. Every business error must use this class. */
export class AppException extends HttpException {
  readonly body: ErrorBody;

  constructor(status: HttpStatus, code: string, message: string, details: unknown = null) {
    super(message, status);
    this.body = { code, message, details };
  }
}
