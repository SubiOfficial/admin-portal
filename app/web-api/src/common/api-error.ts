import { HttpException } from '@nestjs/common';

/** Errors as `{ statusCode, code, message, attribute? }` (SPEC-040 API contracts). No em dash in messages. */
export class ApiError extends HttpException {
  constructor(status: number, code: string, message: string, extra: Record<string, unknown> = {}) {
    super({ statusCode: status, code, message, ...extra }, status);
  }
}
