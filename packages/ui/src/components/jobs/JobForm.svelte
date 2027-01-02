<script lang="ts">
  import Card from '../content/Card.svelte';
  import Field from '../forms/Field.svelte';
  import Input from '../forms/Input.svelte';
  import Dropdown from '../overlays/Dropdown.svelte';
  import ScheduleField from './ScheduleField.svelte';
  import StepList from './StepList.svelte';
  import type { JobFormProps } from './types';

  let {
    name = $bindable(''),
    description = $bindable(''),
    scheduleCron = $bindable(null),
    concurrencyPolicy = $bindable('forbid'),
    steps = $bindable([]),
    deployments = [],
    lead = undefined
  }: JobFormProps = $props();

  const overlap = [
    { value: 'forbid', label: 'Skip the new run' },
    { value: 'allow', label: 'Run them in parallel' }
  ];
</script>

{#snippet head(title: string, note?: string)}
  <div class="head">
    <h3>{title}</h3>
    {#if note}<p>{note}</p>{/if}
  </div>
{/snippet}

<Card padding="none">
  {#if lead}<section>{@render lead()}</section>{/if}

  <section>
    {@render head('Details')}
    <div class="fields">
      <Field label="Name"><Input placeholder="nightly-cleanup" bind:value={name} /></Field>
      <Field label="Description">
        <Input placeholder="Optional" bind:value={description} />
      </Field>
    </div>
  </section>

  <section>
    {@render head('Trigger', 'Run on a schedule, on demand, or both.')}
    <ScheduleField bind:scheduleCron />
    <div class="fields fields--below">
      <Field label="If a run is still going">
        <Dropdown
          bind:value={
            () => concurrencyPolicy, (value) => (concurrencyPolicy = value as 'allow' | 'forbid')
          }
          options={overlap}
        />
      </Field>
    </div>
  </section>

  <section>
    {@render head('Steps', 'Steps run in order. A failure stops the rest.')}
    <StepList bind:steps {deployments} />
  </section>
</Card>

<style>
  section {
    padding: var(--space-6) calc(var(--space-1) * 6.4);
  }
  section + section {
    background: linear-gradient(var(--border-default), var(--border-default)) no-repeat 0 0 / 100%
      1px;
  }
  .head {
    display: flex;
    flex-direction: column;
    gap: calc(var(--space-1) * 0.6);
    margin-bottom: calc(var(--space-1) * 4.4);
  }
  h3 {
    margin: 0;
    color: var(--text-default);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    font-weight: calc((var(--weight-medium) + var(--weight-semibold)) / 2);
    letter-spacing: var(--track-at-24);
  }
  .head p {
    margin: 0;
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
  }
  .fields {
    display: grid;
    gap: var(--space-3);
  }
  .fields--below {
    margin-top: var(--space-3);
  }
  @media (min-width: 48rem) {
    .fields {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
