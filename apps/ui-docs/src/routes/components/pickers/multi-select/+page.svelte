<script lang="ts">
  import { Button, MultiSelect } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { LONG, people, repos } from '../samples';

  const longer = [{ value: LONG, label: LONG }, ...repos];
  const locked = repos.map((repo, i) => ({ ...repo, disabled: i === 1 }));

  let none = $state<string[]>([]);
  let two = $state(['storefront', 'receipts']);
  let many = $state(['storefront', 'receipts', 'stock-sync', 'press-site']);
  let who = $state(['jo']);
  let all = $state<string[]>([]);
  let some = $state(['storefront']);
  let long = $state([LONG]);

  let reviewers = $state(['priya']);
  let asked = $state('');
  let found = $state(people.slice(0, 3));
  let searching = $state(false);

  $effect(() => {
    const text = asked.trim().toLowerCase();
    searching = true;
    const timer = setTimeout(() => {
      found = text
        ? people.filter(({ label }) => label.toLowerCase().includes(text))
        : people.slice(0, 3);
      searching = false;
    }, 500);
    return () => clearTimeout(timer);
  });

  const props = [
    { name: 'values', type: 'string[]', description: 'The chosen values. Bindable.' },
    {
      name: 'options',
      type: 'DropdownOption[]',
      description: 'Value and label, with optional description, icon, mono and disabled.'
    },
    {
      name: 'labels',
      type: 'Record<string, string>',
      description: 'Names for values chosen before their options have loaded, by value.'
    },
    { name: 'label', type: 'string', description: 'Its name for screen readers.' },
    {
      name: 'onchange',
      type: '(values) => void',
      description: 'Called each time a box is ticked or cleared.'
    },
    {
      name: 'clearable',
      type: 'boolean',
      default: 'false',
      description: 'Adds a button that clears every choice.'
    },
    {
      name: 'summary',
      type: '(selected) => string',
      description: 'Text on the button. Two names or fewer are listed, more are counted.'
    },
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
      name: 'empty',
      type: 'string | Snippet<[query]>',
      default: 'Nothing found',
      description: 'Shown when no option matches.'
    },
    { name: 'size', type: "'sm' | 'md' | 'lg'", default: 'md', description: '28, 32 or 40px.' },
    { name: 'block', type: 'boolean', default: 'false', description: 'Fills the width.' },
    {
      name: 'leading, optionLeading, trailing, footer',
      type: 'Snippet',
      description: 'Content in the button, before and after each row, and under the list.'
    }
  ];

  const keys = [
    { keys: ['Enter', 'Space'], action: 'Opens the list' },
    { keys: ['↑', '↓'], action: 'Moves between options' },
    { keys: ['Enter'], action: 'Ticks or clears the option and keeps the list open' },
    { keys: ['Esc'], action: 'Clears the search, then closes the list' }
  ];
</script>

{#snippet everything()}
  <Button
    variant="ghost"
    size="sm"
    onclick={() => (all = all.length === repos.length ? [] : repos.map(({ value }) => value))}
  >
    {all.length === repos.length ? 'Clear all' : 'Choose all'}
  </Button>
{/snippet}

<ComponentDoc
  title="Multi select"
  {props}
  {keys}
  guide={['Name what is being chosen.', 'Hide what is chosen behind a vague label.']}
>
  <StateGrid>
    <State label="Nothing chosen">
      <MultiSelect
        bind:values={none}
        options={repos}
        label="Alerts for"
        placeholder="Choose projects"
      />
    </State>
    <State label="Two chosen">
      <MultiSelect bind:values={two} options={repos} label="Deploy to" />
    </State>
    <State label="Many chosen, can be cleared">
      <MultiSelect bind:values={many} options={repos} label="Back up" clearable />
    </State>
    <State label="Descriptions">
      <MultiSelect
        bind:values={who}
        options={people}
        label="Reviewers"
        searchPlaceholder="Search people"
      />
    </State>
    <State label="Own summary and an action">
      <MultiSelect
        bind:values={all}
        options={repos}
        label="Scope"
        placeholder="No repositories"
        summary={(chosen) => `${chosen.length} of ${repos.length} repositories`}
        footer={everything}
      />
    </State>
    <State label="Searches a server">
      <MultiSelect
        bind:values={reviewers}
        bind:query={asked}
        options={found}
        labels={{ priya: 'Priya Raman' }}
        label="Approvers"
        searchPlaceholder="Search people"
        filter={false}
        {searching}
      />
    </State>
    <State label="One option off">
      <MultiSelect bind:values={some} options={locked} label="Move" />
    </State>
    <State label="Small and large">
      <div class="flex flex-wrap items-center gap-2">
        <MultiSelect values={['receipts']} options={repos} label="Small" size="sm" />
        <MultiSelect values={['receipts']} options={repos} label="Large" size="lg" />
      </div>
    </State>
    <State label="Loading">
      <MultiSelect options={[]} label="Regions" placeholder="Choose regions" loading />
    </State>
    <State label="Empty">
      <MultiSelect
        options={[]}
        label="Domains"
        placeholder="Choose domains"
        empty="No domains yet"
      />
    </State>
    <State label="Nothing found">
      <MultiSelect options={repos} label="Archive" placeholder="Choose some" query="greenhouse" />
    </State>
    <State label="Disabled">
      <MultiSelect values={['receipts']} options={repos} label="Locked" disabled />
    </State>
    <State label="Long name"
      ><div class="w-full min-w-0" data-allow-clip>
        <MultiSelect bind:values={long} options={longer} label="Long repositories" />
      </div></State
    >
  </StateGrid>

  {#snippet good()}
    <MultiSelect options={repos} placeholder="Choose apps" />
  {/snippet}
  {#snippet bad()}
    <MultiSelect values={['receipts']} options={repos} summary={() => 'Options'} />
  {/snippet}
</ComponentDoc>
