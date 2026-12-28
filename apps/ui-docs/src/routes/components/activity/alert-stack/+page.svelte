<script lang="ts">
  import { AlertStack, Button, type StackAlert } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { LONG, alerts } from '../demo';

  let shown = $state<StackAlert[]>([]);
  const dismiss = (id: string) => (shown = shown.filter((alert) => alert.id !== id));
  const next = () => {
    const alert = alerts.find((item) => !shown.some((other) => other.id === item.id));
    if (alert) shown = [...shown, alert];
  };

  const worsen = () =>
    (shown = shown.map((alert) =>
      alert.tone === 'warning' ? { ...alert, tone: 'error' } : alert
    ));

  const TONES = ['error', 'warning', 'info'] as const;
  let crowd = $state<StackAlert[]>(
    Array.from({ length: 20 }, (_, i) => ({
      id: `crowd-${i}`,
      tone: TONES[i % 3],
      title: `${i % 4 ? 'worker' : LONG}-${i + 1} needs a restart`,
      hint: 'Its settings changed',
      dismissible: true
    }))
  );

  const props = [
    {
      name: 'alerts',
      type: 'StackAlert[]',
      description:
        'Each takes id, tone, title, and optional hint, actions, dismissible. Errors come first.'
    },
    {
      name: 'label',
      type: 'string',
      default: "'Problems'",
      description: 'Name read out for the group.'
    },
    {
      name: 'open',
      type: 'boolean',
      default: 'false',
      description: 'Keeps the stack spread out.'
    },
    { name: 'ondismiss', type: '(id) => void', description: 'Runs when one is dismissed.' }
  ];

  const keys = [{ keys: ['Tab'], action: 'Spreads the stack and moves through its buttons' }];
</script>

<ComponentDoc
  title="Alert stack"
  truncates
  {props}
  {keys}
  guide={['Say what is wrong and offer the fix.', 'Stack things that need no action.']}
>
  <StateGrid columns={1}>
    {#each alerts as alert (alert.id)}
      <State label={alert.tone} align="fill"
        ><AlertStack alerts={[alert]} ondismiss={() => {}} /></State
      >
    {/each}
    <State label="Several, at rest" align="fill"><AlertStack {alerts} ondismiss={() => {}} /></State
    >
    <State label="Several, spread" align="fill">
      <AlertStack open {alerts} ondismiss={() => {}} />
    </State>
    <State label="Twenty, dismiss one" align="fill">
      <AlertStack
        open
        label="Restarts"
        alerts={crowd}
        ondismiss={(id) => (crowd = crowd.filter((alert) => alert.id !== id))}
      />
    </State>
    <State label="Working on it" align="fill">
      <AlertStack
        alerts={[
          {
            ...alerts[0],
            actions: [{ label: 'Raise memory', primary: true, loading: true }]
          }
        ]}
      />
    </State>
    <State label="Long text" align="fill">
      <AlertStack
        alerts={[
          {
            id: 'long',
            tone: 'error',
            title: `${LONG} keeps running out of memory`,
            hint: 'Restarted 6 times in the last hour, most recently while importing orders',
            actions: [{ label: 'Raise memory', primary: true }, { label: 'View logs' }]
          }
        ]}
      />
    </State>
    <State label="Live" align="fill">
      <div class="grid gap-4">
        <div class="flex flex-wrap gap-2">
          <Button size="sm" disabled={shown.length === alerts.length} onclick={next}
            >Add alert</Button
          >
          <Button
            size="sm"
            disabled={!shown.some((alert) => alert.tone === 'warning')}
            onclick={worsen}>Turn warning into error</Button
          >
          <Button size="sm" disabled={!shown.length} onclick={() => (shown = [])}>Clear all</Button>
        </div>
        <div class="min-h-64 lg:min-h-40"><AlertStack alerts={shown} ondismiss={dismiss} /></div>
      </div>
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="w-full"><AlertStack alerts={[alerts[0]]} /></div>
  {/snippet}
  {#snippet bad()}
    <div class="w-full">
      <AlertStack alerts={[{ id: 'fine', tone: 'info', title: 'Everything is running' }]} />
    </div>
  {/snippet}
</ComponentDoc>
