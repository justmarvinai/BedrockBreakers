/** What people quote about a run of frame times: the mean, the median and the slow tail. */
export interface Summary {
  count: number;
  avg: number;
  p50: number;
  p95: number;
  p99: number;
  worst: number;
}

/** Summarizes a list of milliseconds (nothing in it: all zeros). */
export function summarize(list: readonly number[]): Summary {
  if (list.length === 0) return { count: 0, avg: 0, p50: 0, p95: 0, p99: 0, worst: 0 };
  const sorted = [...list].sort((a, b) => a - b);
  const at = (p: number): number => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
  let sum = 0;
  for (const v of list) sum += v;
  return { count: list.length, avg: sum / list.length, p50: at(0.5), p95: at(0.95), p99: at(0.99), worst: sorted[sorted.length - 1] };
}

/** The frame times of the last few seconds. */
export class FrameTimes {
  private readonly ms: number[] = [];

  constructor(private readonly size = 300) {}

  add(ms: number): void {
    this.ms.push(ms);
    if (this.ms.length > this.size) this.ms.shift();
  }

  summary(): Summary {
    return summarize(this.ms);
  }
}
