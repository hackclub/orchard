<script lang="ts">
  import { onDestroy } from 'svelte';
  import { Button, LiveIsland } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { building, deployed, failed, long, pushing, queued, steps, untimed } from '../demo';
  import { Play } from '../play.svelte';

  const play = new Play();
  onDestroy(play.stop);

  const props = [
    {
      name: 'activities',
      type: 'LiveActivity[]',
      description:
        'Each takes id, title, status, and optional phase, tone, progress, phases, detail.'
    },
    {
      name: 'open',
      type: 'boolean',
      default: 'false',
      description: 'Shows the details. Bindable.'
    },
    {
      name: 'loading',
      type: 'boolean',
      default: 'false',
      description: 'A placeholder pill until the first activity is known.'
    },
    { name: 'mark', type: 'Snippet<[activity, size]>', description: 'Draws the icon.' },
    {
      name: 'labels',
      type: 'Partial<ActivityLabels>',
      description: 'Words for done, failed, working, open, dismiss and cancel.'
    },
    {
      name: 'inline',
      type: 'boolean',
      default: 'false',
      description: 'Sits in the page instead of at the top of the window.'
    },
    {
      name: 'offsetLeft',
      type: 'number',
      default: '0',
      description: 'Width of a sidebar, so it centres over the content.'
    },
    {
      name: 'hold',
      type: 'number',
      default: '2500',
      description: 'Milliseconds a finished one stays on show.'
    },
    {
      name: 'announce',
      type: 'boolean',
      default: 'true',
      description: 'Reads changes out. Turn off when another one on the page already does.'
    },
    { name: 'onopen', type: '(id) => void', description: 'Runs when someone opens an activity.' },
    { name: 'ondismiss', type: '(id) => void', description: 'Runs when one is dismissed.' }
  ];
  const keys = [
    { keys: ['Enter', 'Space'], action: 'Opens the details' },
    { keys: ['Esc'], action: 'Closes the details' }
  ];
  const labels = { success: 'Deployed' };
  const cloning = {
    ...building,
    id: 'cloning',
    phase: 'Cloning',
    tone: 'violet' as const,
    progress: 0.12,
    phases: steps(2)
  };
  const rolling = {
    ...building,
    id: 'rolling',
    phase: 'Rolling out',
    tone: 'green-soft' as const,
    progress: 0.94,
    phases: steps()
  };
  const waiting = {
    ...queued,
    id: 'waiting',
    phase: 'Waiting for the west region builder to have room'
  };
</script>

<ComponentDoc
  title="Live island"
  truncates
  {props}
  {keys}
  guide={['Show work that takes a while and can fail.', 'Use it for something already finished.']}
>
  <StateGrid columns={2}>
    <State label="Working"><LiveIsland inline activities={[building]} /></State>
    <State label="Progress unknown"><LiveIsland inline activities={[queued]} /></State>
    <State label="Cloning"><LiveIsland inline announce={false} activities={[cloning]} /></State>
    <State label="Pushing"><LiveIsland inline announce={false} activities={[pushing]} /></State>
    <State label="Rolling out"><LiveIsland inline announce={false} activities={[rolling]} /></State>
    <State label="Long phase"><LiveIsland inline announce={false} activities={[waiting]} /></State>
    <State label="Loading"><LiveIsland inline loading announce={false} activities={[]} /></State>
    <State label="Several"><LiveIsland inline activities={[building, queued, pushing]} /></State>
    <State label="Done"><LiveIsland inline {labels} activities={[deployed]} /></State>
    <State label="Failed"><LiveIsland inline activities={[failed]} /></State>
    <State label="Long text"><LiveIsland inline activities={[long]} /></State>
    <State label="Open"><LiveIsland inline open activities={[building]} /></State>
    <State label="Open, failed"><LiveIsland inline open activities={[failed]} /></State>
    <State label="Open, done"
      ><LiveIsland inline open announce={false} {labels} activities={[deployed]} /></State
    >
    <State label="Open, with actions"
      ><LiveIsland
        inline
        open
        announce={false}
        activities={[building]}
        onopen={() => {}}
        ondismiss={() => {}}
      /></State
    >
    <State label="Open, no clock"><LiveIsland inline open activities={[untimed]} /></State>
    <State label="Open, several"
      ><LiveIsland inline open activities={[building, queued, pushing]} /></State
    >
    <State label="Long text, open"><LiveIsland inline open activities={[long]} /></State>
    <State label="Live, at the top of the window">
      <div class="flex flex-wrap gap-2">
        <Button onclick={() => play.start('success')}>Play a deploy</Button>
        <Button onclick={() => play.start('error')}>Play a failure</Button>
        <Button onclick={play.retry}>Play a retry</Button>
        <Button onclick={play.underway}>Play one under way</Button>
        <Button onclick={() => play.several('success')}>Play three deploys</Button>
        <Button onclick={() => play.several('error')}>Play three failures</Button>
        <Button onclick={play.many}>Play sixteen deploys</Button>
      </div>
    </State>
  </StateGrid>

  {#snippet good()}<LiveIsland inline activities={[building]} />{/snippet}
  {#snippet bad()}
    <LiveIsland
      inline
      activities={[{ id: 'saved', title: 'Settings', status: 'success', result: 'Settings saved' }]}
    />
  {/snippet}
</ComponentDoc>

<LiveIsland activities={play.activities} {labels} ondismiss={play.dismiss} />
