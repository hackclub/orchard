<script lang="ts">
  import { onDestroy } from 'svelte';
  import { Button, Notifier } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { building, deployed, failed, long, notes, pushing, queued } from '../demo';
  import { Play } from '../play.svelte';

  const play = new Play();
  onDestroy(play.stop);
  const recent = notes();
  const several = [building, queued, pushing];
  let open = $state.raw(several);

  const props = [
    {
      name: 'activities',
      type: 'LiveActivity[]',
      description:
        'Each takes id, title, status, and optional phase, tone, progress, phases, detail.'
    },
    {
      name: 'recent',
      type: 'RecentNote[]',
      default: '[]',
      description: 'What happened before. Each takes id, title, tone, at.'
    },
    {
      name: 'recentLabel',
      type: 'string',
      default: "'Recent'",
      description: 'Heading above them.'
    },
    {
      name: 'open',
      type: 'boolean',
      default: 'false',
      description: 'Shows the details. Bindable.'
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
    { name: 'onopen', type: '(id) => void', description: 'Runs when someone opens an activity.' },
    { name: 'ondismiss', type: '(id) => void', description: 'Runs when one is dismissed.' }
  ];
  const keys = [
    { keys: ['Enter', 'Space'], action: 'Opens the details' },
    { keys: ['Esc'], action: 'Closes the details' }
  ];
  const labels = { success: 'Deployed' };
</script>

<ComponentDoc
  title="Notifier"
  truncates
  {props}
  {keys}
  guide={['Show work that takes a while and can fail.', 'Use it for something already finished.']}
>
  <StateGrid columns={2}>
    <State label="Working"><Notifier inline activities={[building]} /></State>
    <State label="Progress unknown"><Notifier inline activities={[queued]} /></State>
    <State label="Several"><Notifier inline activities={[building, queued, pushing]} /></State>
    <State label="Done"><Notifier inline {labels} activities={[deployed]} /></State>
    <State label="Failed"><Notifier inline activities={[failed]} /></State>
    <State label="Long text"><Notifier inline activities={[long]} /></State>
    <State label="Open"><Notifier inline open activities={[building]} /></State>
    <State label="Open, several">
      <Notifier inline open activities={[building, queued, pushing]} />
    </State>
    <State label="Open, dismiss one">
      <div class="grid w-full gap-3">
        <Notifier
          inline
          open
          activities={open}
          {recent}
          ondismiss={(id) => (open = open.filter((item) => item.id !== id))}
        />
        <div>
          <Button size="sm" disabled={open === several} onclick={() => (open = several)}
            >Bring them back</Button
          >
        </div>
      </div>
    </State>
    <State label="Open, failed"><Notifier inline open activities={[failed]} /></State>
    <State label="Long text, open"><Notifier inline open activities={[long]} /></State>
    <State label="Open, with recent">
      <Notifier inline open activities={[building]} {recent} />
    </State>
  </StateGrid>
  <StateGrid columns={2}>
    <State label="Live, at the top of the window">
      <div class="flex flex-wrap gap-2">
        <Button onclick={() => play.start('success')}>Play a deploy</Button>
        <Button onclick={() => play.start('error')}>Play a failure</Button>
        <Button onclick={play.retry}>Play a retry</Button>
        <Button onclick={() => play.several('success')}>Play three deploys</Button>
        <Button onclick={() => play.several('error')}>Play three failures</Button>
      </div>
    </State>
  </StateGrid>

  {#snippet good()}<Notifier inline activities={[building]} />{/snippet}
  {#snippet bad()}
    <Notifier
      inline
      activities={[{ id: 'saved', title: 'Settings', status: 'success', result: 'Settings saved' }]}
    />
  {/snippet}
</ComponentDoc>

<Notifier activities={play.activities} {labels} {recent} ondismiss={play.dismiss} />
