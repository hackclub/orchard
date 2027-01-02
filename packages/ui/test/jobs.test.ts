import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Component } from 'svelte';
import { render } from 'svelte/server';
import {
  RunHistoryStrip,
  StepPipeline,
  describeCron,
  draftError,
  emptyStepDraft,
  validateCron,
  type JobRunStatus,
  type PipelineStep
} from '../src/components/jobs';
import { parseRules, readToken, resolve, scopeVars } from './css';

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
    expect(body.match(/class="tag[^"]*"/g)).toHaveLength(3);
    expect(body).toMatch(/<\/svg>(?:<!--[^>]*-->)*script<\/span>/);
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

describe("main's look", () => {
  const tokens = scopeVars(parseRules(readToken('semantic.css')), ':root');
  const source = (name: string) =>
    readFileSync(
      join(import.meta.dirname, '../src/components/jobs', `${name}.svelte`),
      'utf8'
    ).split('<style>')[1];
  const declared = (name: string, selector: string, prop: string) =>
    source(name)
      .split(`\n  ${selector} {`)
      .slice(1)
      .map((after) => after.split('\n  }')[0].match(new RegExp(`\\n\\s+${prop}:\\s*([^;]+);`)))
      .filter((found) => found !== null)
      .map((found) => found[1].replace(/\s+/g, ' ').trim())
      .at(-1);
  const px = (value: string | undefined) =>
    resolve(value ?? 'missing', tokens)
      .split(/\s+(?![^()]*\))/)
      .map((part) => {
        const sum = part
          .replace(/calc|\s/g, '')
          .replace(/([\d.]+)rem/g, (_, rem) => String(Number(rem) * 16))
          .replace(/([\d.]+)px/g, '$1');
        if (!/^[\d.+\-*/()]+$/.test(sum)) return part;
        return Math.round(Number(new Function(`return ${sum}`)()) * 100) / 100;
      });
  const size = (name: string, selector: string, prop: string) => px(declared(name, selector, prop));

  it('gives a step row its padding, mark and type', () => {
    expect(size('StepList', '.toggle', 'padding')).toEqual([12, 0, 12, 12]);
    expect(declared('StepList', '.toggle', 'height')).toBeUndefined();
    expect(declared('StepList', '.toggle', 'min-height')).toBeUndefined();
    expect(size('StepList', '.head', 'padding-right')).toEqual([12]);
    expect(size('StepList', '.head', 'gap')).toEqual([8]);
    expect(size('StepList', '.index', 'width')).toEqual([20]);
    expect(size('StepList', '.index', 'height')).toEqual([20]);
    expect(size('StepList', '.index', 'font-size')).toEqual([11]);
    expect(declared('StepList', '.index', 'font-weight')).toBe('var(--weight-semibold)');
    expect(size('StepList', '.name', 'font-size')).toEqual([13]);
    expect(size('StepList', '.name', 'line-height')).toEqual([18]);
    expect(declared('StepList', '.name', 'font-weight')).toBe('var(--weight-semibold)');
    expect(size('StepList', '.summary', 'font-size')).toEqual([12]);
    expect(declared('StepList', '.card', 'box-shadow')).toBe('var(--shadow-raised)');
    expect(declared('StepList', '.card', 'background')).toBe('var(--bg-surface)');
    expect(size('StepList', '.body', 'padding')).toEqual([16, 12, 16]);
  });

  it('gives a pipeline step its tag, card, wire and type', () => {
    expect(size('StepPipeline', '.card', 'padding')).toEqual([12, 16]);
    expect(size('StepPipeline', '.card', 'gap')).toEqual([12]);
    expect(declared('StepPipeline', '.card', 'min-height')).toBeUndefined();
    expect(declared('StepPipeline', '.card', 'box-shadow')).toBe('var(--shadow-raised)');
    expect(size('StepPipeline', '.pipeline', '--wire')).toEqual([20]);
    expect(size('StepPipeline', '.wire', 'width')).toEqual([2]);
    expect(size('StepPipeline', '.wire', 'margin-left')).toEqual([26]);
    expect(size('StepPipeline', '.tag', 'font-size')).toEqual([11]);
    expect(declared('StepPipeline', '.tag', 'font-weight')).toBe('var(--weight-semibold)');
    expect(declared('StepPipeline', '.tag', 'text-transform')).toBe('uppercase');
    expect(size('StepPipeline', '.tag', 'padding')).toEqual([4, 8, 4]);
    expect(size('StepPipeline', '.name', 'font-size')).toEqual([13]);
    expect(declared('StepPipeline', '.name', 'font-weight')).toBe('var(--weight-semibold)');
    expect(size('StepPipeline', '.summary', 'font-size')).toEqual([12]);
    expect(size('StepPipeline', '.detail', 'margin')).toEqual([8, 0, 4, 40]);
    expect(
      declared(
        'StepPipeline',
        ".step:is([data-phase='pending'], [data-phase='skipped']) .card",
        'box-shadow'
      )
    ).toBe('var(--step-edge)');
    expect(declared('StepPipeline', '.card', '--step-edge')).toBe(
      '0 0 0 1px var(--border-default)'
    );
    for (const phase of ['failed', 'running'])
      expect(source('StepPipeline')).toMatch(
        new RegExp(`data-phase='${phase}'\\] \\.card \\{[^}]*box-shadow:\\s+var\\(--step-edge\\),`)
      );
    expect(declared('StepList', '.card--open', 'box-shadow')).toBe('var(--shadow-lifted)');
  });

  it('draws the status ring at 22px with a 1.5px arc and a bold number', () => {
    expect(size('StepRing', '.state', 'width')).toEqual([22]);
    expect(size('StepRing', '.state', 'height')).toEqual([22]);
    expect(declared('StepRing', '.spin', 'border')).toBe('1.5px solid transparent');
    expect(size('StepRing', '.number', 'font-size')).toEqual([11]);
    expect(declared('StepRing', '.number', 'font-weight')).toBe('var(--weight-semibold)');
  });

  it('lays a job card out in one row with its padding, gaps and type', () => {
    expect(size('JobCard', '.card', 'padding')).toEqual([16]);
    expect(size('JobCard', '.card', 'gap')).toEqual([24]);
    expect(declared('JobCard', '.card', 'grid-template-columns')).toBe(
      'minmax(0, 1fr) auto minmax(9.5rem, auto) auto'
    );
    expect(declared('JobCard', '.card', 'box-shadow')).toBe('var(--shadow-raised)');
    expect(size('JobCard', '.main', 'gap')).toEqual([4]);
    expect(size('JobCard', '.name', 'font-size')).toEqual([14]);
    expect(size('JobCard', '.name', 'line-height')).toEqual([20]);
    expect(declared('JobCard', '.name', 'font-weight')).toBe('var(--weight-semibold)');
    expect(size('JobCard', '.description', 'font-size')).toEqual([13]);
    expect(size('JobCard', '.when', 'font-size')).toEqual([12]);
    expect(declared('JobCard', '.last', 'flex-direction')).toBe('column');
  });

  it('sizes the schedule badge and the live duration', () => {
    expect(size('ScheduleBadge', '.schedule', 'padding')).toEqual([4, 8]);
    expect(size('ScheduleBadge', '.schedule', 'font-size')).toEqual([12]);
    expect(size('ScheduleBadge', '.schedule', 'line-height')).toEqual([16]);
    expect(declared('ScheduleBadge', '.schedule', 'font-weight')).toBe('var(--weight-semibold)');
    expect(size('ScheduleBadge', '.words', 'gap')).toEqual([4]);
    expect(size('LiveDuration', '.duration', 'font-size')).toEqual([12]);
    expect(declared('LiveDuration', '.duration--live', 'font-weight')).toBe(
      'var(--weight-semibold)'
    );
  });

  it('keeps ten slots of 6 by 18 bars, 4px apart, with vivid fills', () => {
    expect(size('RunHistoryStrip', '.bar', 'width')).toEqual([6]);
    expect(size('RunHistoryStrip', '.bar', 'height')).toEqual([18]);
    expect(size('RunHistoryStrip', '.strip', 'gap')).toEqual([4]);
    expect(declared('RunHistoryStrip', '.bar--empty', 'background')).toBe('var(--fill-medium)');
    expect(declared('RunHistoryStrip', '.bar--ok', 'background')).toBe('var(--green-fill)');
    expect(declared('RunHistoryStrip', '.bar--fail', 'background')).toBe(
      'var(--status-error-solid)'
    );
    const { body } = render(RunHistoryStrip as Component<any>, {
      props: { runs: [{ id: 'a', number: 1, status: 'succeeded' }] }
    });
    expect(body.match(/bar--empty/g)).toHaveLength(9);
    expect(body.match(/bar--ok/g)).toHaveLength(1);
  });

  it('sets the form sections, the editor and the art as on main', () => {
    expect(size('JobForm', 'section', 'padding')).toEqual([24, 24]);
    expect(size('JobForm', 'h3', 'font-size')).toEqual([13]);
    expect(declared('JobForm', 'h3', 'font-weight')).toBe('var(--weight-semibold)');
    expect(size('StepEditor', '.editor', 'gap')).toEqual([16]);
    expect(size('StepEditor', '.label', 'font-size')).toEqual([12]);
    expect(declared('StepEditor', '.label', 'font-weight')).toBe('var(--weight-semibold)');
    expect(size('ScriptEditor', 'textarea', 'min-height')).toEqual([280]);
    expect(size('ScriptEditor', 'textarea', 'padding')).toEqual([12, 16]);
    expect(size('EnvRows', 'input', 'padding')).toEqual([8, 12]);
    expect(size('EnvRows', 'input', 'font-size')).toEqual([13]);
    expect(size('ScheduleField', '.preview', 'font-size')).toEqual([12]);
    expect(size('ScheduleField', '.dot', 'width')).toEqual([7]);
    expect(size('PipelineArt', '.card', 'padding')).toEqual([16]);
    expect(size('PipelineArt', '.spot', 'width')).toEqual([18]);
    expect(size('PipelineArt', '.line', 'height')).toEqual([7]);
    expect(declared('PipelineArt', '.art', 'opacity')).toBe('0.75');
    expect(size('StepLogs', '.title', 'font-size')).toEqual([11]);
    expect(declared('StepLogs', '.title', 'text-transform')).toBe('uppercase');
  });
});
