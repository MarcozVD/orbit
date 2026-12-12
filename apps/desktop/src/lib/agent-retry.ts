/**
 * One silent retry for a transient agent failure (T66, QA 2026-12-12).
 *
 * QA pasted a long document, the first attempt failed with the generic agentd error and the
 * second one worked. The run is stateless, so retrying once costs nothing but time; quota (429)
 * and a missing key (503 without a network cause) are not retried — they will not heal by
 * asking again. Anything that is not a transient agent failure is rethrown untouched.
 *
 * HUECO: this does not fix the underlying first-attempt failure (cold start of agentd or an
 * upstream timeout under a long document); it makes the app survive it without asking the person
 * to press «Reintentar». A root cause needs the agentd log of the failing run.
 */

/** A failure worth retrying: the local service or the network dropped the run. */
export interface RetryableFailure {
  /** Set by `AgentRequestError` for network failures, 502 and 504. */
  transient?: boolean;
}

export function isTransient(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as RetryableFailure).transient === true;
}

/**
 * Runs `attempt`; on a transient failure it calls `onRetry` once and runs it again. A second
 * failure of any kind is rethrown so the caller shows its honest message.
 */
export async function withTransientRetry<T>(
  attempt: () => Promise<T>,
  onRetry?: () => void,
  attempts = 2,
): Promise<T> {
  let failures = 0;
  for (;;) {
    try {
      return await attempt();
    } catch (error) {
      failures += 1;
      if (failures >= attempts || !isTransient(error)) throw error;
      onRetry?.();
    }
  }
}
