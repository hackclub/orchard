<script lang="ts">
  import { Button, SectionTitle } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    { name: 'title', type: 'string', description: 'Heading of the section.' },
    { name: 'count', type: 'number', description: 'How many things are below.' },
    {
      name: 'size',
      type: "'sm' | 'md'",
      default: "'sm'",
      description: 'Small labels a group inside a form or panel. Medium starts a part of a page.'
    },
    {
      name: 'level',
      type: '2 | 3 | 4',
      default: '2',
      description: 'Heading level, to match the outline of the page.'
    },
    { name: 'actions', type: 'Snippet', description: 'Small buttons at the end.' }
  ];
</script>

<ComponentDoc
  title="Section title"
  {props}
  guide={['Name what is below.', 'Explain the section in its title.']}
>
  <StateGrid columns={2}>
    <State label="Small" align="fill"><SectionTitle level={3} title="Who can sign in" /></State>
    <State label="Medium" align="fill">
      <SectionTitle level={3} title="Who can sign in" size="md" />
    </State>
    <State label="Count" align="fill">
      <SectionTitle level={3} title="Shared variables" size="md" count={12} />
    </State>
    <State label="Actions" align="fill">
      <SectionTitle level={3} title="Restore tests" size="md" count={3}>
        {#snippet actions()}<Button size="sm">Run test</Button>{/snippet}
      </SectionTitle>
    </State>
    <State label="Long text" align="fill">
      <SectionTitle
        level={3}
        title="Variables shared by every app in the production and preview environments"
        size="md"
        count={128}
      >
        {#snippet actions()}<Button size="sm">Add variable</Button>{/snippet}
      </SectionTitle>
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="w-full"><SectionTitle level={3} title="Domains" size="md" count={2} /></div>
  {/snippet}
  {#snippet bad()}
    <div class="w-full">
      <SectionTitle level={3} title="Here are the domains this app uses" size="md" />
    </div>
  {/snippet}
</ComponentDoc>
