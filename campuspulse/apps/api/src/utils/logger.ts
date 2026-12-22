import pino from 'pino';

const isTest = process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);

export const logger = pino({
  name: 'campuspulse-api',
  level: process.env.LOG_LEVEL ?? (isTest ? 'silent' : 'info'),
  redact: {
    paths: [
      'req.headers.authorization',
      'req.body.password',
      'password',
      'passwordHash',
    ],
    remove: true,
  },
});

export type Logger = typeof logger;
