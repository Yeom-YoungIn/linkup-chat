import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

export async function validateSocketPayload<T extends object>(
  type: new () => T,
  payload: unknown,
): Promise<T | null> {
  const instance = plainToInstance(type, payload);
  const errors = await validate(instance, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });

  return errors.length === 0 ? instance : null;
}
