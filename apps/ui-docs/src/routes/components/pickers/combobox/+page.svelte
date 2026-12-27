<script lang="ts">
  import { Avatar, Combobox } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { UserPlus } from 'lucide-svelte';
  import { LONG, people, repos } from '../samples';

  const longer = [{ value: LONG, label: LONG }, ...repos];
  const locked = repos.map((repo, i) => ({ ...repo, disabled: i === 0 }));

  let picked = $state('storefront');
  let cleared = $state('receipts');
  let invited = $state('');
  let typed = $state('');
  let member = $state('');
  let long = $state(LONG);

  const props = [
    { name: 'value', type: 'string', description: 'The chosen value. Bindable.' },
    { name: 'query', type: 'string', description: 'What is in the field. Bindable.' },
    {
      name: 'options',
      type: 'DropdownOption[]',
      description: 'Value and label, with optional description, icon, mono and disabled.'
    },
    { name: 'placeholder', type: 'string', default: 'Search', description: 'Shown when empty.' },
    { name: 'label', type: 'string', description: 'Its name for screen readers.' },
    { name: 'icon', type: 'IconComponent', default: 'Search', description: 'Before the text.' },
    { name: 'size', type: "'md' | 'lg'", default: 'md', description: '32 or 40px high.' },
    {
      name: 'creatable',
      type: 'boolean',
      default: 'false',
      description: 'Offers what was typed as the first row. createLabel and oncreate go with it.'
    },
    {
      name: 'empty',
      type: 'string | Snippet<[query]>',
      default: 'No matches',
      description: 'Shown when no option matches.'
    },
    { name: 'loading', type: 'boolean', default: 'false', description: 'Shows a spinner.' },
    { name: 'disabled', type: 'boolean', default: 'false', description: 'Turns it off.' },
    { name: 'onclear', type: '() => void', description: 'Adds a clear button.' },
    {
      name: 'leading, trailing',
      type: 'Snippet<[option]>',
      description: 'Content before and after each row.'
    }
  ];

  const keys = [
    { keys: ['↑', '↓'], action: 'Opens the list and moves between options' },
    { keys: ['Enter'], action: 'Picks the option' },
    { keys: ['Esc'], action: 'Closes the list, then clears the field' }
  ];
</script>

{#snippet face(option: { label: string })}<Avatar
    user={{ name: option.label }}
    size={20}
  />{/snippet}

<ComponentDoc
  title="Combobox"
  {props}
  {keys}
  guide={['Say what can be typed.', 'Leave people guessing what it takes.']}
>
  <StateGrid>
    <State label="Chosen" align="fill">
      <Combobox bind:value={picked} options={repos} label="Repository" />
    </State>
    <State label="Descriptions and faces" align="fill">
      <Combobox
        bind:value={member}
        options={people}
        label="Member"
        placeholder="Name or email"
        leading={face}
      />
    </State>
    <State label="Large, own value allowed" align="fill">
      <Combobox
        bind:value={invited}
        bind:query={typed}
        options={people}
        label="Invite"
        placeholder="Name or email"
        size="lg"
        icon={UserPlus}
        creatable
        createLabel={(text) => `Invite ${text}`}
        oncreate={(text) => (typed = text)}
      />
    </State>
    <State label="Can be cleared" align="fill">
      <Combobox
        bind:value={cleared}
        options={repos}
        label="Template"
        placeholder="No template"
        onclear={() => (cleared = '')}
      />
    </State>
    <State label="One option off" align="fill">
      <Combobox options={locked} label="Move to" placeholder="Choose a project" />
    </State>
    <State label="Loading" align="fill">
      <Combobox options={[]} label="Image" placeholder="Loading images" loading />
    </State>
    <State label="Empty" align="fill">
      <Combobox options={[]} label="Volume" placeholder="Choose a volume" empty="No volumes yet" />
    </State>
    <State label="Nothing found" align="fill">
      <Combobox options={repos} label="Archive" placeholder="Try greenhouse" />
    </State>
    <State label="Disabled" align="fill">
      <Combobox value="receipts" options={repos} label="Locked" disabled />
    </State>
    <State label="Long name" align="fill"
      ><div class="w-full min-w-0" data-allow-clip>
        <Combobox bind:value={long} options={longer} label="Long repository" />
      </div></State
    >
  </StateGrid>

  {#snippet good()}
    <div class="w-full max-w-60"><Combobox options={people} placeholder="Name or email" /></div>
  {/snippet}
  {#snippet bad()}
    <div class="w-full max-w-60"><Combobox options={people} placeholder="Select" /></div>
  {/snippet}
</ComponentDoc>
