import { useEffect, useState } from 'react';
import type { Workspace } from '../../shared/types';
import { Buddy } from './Buddy';

function dayInZone(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
  }
}
function previousDay(day: string): string {
  const date = new Date(day + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}
export function recordingStreak(timestamps: string[], timeZone: string, now = new Date()) {
  const today = dayInZone(now, timeZone);
  const days = new Set(timestamps.map(value => dayInZone(new Date(value), timeZone)));
  let cursor = days.has(today) ? today : previousDay(today);
  let count = 0;
  while (days.has(cursor)) { count++; cursor = previousDay(cursor); }
  return { count, today, recordedToday: days.has(today) };
}
export function StreakProgress({ workspace, revision }: { workspace: Workspace; revision: unknown }) {
  const [progress, setProgress] = useState<{count: number; today: string; recordedToday: boolean}>();
  const [reminders, setReminders] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  useEffect(() => {
    let active = true;
    const load = async () => {
      const result = await window.ledgerApi.transactions.recordingTimes(workspace.id);
      if (active && result.ok) setProgress(recordingStreak(result.data, workspace.timezone));
    };
    setProgress(undefined);
    void load();
    const timer = window.setInterval(() => void load(), 60_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [workspace.id, workspace.timezone, revision]);
  useEffect(() => {
    setDismissed(false);
    setCelebrate(false);
    try { setReminders(localStorage.getItem(`trackbuddy:reminder:${workspace.id}`) === '1'); } catch { setReminders(false); }
  }, [workspace.id]);
  useEffect(() => {
    const onRecorded = async (event: Event) => {
      if ((event as CustomEvent<string>).detail !== workspace.id) return;
      const result = await window.ledgerApi.transactions.recordingTimes(workspace.id);
      if (!result.ok) return;
      const next = recordingStreak(result.data, workspace.timezone);
      setProgress(next);
      if (next.count !== 10 || !next.recordedToday) return;
      try {
        const key = `trackbuddy:streak10:${workspace.id}:${next.today}`;
        if (!localStorage.getItem(key)) { localStorage.setItem(key, '1'); setCelebrate(true); }
      } catch { /* A storage failure must not affect a recorded transaction. */ }
    };
    window.addEventListener('trackbuddy-recorded', onRecorded);
    return () => window.removeEventListener('trackbuddy-recorded', onRecorded);
  }, [workspace.id, workspace.timezone]);
  if (!progress) return null;
  return <section className="streak-panel" aria-label="Recording streak">
    <div><h2>Recording streak</h2><p><strong>{progress.count} {progress.count === 1 ? 'day' : 'days'}</strong> · {progress.recordedToday ? 'Recorded today' : 'No transaction recorded today'}</p><small>Consecutive days you recorded a transaction · {workspace.timezone}</small></div>
    <label className="streak-reminder"><input type="checkbox" checked={reminders} onChange={event => { const enabled = event.target.checked; try { localStorage.setItem(`trackbuddy:reminder:${workspace.id}`, enabled ? '1' : '0'); setReminders(enabled); setDismissed(false); } catch { setReminders(false); } }} /> Remind me in the app</label>
    {reminders && !progress.recordedToday && !dismissed && <div className="streak-message" role="status">Ready to record a transaction? <button onClick={() => setDismissed(true)}>Dismiss</button></div>}
    {celebrate && <div className="streak-message" role="status"><Buddy expression="cheerful" /> You recorded transactions on 10 consecutive days! <button onClick={() => setCelebrate(false)}>Dismiss</button></div>}
  </section>;
}
