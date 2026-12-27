<script lang="ts">
  import { Input, SearchField } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { Search } from 'lucide-svelte';
  import { LONG, repos } from '../samples';

  let filled = $state('storefront');
  let long = $state(LONG);
  let query = $state('');
  let missing = $state('greenhouse');

  const found = (text: string) => repos.filter(({ label }) => label.includes(text.toLowerCase()));

  const props = [
    { name: 'value', type: 'string', description: 'What is typed. Bindable.' },
    {
      name: 'placeholder',
      type: 'string',
      default: 'Search',
      description: 'What it searches. Also its name for screen readers.'
    },
    { name: 'label', type: 'string', description: 'A different name for screen readers.' },
    {
      name: 'shortcut',
      type: 'string',
      description: 'A key that moves focus here, such as / or ⌘K. Shown while the field is empty.'
    },
    { name: 'size', type: "'sm' | 'md'", default: 'md', description: '28 or 32px high.' },
    { name: 'loading', type: 'boolean', default: 'false', description: 'Shows a spinner.' },
    { name: 'disabled', type: 'boolean', default: 'false', description: 'Turns it off.' }
  ];

  const keys = [
    { keys: ['/'], action: 'Moves focus to the field, or whichever shortcut you set' },
    { keys: ['Esc'], action: 'Clears the field and leaves it' }
  ];
</script>

{#snippet results(text: string)}
  <ul class="grid gap-1 text-body">
    {#each found(text).slice(0, 4) as repo (repo.value)}
      <li class="flex h-8 items-center">{repo.label}</li>
    {:else}
      <li class="flex h-8 items-center wrap-anywhere text-muted">Nothing found for “{text}”</li>
    {/each}
  </ul>
{/snippet}

<ComponentDoc
  title="Search field"
  {props}
  {keys}
  guide={['Say what it searches.', 'Leave the placeholder to repeat the icon.']}
>
  <StateGrid>
    <State label="Empty" align="fill"><SearchField placeholder="Search members" /></State>
    <State label="Filled" align="fill">
      <SearchField bind:value={filled} placeholder="Search projects" />
    </State>
    <State label="Shortcut" align="fill">
      <SearchField placeholder="Search everything" shortcut="⌘K" />
    </State>
    <State label="Small" align="fill">
      <SearchField size="sm" placeholder="Filter series" />
    </State>
    <State label="Loading" align="fill">
      <SearchField value="rota" placeholder="Search invoices" loading />
    </State>
    <State label="Disabled" align="fill">
      <SearchField placeholder="Search backups" disabled />
    </State>
    <State label="Filters a list" align="fill">
      <div class="grid gap-2">
        <SearchField bind:value={query} placeholder="Search repositories" />
        {@render results(query)}
      </div>
    </State>
    <State label="Nothing found" align="fill">
      <div class="grid gap-2">
        <SearchField bind:value={missing} placeholder="Search templates" />
        {@render results(missing)}
      </div>
    </State>
    <State label="Long text" align="fill"
      ><div class="w-full min-w-0" data-allow-clip>
        <SearchField bind:value={long} placeholder="Search images" />
      </div></State
    >
  </StateGrid>

  {#snippet good()}
    <div class="w-full max-w-60"><SearchField placeholder="Search members" /></div>
  {/snippet}
  {#snippet bad()}
    <div class="w-full max-w-60"><Input icon={Search} placeholder="Type here to search" /></div>
  {/snippet}
</ComponentDoc>
