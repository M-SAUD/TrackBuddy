import { describe, expect, it } from 'vitest';
import { recordingStreak } from '../src/renderer/components/StreakProgress';

describe('recording streak', () => {
  it('counts distinct recording days across a year boundary in the workspace timezone', () => {
    const timestamps = ['2025-12-31T19:00:00Z', '2026-01-01T20:00:00Z', '2026-01-01T21:00:00Z', '2026-01-02T20:00:00Z'];
    expect(recordingStreak(timestamps, 'Asia/Colombo', new Date('2026-01-02T20:10:00Z'))).toMatchObject({ count: 3, today: '2026-01-03', recordedToday: true });
  });
  it('recognizes ten consecutive recording days', () => {
    const timestamps = Array.from({ length: 10 }, (_, index) => `2026-02-${String(index + 1).padStart(2, '0')}T12:00:00Z`);
    expect(recordingStreak(timestamps, 'UTC', new Date('2026-02-10T18:00:00Z'))).toMatchObject({ count: 10, recordedToday: true });
  });
  it('keeps yesterday’s streak and resets after a missed day', () => {
    expect(recordingStreak(['2026-01-01T12:00:00Z'], 'UTC', new Date('2026-01-02T12:00:00Z'))).toMatchObject({ count: 1, recordedToday: false });
    expect(recordingStreak(['2026-01-01T12:00:00Z'], 'UTC', new Date('2026-01-03T12:00:00Z'))).toMatchObject({ count: 0, recordedToday: false });
    expect(recordingStreak(['2026-01-03T12:00:00Z'], 'invalid', new Date('2026-01-03T13:00:00Z')).count).toBe(1);
  });
});
