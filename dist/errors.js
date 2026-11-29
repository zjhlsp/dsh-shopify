export class AppError extends Error {
    code;
    retryable;
    constructor(code, message, retryable = false) {
        super(message);
        this.code = code;
        this.retryable = retryable;
        this.name = 'AppError';
    }
}
export function safeError(error) {
    if (error instanceof AppError) {
        return { code: error.code, message: error.message, retryable: error.retryable };
    }
    return { code: 'INTERNAL_ERROR', message: '操作未完成；请检查本地配置与服务状态。', retryable: false };
}
//# sourceMappingURL=errors.js.map