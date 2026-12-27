<script lang="ts">
  import { Badge, Button, SearchPicker } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { GitBranch, Plus } from 'lucide-svelte';
  import { LONG, people, repos } from '../samples';

  const longer = [{ value: LONG, label: LONG }, ...repos];
  const branches = ['main', 'staging', 'release/2026-12'].map((name) => ({
    value: name,
    label: name
  }));

  let person = $state('jo');
  let branch = $state('main');
  let cleared = $state('receipts');
  let long = $state(LONG);
  let made = $state('');
  let results = $state(repos.slice(0, 3));
  let remote = $state('');
  let searching = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;

  $effect(() => {
    const text = remote.trim();
    clearTimeout(timer);
    searching = !!text;
    timer = setTimeout(() => {
      results = repos.filter(({ label }) => label.includes(text)).slice(0, 5);
      searching = false;
    }, 500);
    return () => clearTimeout(timer);
  });

  const props = [
    { name: 'value', type: 'string', description: 'The chosen value. Bindable.' },
    {
      name: 'options',
      type: 'DropdownOption[]',
      description: 'Value and label, with optional description, icon, mono and disabled.'
    },
    { name: 'label', type: 'string', description: 'Its name for screen readers.' },
    { name: 'query', type: 'string', description: 'What is typed in the search. Bindable.' },
    { name: 'open', type: 'boolean', description: 'Whether the list is open. Bindable.' },
    {
      name: 'filter',
      type: 'boolean',
      default: 'true',
      description: 'Turn it off when a server does the search.'
    },
    { name: 'loading', type: 'boolean', default: 'false', description: 'No options yet.' },
    {
      name: 'searching',
      type: 'boolean',
      default: 'false',
      description: 'Looking for more while the current options stay.'
    },
    {
      name: 'creatable',
      type: 'boolean',
      default: 'false',
      description: 'Offers what was typed as the first row. createLabel and oncreate go with it.'
    },
    {
      name: 'onclear',
      type: '() => void',
      description: 'Adds a clear button while something is chosen.'
    },
    {
      name: 'empty',
      type: 'string | Snippet<[query]>',
      default: 'Nothing found',
      description: 'Shown when no option matches.'
    },
    { name: 'size', type: "'sm' | 'md' | 'lg'", default: 'md', description: '28, 32 or 40px.' },
    { name: 'block', type: 'boolean', default: 'false', description: 'Fills the width.' },
    { name: 'width', type: 'string', description: 'Width of the list.' },
    {
      name: 'leading, optionLeading, trailing, footer',
      type: 'Snippet',
      description: 'Content in the button, before and after each row, and under the list.'
    }
  ];

  const keys = [
    { keys: ['Enter', 'Space'], action: 'Opens the list' },
    { keys: ['↑', '↓'], action: 'Moves between options' },
    { keys: ['Enter'], action: 'Picks the option' },
    { keys: ['Esc'], action: 'Clears the search, then closes the list' }
  ];
</script>

{#snippet branchIcon()}<GitBranch size={16} class="text-muted" />{/snippet}
{#snippet tag(option: { value: string })}
  {#if option.value === 'marlowe'}<Badge>Owner</Badge>{/if}
{/snippet}
{#snippet newRepo({ close }: { close: () => void })}
  <Button variant="ghost" size="sm" icon={Plus} onclick={close}>New repository</Button>
{/snippet}

<ComponentDoc
  title="Search picker"
  {props}
  {keys}
  guide={['Use it when the list is too long to read.', 'Put a search over three options.']}
>
  <StateGrid>
    <State label="Nothing chosen">
      <SearchPicker options={repos} label="Source" placeholder="Choose a repository" />
    </State>
    <State label="Descriptions and badges">
      <SearchPicker bind:value={person} options={people} label="Owner" trailing={tag} />
    </State>
    <State label="Icon, own value allowed">
      <SearchPicker
        bind:value={branch}
        options={branches}
        label="Branch"
        searchPlaceholder="Search or type a branch"
        leading={branchIcon}
        mono
        creatable
      />
    </State>
    <State label="Can be cleared">
      <SearchPicker
        bind:value={cleared}
        options={repos}
        label="Template"
        placeholder="No template"
        onclear={() => (cleared = '')}
      />
    </State>
    <State label="Small and large">
      <div class="flex flex-wrap items-center gap-2">
        <SearchPicker value="receipts" options={repos} label="Small" size="sm" />
        <SearchPicker value="receipts" options={repos} label="Large" size="lg" />
      </div>
    </State>
    <State label="Searches a server">
      <SearchPicker
        bind:value={made}
        bind:query={remote}
        options={results}
        label="Remote repository"
        placeholder="Find a repository"
        filter={false}
        {searching}
      />
    </State>
    <State label="Action under the list">
      <SearchPicker value="receipts" options={repos} label="Linked" footer={newRepo} />
    </State>
    <State label="Loading">
      <SearchPicker options={[]} label="Image" placeholder="Choose an image" loading />
    </State>
    <State label="Empty">
      <SearchPicker
        options={[]}
        label="Volume"
        placeholder="Choose a volume"
        empty="No volumes yet"
      />
    </State>
    <State label="Nothing found">
      <SearchPicker options={repos} label="Archive" placeholder="Choose one" query="greenhouse" />
    </State>
    <State label="Disabled">
      <SearchPicker value="receipts" options={repos} label="Locked" disabled />
    </State>
    <State label="Long name"
      ><div class="w-full min-w-0" data-allow-clip>
        <SearchPicker bind:value={long} options={longer} label="Long repository" />
      </div></State
    >
  </StateGrid>

  {#snippet good()}
    <SearchPicker options={repos} placeholder="Choose a repository" />
  {/snippet}
  {#snippet bad()}
    <SearchPicker options={branches} placeholder="Search small, medium or large" />
  {/snippet}
</ComponentDoc>
