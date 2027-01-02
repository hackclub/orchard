<script lang="ts">
  import { Button, SegmentedControl, ToastViewport, toasts, type ToastLook } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import Panel from '$lib/Panel.svelte';
  import Shown from '$lib/ToastShown.svelte';

  const LOOKS: { value: ToastLook; label: string }[] = [
    { value: 'capsule', label: 'Capsule' },
    { value: 'tab', label: 'Tab' },
    { value: 'light', label: 'Light' }
  ];

  let look = $state<ToastLook>('capsule');

  function save() {
    void toasts.promise(new Promise((done) => setTimeout(done, 1600)), {
      loading: 'Saving changes',
      success: 'Changes saved',
      error: 'Changes were not saved'
    });
  }

  const props = [
    {
      name: 'store',
      type: 'ToastSource',
      default: 'toasts',
      description: 'Where toasts come from. Make another with createToastStore().'
    },
    {
      name: 'look',
      type: "'capsule' | 'tab' | 'light'",
      default: 'capsule',
      description: 'How they are drawn.'
    },
    {
      name: 'stacked',
      type: 'boolean',
      default: 'true',
      description: 'Piles them up until someone points at, focuses or taps them.'
    },
    {
      name: 'label',
      type: 'string',
      default: 'Notifications',
      description: 'Name read out for the region.'
    },
    {
      name: 'shortcut',
      type: 'string | null',
      default: 'F8',
      description: 'Key that moves focus to the newest toast. null for none.'
    },
    {
      name: 'urgent',
      type: 'ToastColor[]',
      default: "['error']",
      description: 'Colours read out at once. The rest wait their turn.'
    },
    {
      name: 'toasts.add',
      type: '(toast) => id',
      description: 'Takes title, color, and optional description, action, position, duration.'
    },
    {
      name: 'toasts.promise',
      type: '(work, copy) => Promise',
      description: 'Shows loading, then turns into the success or error text.'
    },
    {
      name: 'duration',
      type: 'number',
      default: '6000',
      description: 'Milliseconds on screen. 0 stays. Errors and loading stay unless you set one.'
    }
  ];

  const keys = [
    { keys: ['F8'], action: 'Moves to the newest toast' },
    { keys: ['Esc'], action: 'Dismisses the focused toast' },
    { keys: ['Tab'], action: 'Moves through its buttons' }
  ];
</script>

<ComponentDoc
  title="Toast"
  {props}
  guide={['Say what happened to which thing.', 'Announce that something worked.']}
  {keys}
>
  <SegmentedControl focusRing="slide" label="Look" options={LOOKS} bind:value={look} />
  <StateGrid>
    <State label="Success"><Shown {look} color="success" title="Storefront is live" /></State>
    <State label="Error"><Shown {look} color="error" title="Build failed" /></State>
    <State label="Warning"><Shown {look} color="warning" title="Storage is almost full" /></State>
    <State label="Info"><Shown {look} color="info" title="Backup starts at 02:00" /></State>
    <State label="Loading"><Shown {look} color="loading" title="Deploying storefront" /></State>
    <State label="Two lines">
      <Shown {look} color="success" title="Domain added" description="shop.example.com" />
    </State>
    <State label="With an action">
      <Shown {look} color="info" title="Member removed" action="Undo" />
    </State>
    <State label="Two lines and an action">
      <Shown
        {look}
        color="error"
        title="Build failed"
        description="Out of memory at step 4"
        action="View logs"
      />
    </State>
    <State label="A long title">
      <Shown
        {look}
        color="warning"
        title="The certificate for billing.internal.storefront.example.com expires in three days"
      />
    </State>
    <State label="Several, newest at the bottom">
      <div class="grid w-full grid-cols-1 gap-3">
        <Shown {look} color="success" title="Web restarted" />
        <Shown {look} color="success" title="Worker restarted" />
        <Shown {look} color="error" title="Database did not restart" />
      </div>
    </State>
  </StateGrid>
  <StateGrid>
    <State label="Leaves after 6 seconds">
      <Button
        onclick={() =>
          toasts.add({
            color: 'success',
            title: 'Deployment is live',
            description: 'riverside.example.com'
          })}>Show success</Button
      >
    </State>
    <State label="Stays until dismissed">
      <Button
        onclick={() =>
          toasts.add({
            color: 'error',
            title: 'Build failed: out of memory'
          })}>Show error</Button
      >
    </State>
    <State label="Two lines">
      <Button
        onclick={() =>
          toasts.add({
            color: 'warning',
            title: 'Storage is almost full',
            description: '92 of 100 GB used'
          })}>Show warning</Button
      >
    </State>
    <State label="With an action">
      <Button
        onclick={() =>
          toasts.add({
            color: 'info',
            title: 'A new version is ready',
            action: { label: 'Reload page', onClick: () => {} }
          })}>Show info</Button
      >
    </State>
    <State label="Two lines and an action">
      <Button
        onclick={() =>
          toasts.add({
            color: 'error',
            title: 'Build failed',
            description: 'Out of memory at step 4',
            action: { label: 'View logs', onClick: () => {} }
          })}>Show build failure</Button
      >
    </State>
    <State label="A long description wraps">
      <Button
        onclick={() =>
          toasts.add({
            color: 'info',
            title: 'Backup moved',
            description:
              'Tonight’s backup of the storefront database starts at 02:00 instead of midnight, after the nightly import has finished'
          })}>Show wrapped text</Button
      >
    </State>
    <State label="Loading, then done">
      <Button onclick={save}>Save changes</Button>
    </State>
    <State label="Three at once, the rest wait">
      <Button
        onclick={() => {
          for (const name of ['Web', 'Worker', 'Database', 'Cache', 'Search'])
            toasts.add({ color: 'success', title: `${name} restarted` });
        }}>Show five</Button
      >
    </State>
    <State label="Ten at once">
      <Button
        onclick={() => {
          for (let i = 1; i <= 10; i++)
            toasts.add({ color: 'error', title: `Build ${i} failed: out of memory` });
        }}>Show ten</Button
      >
    </State>
    <State label="A long title is cut short">
      <Button
        onclick={() =>
          toasts.add({
            color: 'warning',
            title:
              'The certificate for billing.internal.storefront.example.com expires in three days and could not be renewed'
          })}>Show a long one</Button
      >
    </State>
    <State label="Dismisses every toast">
      <Button onclick={() => toasts.clear()}>Clear all</Button>
    </State>
  </StateGrid>

  {#snippet good()}
    <Panel><p class="text-body text-fg">Storefront restarted</p></Panel>
  {/snippet}
  {#snippet bad()}
    <Panel><p class="text-body text-fg">Success! Your action was completed.</p></Panel>
  {/snippet}
</ComponentDoc>

<ToastViewport {look} />
