import { describe, expect, it } from 'vitest';
import { describeCron, draftError, emptyStepDraft, validateCron } from '../src/components/jobs';

describe('cron', () => {
  it('accepts five valid fields', () => {
    expect(validateCron('*/30 * * * *')).toBeNull();
    expect(validateCron('0 14 * * 5')).toBeNull();
  });

  it('says which field is wrong', () => {
    expect(validateCron('')).toBe('Enter a cron expression');
    expect(validateCron('* * * *')).toMatch('exactly 5 fields');
    expect(validateCron('@daily')).toMatch('Use 5 fields');
    expect(validateCron('0 99 * * *')).toBe('Field 2 ("99") is invalid');
  });

  it('reads the common schedules out in words', () => {
    expect(describeCron('*/30 * * * *')).toMatch('Every 30 minutes');
    expect(describeCron('0 14 * * 5')).toMatch('Every Friday at 14:00');
  });
});

describe('step drafts', () => {
  it('names the first step that cannot run', () => {
    const script = { ...emptyStepDraft(), script: 'echo ok' };
    expect(draftError([])).toBe('Add at least one step');
    expect(draftError([script, emptyStepDraft('image')])).toBe('Step 2: enter an image');
    expect(draftError([script, emptyStepDraft('app')])).toBe('Step 2: select an app');
    expect(draftError([script])).toBeNull();
  });
});
