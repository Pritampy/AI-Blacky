import pino from 'pino';

const isDev = process.env.NODE_ENV !== 'production';
const isDebug = !!process.env.DEBUG;

export const logger = pino({
  level: isDebug ? 'debug' : 'info',
  transport: isDev
    ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname',
        },
      }
    : undefined,
  formatters: {
    level: (label) => {
      return { level: label };
    },
  },
});

export function createLogger(name?: string) {
  return logger.child({ component: name });
}

export default { logger, createLogger };