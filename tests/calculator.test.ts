import { describe, expect, it } from 'vitest';
import { resolveAmount } from '../src/renderer/App';

describe('amount calculator parser', () => {
  it('evaluates valid arithmetic without runtime evaluation', () => {
    expect(resolveAmount('34+333')).toBe('367');
    expect(resolveAmount('2.5 * (4 + 2)')).toBe('15');
    expect(resolveAmount('10 + -2')).toBe('8');
  });

  it('rejects unsafe or invalid expressions', () => {
    expect(resolveAmount('10 / 0')).toBe('');
    expect(resolveAmount('2 + nope')).toBe('');
    expect(resolveAmount('(2 + 3')).toBe('');
  });
});
