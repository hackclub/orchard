<script lang="ts">
  import { AppIcon } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { logo } from '../samples';

  const props = [
    {
      name: 'name',
      type: 'string',
      description: 'Picks the colour, so the same name always looks the same.'
    },
    {
      name: 'kind',
      type: "'deployment' | 'database' | 'job' | 'project'",
      default: 'deployment',
      description: 'The symbol drawn when there is no picture.'
    },
    {
      name: 'icon',
      type: 'string | null',
      description: 'A picture. The symbol comes back when it fails to load.'
    },
    {
      name: 'size',
      type: "'xs' | 'sm' | 'md' | 'lg'",
      default: 'md',
      description: '20, 24, 36 or 44px.'
    }
  ];
</script>

<ComponentDoc
  title="App icon"
  {props}
  guide={['Show a real logo when there is one.', 'Pick the colour by hand.']}
>
  <StateGrid columns={2}>
    <State label="Kinds">
      <div class="flex flex-wrap items-center gap-3">
        <AppIcon name="storefront" /><AppIcon name="orders-primary" kind="database" /><AppIcon
          name="nightly-report"
          kind="job"
        /><AppIcon name="North Pier" kind="project" />
      </div>
    </State>
    <State label="Sizes">
      <div class="flex flex-wrap items-center gap-3">
        <AppIcon name="storefront" size="xs" /><AppIcon name="storefront" size="sm" /><AppIcon
          name="storefront"
        /><AppIcon name="storefront" size="lg" />
      </div>
    </State>
    <State label="Picture">
      <div class="flex flex-wrap items-center gap-3">
        <AppIcon name="cms" icon={logo} /><AppIcon name="cms" icon={logo} size="lg" />
      </div>
    </State>
    <State label="Picture that fails to load">
      <AppIcon name="web" icon="data:image/png;base64,AAAA" />
    </State>
    <State label="Colours by name">
      <div class="flex flex-wrap items-center gap-3">
        {#each ['api', 'web', 'mercury', 'billing', 'docs', 'lantern'] as name (name)}<AppIcon
            {name}
          />{/each}
      </div>
    </State>
    <State label="Projects by name">
      <div class="flex flex-wrap items-center gap-3">
        {#each ['api', 'web', 'mercury', 'billing', 'docs', 'lantern'] as name (name)}<AppIcon
            {name}
            kind="project"
          />{/each}
      </div>
    </State>
  </StateGrid>

  {#snippet good()}<AppIcon name="cms" icon={logo} size="lg" />{/snippet}
  {#snippet bad()}<AppIcon name="cms" size="lg" />{/snippet}
</ComponentDoc>
