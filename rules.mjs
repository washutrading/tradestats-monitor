// Pure rules of the monitor (tested by rules.test.mjs).

// true on the second failed round in a row only: the previous report failed and the status page had no open incident yet.
// previous = /status.json as it was before this report, or null when it could not be read.
export function shouldAlert(checks, previous) {
  if (checks.every((c) => c.ok)) return false;
  if (!previous) return true;
  return (previous.checks ?? []).some((c) => !c.ok) && !previous.open_incident;
}

const MAX_MONTHS_BEHIND = 4;
export function stale(catalog, now) {
  if (!catalog.length) return true;
  const months = (y, m) => y * 12 + m;
  const current = months(now.getUTCFullYear(), now.getUTCMonth() + 1);
  return catalog.some((c) => {
    const [y, m] = String(c.latest_month).split('-').map(Number);
    return !(current - months(y, m) <= MAX_MONTHS_BEHIND);
  });
}

// published figures are revised now and then, so a recorded value is matched within 5%
export const near = (value, expected) => typeof value === 'number' && Math.abs(value - expected) <= expected * 0.05;
