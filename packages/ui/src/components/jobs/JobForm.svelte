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
    padding: var(--card-pad-lg);
  }
  section + section {
    background: linear-gradient(var(--border-default), var(--border-default)) no-repeat
      var(--card-pad-lg) 0 / 100% 1px;
  }
  .head {
    display: flex;
    flex-direction: column;
    gap: var(--gap-hint);
    margin-bottom: var(--gap-field);
  }
  h3 {
    margin: 0;
    color: var(--text-default);
    font-size: var(--text-headline);
    line-height: var(--lh-headline);
    font-weight: var(--weight-semibold);
  }
  .head p {
    margin: 0;
    color: var(--text-muted);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
  }
  .fields {
    display: grid;
    gap: var(--gap-field);
  }
  .fields--below {
    margin-top: var(--gap-field);
  }
  @media (min-width: 48rem) {
    .fields {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
