<script lang="ts">
  import { Button, IconButton, ProjectSpotlight } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { ExternalLink } from 'lucide-svelte';
  import { pictured, projects } from '../samples';
  import Stage from '../Stage.svelte';

  const props = [
    {
      name: 'items',
      type: 'ProjectSpotlightItem[]',
      description: 'Name, picture, status and apps for each project.'
    },
    {
      name: 'variant',
      type: "'spotlight' | 'banner'",
      default: 'spotlight',
      description: 'A rounded panel, or art across the whole page.'
    },
    { name: 'size', type: "'lg' | 'md'", default: 'lg', description: 'How tall it is.' },
    {
      name: 'primary',
      type: '{ label, href?, icon? }',
      description: 'The main button. It opens the project without one.'
    },
    { name: 'tools', type: 'Snippet', description: 'More buttons beside it.' },
    { name: 'label', type: 'string', description: 'Name for screen readers.' }
  ];

  const keys = [
    { keys: ['←', '→'], action: 'Shows the other projects' },
    { keys: ['Enter'], action: 'Opens the project' }
  ];
</script>

<ComponentDoc
  title="Project spotlight"
  {props}
  {keys}
  guide={['Lead with the project that needs help.', 'Show more than five.']}
>
  <StateGrid columns={1}>
    <State label="Several projects" align="fill">
      <ProjectSpotlight items={projects} label="Several projects" />
    </State>
    <State label="One project, medium" align="fill">
      <ProjectSpotlight items={projects.slice(1, 2)} size="md" label="One project" />
    </State>
    <State label="With a picture" align="fill">
      <ProjectSpotlight items={[pictured]} size="md" label="With a picture" />
    </State>
    <State label="Own button and tools" align="fill">
      <ProjectSpotlight
        items={projects.slice(2)}
        size="md"
        primary={{ label: 'Visit', href: '#visit', icon: ExternalLink }}
        label="Own button"
        >{#snippet tools()}<Button variant="media">New app</Button>{/snippet}</ProjectSpotlight
      >
    </State>
    <State label="Banner" align="fill">
      <Stage height={520}
        ><ProjectSpotlight items={projects.slice(0, 1)} variant="banner" label="Banner" /></Stage
      >
    </State>
  </StateGrid>

  {#snippet good()}<div class="w-full">
      <ProjectSpotlight items={projects.slice(0, 1)} size="md" label="Good" />
    </div>{/snippet}
  {#snippet bad()}<div class="w-full">
      <ProjectSpotlight
        items={[...projects, ...projects.map((p) => ({ ...p, id: `${p.id}-2` }))]}
        size="md"
        label="Bad"
      />
    </div>{/snippet}
</ComponentDoc>
