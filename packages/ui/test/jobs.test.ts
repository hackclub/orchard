import { describe, expect, it } from 'vitest';
import type { Component } from 'svelte';
import { render } from 'svelte/server';
import {
  StepPipeline,
  describeCron,
  draftError,
  emptyStepDraft,
  validateCron,
  type JobRunStatus,
  type PipelineStep
} from '../src/components/jobs';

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

describe('StepPipeline', () => {
  const step = (stepOrder: number, status: JobRunStatus): PipelineStep => ({
    stepOrder,
    name: `step-${stepOrder}`,
    type: 'script',
    runStep: { status, startedAt: null, finishedAt: null }
  });

  it('gives each step the phase its look follows, and joins all but the last', () => {
    const { body } = render(StepPipeline as Component<any>, {
      props: { steps: [step(1, 'succeeded'), step(2, 'running'), step(3, 'pending')] }
    });
    expect([...body.matchAll(/data-phase="(\w+)"/g)].map(([, phase]) => phase)).toEqual([
      'done',
      'running',
      'pending'
    ]);
    expect(body.match(/class="wire/g)).toHaveLength(2);
    expect(body).toContain('Script');
  });

  it('counts from 1 when the steps are ordered from 0', () => {
    const { body } = render(StepPipeline as Component<any>, {
      props: { steps: [step(0, 'running'), step(1, 'pending'), step(2, 'pending')] }
    });
    expect([...body.matchAll(/class="mark number[^>]*>(\d+)</g)].map(([, n]) => n)).toEqual([
      '1',
      '2',
      '3'
    ]);
  });
});
