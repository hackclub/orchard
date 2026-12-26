<script lang="ts">
  import { ToastViewport, toasts, type ToastLook } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import DemoButton from '../DemoButton.svelte';

  const LOOKS: { id: ToastLook; label: string }[] = [
    { id: 'capsule', label: 'Capsule' },
    { id: 'tab', label: 'Tab' },
    { id: 'light', label: 'Light' }
  ];

  let look = $state<ToastLook>('capsule');

  function save() {
    void toasts.promise(new Promise((done) => setTimeout(done, 1600)), {
      loading: 'Saving changes',
      success: 'Changes saved',
      error: 'Changes were not saved'
    });
  }

  const usage = `<script lang="ts">
  import { ToastViewport, toasts } from '@orchardlabs/ui';

  function save() {
    toasts.promise(send(), {
      loading: 'Saving changes',
      success: 'Changes saved',
      error: 'Changes were not saved'
    });
  }
</${'script'}>

<button type="button" onclick={save}>Save</button>

<!-- Once, in the root layout -->
<ToastViewport />`;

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
      default: '[]',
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
</script>

<ComponentDoc
  title="Toast"
  description="Says what just happened, out of the way. Errors stay until they are dismissed."
  {usage}
  {props}
>
  <div class="mb-4 flex flex-wrap gap-2" role="group" aria-label="Look">
    {#each LOOKS as item (item.id)}
      <DemoButton
        primary={look === item.id}
        aria-pressed={look === item.id}
        onclick={() => (look = item.id)}>{item.label}</DemoButton
      >
    {/each}
  </div>
  <StateGrid>
    <State label="Leaves after 6 seconds">
      <DemoButton
        onclick={() =>
          toasts.add({
            color: 'success',
            title: 'Deployment is live',
            description: 'riverside.example.com'
          })}>Show success</DemoButton
      >
    </State>
    <State label="Stays until dismissed">
      <DemoButton
        onclick={() =>
          toasts.add({
            color: 'error',
            title: 'Build failed',
            description: 'The install step ran out of memory. Raise the limit and try again.'
          })}>Show error</DemoButton
      >
    </State>
    <State label="Two lines">
      <DemoButton
        onclick={() =>
          toasts.add({
            color: 'warning',
            title: 'Storage is almost full',
            description: '92 of 100 GB used'
          })}>Show warning</DemoButton
      >
    </State>
    <State label="With an action">
      <DemoButton
        onclick={() =>
          toasts.add({
            color: 'info',
            title: 'A new version is ready',
            action: { label: 'Reload', onClick: () => {} }
          })}>Show info</DemoButton
      >
    </State>
    <State label="Loading, then done">
      <DemoButton onclick={save}>Save changes</DemoButton>
    </State>
    <State label="Several stack up">
      <DemoButton
        onclick={() => {
          for (const name of ['Web', 'Worker', 'Database'])
            toasts.add({ color: 'success', title: `${name} restarted` });
        }}>Show three</DemoButton
      >
    </State>
    <State label="Dismisses every toast">
      <DemoButton onclick={() => toasts.clear()}>Clear all</DemoButton>
    </State>
  </StateGrid>
</ComponentDoc>

<ToastViewport {look} />
