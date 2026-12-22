import cron from 'node-cron';
import { logger, type Logger } from '../../utils/logger.js';
import type { DeadlineCheckService } from './deadline-check.service.js';

export const DEADLINE_CHECK_CRON = '* * * * *' as const;

export interface ScheduledJobHandle {
  stop(): void;
}

export function startDeadlineCheckScheduler(deps: {
  service: DeadlineCheckService;
  log?: Logger;
}): ScheduledJobHandle {
  const log = deps.log ?? logger;

  const task = cron.schedule(DEADLINE_CHECK_CRON, () => {
    void deps.service.runDeadlineCheck(null).catch((err) => {
      log.error({ err }, 'Scheduled deadline-check job failed');
    });
  });

  log.info(
    { schedule: DEADLINE_CHECK_CRON },
    'Started deadline-check cron scheduler',
  );

  return {
    stop(): void {
      void task.stop();
    },
  };
}
