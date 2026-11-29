export class AppError extends Error {
  constructor(public readonly code: string, message: string, public readonly retryable = false) {
    super(message);
    this.name = 'AppError';
  }
}

export function safeError(error: unknown) {
  if (error instanceof AppError) {
    return { code: error.code, message: error.message, retryable: error.retryable };
  }
  return { code: 'INTERNAL_ERROR', message: '操作未完成；请检查本地配置与服务状态。', retryable: false };
}
