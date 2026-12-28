<script lang="ts">
  import source from '../../../../../packages/ui/docs/patterns.md?raw';
  import {
    Button,
    Checkbox,
    Dropdown,
    Menu,
    MenuItem,
    Radio,
    SegmentedControl,
    Tabs,
    ToggleRow
  } from '@orchardlabs/ui';
  import { ChevronDown, Copy, RotateCcw } from 'lucide-svelte';
  import Block from '$lib/Block.svelte';
  import CopyText from '$lib/CopyText.svelte';
  import Page from '$lib/Page.svelte';
  import RuleList from '$lib/RuleList.svelte';
  import { patternGroups } from '$lib/rules';

  let summary = $state(true);
  let restore = $state(false);
  let restart = $state('failure');
  let region = $state('hel');
  let range = $state('day');
  let tab = $state('logs');
</script>

<svelte:head><title>Patterns - Orchard Design System</title></svelte:head>

{#snippet toggle()}
  <ToggleRow bind:checked={summary} label="Weekly summary" />
{/snippet}
{#snippet checkbox()}
  <Checkbox bind:checked={restore} label="Also restore the database" />
{/snippet}
{#snippet radio()}
  <Radio
    label="Restart"
    bind:value={restart}
    options={[
      { value: 'always', label: 'Always' },
      { value: 'failure', label: 'On failure' },
      { value: 'never', label: 'Never' }
    ]}
  />
{/snippet}
{#snippet dropdown()}
  <Dropdown
    bind:value={region}
    ariaLabel="Region"
    options={['Helsinki', 'Frankfurt', 'Ashburn', 'Singapore', 'Sydney', 'São Paulo'].map(
      (label) => ({ value: label.slice(0, 3).toLowerCase(), label })
    )}
  />
{/snippet}
{#snippet segmented()}
  <SegmentedControl
    label="Range"
    value={range}
    onchange={(value) => (range = value)}
    options={[
      { value: 'hour', label: '1 hour' },
      { value: 'day', label: '1 day' },
      { value: 'week', label: '1 week' }
    ]}
  />
{/snippet}
{#snippet tabs()}
  <Tabs
    label="App"
    bind:value={tab}
    tabs={[
      { id: 'logs', label: 'Logs' },
      { id: 'settings', label: 'Settings' }
    ]}
  />
{/snippet}
{#snippet menu()}
  <Menu label="App actions" placement="bottom-start">
    {#snippet trigger(attrs)}
      <Button {...attrs} iconRight={ChevronDown}>Actions</Button>
    {/snippet}
    <MenuItem icon={RotateCcw}>Restart</MenuItem>
    <MenuItem icon={Copy}>Duplicate</MenuItem>
  </Menu>
{/snippet}

<Page title="Patterns">
  {#snippet actions()}<CopyText text={source} label="Copy patterns" />{/snippet}
  <Block title="Pick a control">
    <ul class="picks">
      {#each [{ when: 'It applies the moment it changes', use: 'Toggle row', demo: toggle }, { when: 'It waits for a button', use: 'Checkbox', demo: checkbox }, { when: 'One of 2 to 5, worth comparing', use: 'Radio', demo: radio }, { when: 'One of many', use: 'Dropdown', demo: dropdown }, { when: 'Same things, seen another way', use: 'Segmented control', demo: segmented }, { when: 'Different things under one title', use: 'Tabs', demo: tabs }, { when: 'It does something', use: 'Menu', demo: menu }] as pick (pick.use)}
        <li>
          <div>
            <p class="text-body font-medium text-fg">{pick.when}</p>
            <p class="text-callout text-muted">{pick.use}</p>
          </div>
          <div class="demo">{@render pick.demo()}</div>
        </li>
      {/each}
    </ul>
  </Block>
  <RuleList groups={patternGroups} contents />
</Page>

<style>
  .picks {
    border-top: 1px solid var(--border-default);
  }
  li {
    display: grid;
    align-items: center;
    gap: var(--space-3) var(--space-8);
    padding: var(--space-4) 0;
    border-bottom: 1px solid var(--border-default);
  }
  .demo {
    display: grid;
    justify-items: start;
    min-width: 0;
    max-width: 20rem;
  }
  .demo > :global(.dropdown),
  .demo > :global(:first-child:has([role='switch'])) {
    justify-self: stretch;
  }
  @media (width >= 48rem) {
    li {
      grid-template-columns: 17rem minmax(0, 1fr);
    }
  }
</style>
