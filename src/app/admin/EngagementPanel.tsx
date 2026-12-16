'use client';

import { useEffect, useState } from 'react';
import { Activity, CalendarDays, CalendarRange, Repeat } from 'lucide-react';
import type { AdminEngagement, AdminEngagementPoint } from '@/lib/types';
import { ActivityChart, KpiTile, Panel, Segmented, fullDate, num, pct } from './ui';

type Metric = 'dau' | 'wau' | 'mau';

const METRICS: { value: Metric; label: string; title: string }[] = [
  { value: 'dau', label: 'Daily', title: 'Daily active users' },
  { value: 'wau', label: 'Weekly', title: 'Weekly active users' },
  { value: 'mau', label: 'Monthly', title: 'Monthly active users' },
];

const BLANK: AdminEngagementPoint = { date: '', dau: 0, wau: 0, mau: 0 };

/** Active accounts: today, this week, this month, and how each has moved over 90 days. */
export default function EngagementPanel({ revision }: { revision: number }) {
  const [data, setData] = useState<AdminEngagement | null>(null);
  const [failed, setFailed] = useState(false);
  const [metric, setMetric] = useState<Metric>('dau');
  const [range, setRange] = useState<'30' | '90'>('30');

  useEffect(() => {
    const ctrl = new AbortController();
    fetch('/api/admin/engagement', { cache: 'no-store', signal: ctrl.signal })
      .then(async (res) => {
        if (res.status === 401) { window.location.assign('/admin/login'); return; }
        if (!res.ok) throw new Error(String(res.status));
        setData((await res.json()) as AdminEngagement);
        setFailed(false);
      })
      .catch((err: Error) => { if (err.name !== 'AbortError') setFailed(true); });
    return () => ctrl.abort();
  }, [revision]);

  if (!data) {
    return (
      <Panel>
        <p className={failed ? 'text-sm text-muted-foreground' : 'animate-pulse text-sm text-muted-foreground'}>
          {failed ? 'Couldn’t load active users. Try Refresh.' : 'Counting active users…'}
        </p>
      </Panel>
    );
  }

  const { trend, trackedSince } = data;
  const today = trend.at(-1) ?? BLANK;
  const tracked = trend.filter((p) => trackedSince !== null && p.date >= trackedSince);
  /** A tile's comparison line; before tracking began there is nothing to compare with. */
  const before = (daysBack: number, key: Metric, when: string) => {
    const point = trend.at(-1 - daysBack);
    return `${when}: ${point && trackedSince && point.date >= trackedSince ? num(point[key]) : 'not tracked yet'}`;
  };
  // Stickiness from an average day, because today is still filling up
  const month = tracked.slice(-30);
  const averageDay = month.length ? month.reduce((sum, p) => sum + p.dau, 0) / month.length : 0;

  const shown = METRICS.find((m) => m.value === metric)!;
  const points = trend.slice(-Number(range));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <KpiTile label="Active today (DAU)" value={num(today.dau)} icon={Activity} sub={before(1, 'dau', 'Yesterday')} />
        <KpiTile label="Last 7 days (WAU)" value={num(today.wau)} icon={CalendarDays} sub={before(7, 'wau', 'A week ago')} />
        <KpiTile label="Last 30 days (MAU)" value={num(today.mau)} icon={CalendarRange} sub={before(30, 'mau', '30 days ago')} />
        <KpiTile label="Stickiness (DAU ÷ MAU)" value={pct(averageDay, today.mau)} icon={Repeat} sub="An average day’s share of the month’s users" />
      </div>

      <Panel
        eyebrow="Engagement" title={shown.title}
        action={<Segmented value={range} onChange={setRange} options={[{ value: '30', label: '30 days' }, { value: '90', label: '90 days' }]} />}
      >
        <Segmented className="mb-5" value={metric} onChange={setMetric} options={METRICS.map(({ value, label }) => ({ value, label }))} />
        <ActivityChart
          title={shown.title} points={points} values={points.map((p) => p[metric])} unit="users"
          summary={`${shown.title} for the last ${range} days, now ${num(today[metric])}`}
        />
        <p className="mt-4 text-xs text-muted-foreground">
          Signed-in accounts only, by day in India time. Watching a public auction or joining without an account isn’t counted.
          {trackedSince ? ` Tracked since ${fullDate(trackedSince)}.` : ' Nothing recorded yet.'}
        </p>
      </Panel>
    </div>
  );
}
