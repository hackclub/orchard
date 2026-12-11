import { groupLineRuns, type LogEntry } from '../observability/observability.service';
import type { LogRow } from './victoria-logs.service';
import { exactTime } from './logsql';

export function rowsToEntries(rows: LogRow[]): LogEntry[] {
  const byPod = new Map<string, LogRow[]>();
  for (const row of rows) {
    const pod = row.pod ?? '';
    const list = byPod.get(pod);
    if (list) list.push(row);
    else byPod.set(pod, [row]);
  }
  const out: { entry: LogEntry; t: number }[] = [];
  for (const [pod, list] of byPod) {
    const at = (r: LogRow) => exactTime(r._time) ?? r._time ?? '';
    list.sort((a, b) => (at(a) < at(b) ? -1 : at(a) > at(b) ? 1 : 0));
    const lines = list.map((r) => `${r._time} ${(r._msg ?? r.message ?? '').replace(/\n/g, ' ')}`);
    for (const { entry, first } of groupLineRuns(lines)) {
      const stored = list[first].level;
      out.push({
        entry: {
          ...entry,
          level: entry.level ?? (stored ? stored.toUpperCase() : undefined),
          metadata: { ...(entry.metadata ?? {}), pod: pod || undefined }
        },
        t: Date.parse(entry.timestamp ?? '') || 0
      });
    }
  }
  return out.sort((a, b) => b.t - a.t).map((o) => o.entry);
}
