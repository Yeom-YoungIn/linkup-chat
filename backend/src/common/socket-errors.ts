import { SocketErrorCode, SocketErrorResponse } from '@linkup/shared';

export const socketError = (
  code: SocketErrorCode,
  message: string,
): SocketErrorResponse => ({
  success: false,
  code,
  message,
});
