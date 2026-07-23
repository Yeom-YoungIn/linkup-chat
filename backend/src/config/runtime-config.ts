const LOCAL_ORIGINS = ['http://localhost:5173'];

export function requireJwtSecret(env: NodeJS.ProcessEnv = process.env): string {
  const secret = env.JWT_SECRET?.trim();
  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET must be configured with at least 32 characters');
  }
  return secret;
}

export function corsOrigins(env: NodeJS.ProcessEnv = process.env): string[] {
  const configured = env.CORS_ORIGIN?.split(',').map((origin) => origin.trim()).filter(Boolean);
  if (configured?.length) {
    return configured;
  }
  if (env.NODE_ENV === 'production') {
    throw new Error('CORS_ORIGIN must be configured in production');
  }
  return LOCAL_ORIGINS;
}
