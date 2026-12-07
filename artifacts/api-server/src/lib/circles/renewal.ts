import { refreshCareOccurrences } from "./recurrence";
import { logger } from "../logger";

export function startCareRenewal() {
  const run = () => void refreshCareOccurrences().catch(() => logger.error("Care task generation failed; the next tick or authorized read will retry."));
  run();
  const timer = setInterval(run, 60_000);
  timer.unref();
  return timer;
}
