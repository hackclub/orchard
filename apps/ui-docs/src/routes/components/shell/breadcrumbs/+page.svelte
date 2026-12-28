<script lang="ts">
  import { Breadcrumbs } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { House } from 'lucide-svelte';

  const props = [
    {
      name: 'crumbs',
      type: '{ label, href?, icon? }[]',
      description: 'The way here, from the top. The last one is this page.'
    },
    {
      name: 'label',
      type: 'string',
      default: 'Breadcrumb',
      description: 'Name for screen readers.'
    },
    { name: 'mono', type: 'boolean', default: 'false', description: 'For file paths.' }
  ];

  const keys = [{ keys: ['Tab'], action: 'Moves between links' }];
</script>

<ComponentDoc
  title="Breadcrumbs"
  {props}
  {keys}
  guide={['End with the page people are on.', 'Repeat the title as a link to itself.']}
>
  <StateGrid columns={2}>
    <State label="Two levels" align="fill">
      <Breadcrumbs
        crumbs={[{ label: 'Projects', href: '#projects' }, { label: 'North Pier' }]}
        label="Two levels"
      />
    </State>
    <State label="With an icon" align="fill">
      <Breadcrumbs
        crumbs={[
          { label: 'North Pier', href: '#pier', icon: House },
          { label: 'storefront', href: '#storefront' },
          { label: 'Settings' }
        ]}
        label="With an icon"
      />
    </State>
    <State label="File path" align="fill">
      <Breadcrumbs
        mono
        crumbs={[
          { label: 'app', href: '#app' },
          { label: 'src', href: '#src' },
          { label: 'index.ts' }
        ]}
        label="File path"
      />
    </State>
    <State label="Long names" align="fill">
      <Breadcrumbs
        crumbs={[
          { label: 'The Very Long Named Community Robotics Collective', href: '#org' },
          { label: 'background-image-processing-pipeline', href: '#app' },
          { label: 'nightly-invoice-export-with-timezones-7f3c91' }
        ]}
        label="Long names"
      />
    </State>
  </StateGrid>

  {#snippet good()}<Breadcrumbs
      crumbs={[{ label: 'Projects', href: '#projects' }, { label: 'North Pier' }]}
      label="Good"
    />{/snippet}
  {#snippet bad()}<Breadcrumbs
      crumbs={[{ label: 'North Pier', href: '#pier' }, { label: 'North Pier' }]}
      label="Bad"
    />{/snippet}
</ComponentDoc>
