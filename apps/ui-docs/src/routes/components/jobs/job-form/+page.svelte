<script lang="ts">
  import {
    Alert,
    Button,
    draftError,
    emptyStepDraft,
    toasts,
    ToastViewport,
    JobForm
  } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { DEPLOYMENTS, LONG, drafts } from '../demo';

  let name = $state('weekly-digest');
  let description = $state('Send the weekly newsletter');
  let scheduleCron = $state<string | null>('0 14 * * 5');
  let steps = $state(drafts());
  let problem = $state<string | null>(null);

  function save() {
    problem = name.trim() ? draftError(steps) : 'Give the job a name';
    if (!problem) toasts.add({ title: 'Job saved', color: 'success' });
  }

  const props = [
    { name: 'name', type: 'string', default: "''", description: 'Bindable.' },
    { name: 'description', type: 'string', default: "''", description: 'Bindable.' },
    {
      name: 'scheduleCron',
      type: 'string | null',
      default: 'null',
      description: 'Bindable. Null means manual only.'
    },
    {
      name: 'concurrencyPolicy',
      type: "'allow' | 'forbid'",
      default: "'forbid'",
      description: 'What happens when a run is due while one is going. Bindable.'
    },
    {
      name: 'steps',
      type: 'JobStepDraft[]',
      default: '[]',
      description:
        'Bindable. Start one with emptyStepDraft, and check them with draftError before saving.'
    },
    {
      name: 'deployments',
      type: '{ id, name }[]',
      default: '[]',
      description: 'Apps a step can run a command in.'
    },
    { name: 'lead', type: 'Snippet', description: 'A first section, such as a project picker.' }
  ];
</script>

<ComponentDoc
  title="Job form"
  truncates
  {props}
  guide={['Say what is missing next to Save.', 'Save while a step has nothing to run.']}
>
  <StateGrid columns={1}>
    <State label="Filled" align="fill">
      <div class="grid gap-3">
        <JobForm
          bind:name
          bind:description
          bind:scheduleCron
          bind:steps
          deployments={DEPLOYMENTS}
        />
        {#if problem}<Alert tone="error">{problem}</Alert>{/if}
        <div><Button variant="primary" onclick={save}>Save changes</Button></div>
      </div>
    </State>
    <State label="Empty" align="fill"><JobForm deployments={DEPLOYMENTS} /></State>
    <State label="Long text" align="fill"
      ><JobForm
        name="reconcile-orders"
        description="Match orders to the ledger"
        steps={drafts().map((step) => ({ ...step, name: LONG }))}
        deployments={DEPLOYMENTS}
      /></State
    >
    <State label="Script step" align="fill"
      ><JobForm
        name="send-digest"
        steps={[
          {
            ...emptyStepDraft('script'),
            name: 'send',
            script: 'curl -fsS https://example.com/send',
            envVars: [
              { key: 'API_URL', value: 'https://example.com' },
              { key: 'API_TOKEN', value: '', secret: true }
            ]
          }
        ]}
        deployments={DEPLOYMENTS}
      /></State
    >
    <State label="App command step" align="fill"
      ><JobForm
        name="render-digest"
        steps={drafts().slice(0, 1)}
        deployments={DEPLOYMENTS}
      /></State
    >
    <State label="Custom image step" align="fill"
      ><JobForm
        name="resize-images"
        scheduleCron="*/30 * * * *"
        steps={[{ ...emptyStepDraft('image'), name: 'resize', image: 'ghcr.io/acme/resize:2' }]}
        deployments={DEPLOYMENTS}
      /></State
    >
  </StateGrid>

  {#snippet good()}<div class="grid w-full gap-3">
      <Alert tone="error">{draftError([])}</Alert>
      <div><Button variant="primary">Save changes</Button></div>
    </div>{/snippet}
  {#snippet bad()}<Button variant="primary">Save changes</Button>{/snippet}
</ComponentDoc>

<ToastViewport />
