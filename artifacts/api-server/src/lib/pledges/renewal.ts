import { refreshPledgePeriods } from "./periods";
import { logger } from "../logger";

export function startPledgeRenewal() {
  const run = () => void refreshPledgePeriods().catch(() => {
    // Do not log query values, identities or pledge text on failure.
    logger.error("Pledge period renewal failed; the next tick or member request will retry.");
  });
  run();
  const timer = setInterval(run, 60_000);
  timer.unref();
  return timer;
}
