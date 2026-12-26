<script lang="ts">
  import { Skeleton } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    { name: 'width', type: 'string', default: "'100%'", description: 'Any CSS width.' },
    { name: 'height', type: 'string', default: "'1rem'", description: 'Any CSS height.' },
    { name: 'rounded', type: 'string', default: "'0.5rem'", description: 'Any CSS radius.' }
  ];
</script>

<ComponentDoc
  title="Skeleton"
  description="Stands in for content that is loading, at the size the content will have."
  {props}
  guide={['Match the size of what is loading.', 'Fill the space with bars of one length.']}
>
  <div class="grid gap-6" data-allow-clip>
    <StateGrid>
      <State label="Line"><Skeleton /></State>
      <State label="Heading"><Skeleton width="60%" height="1.5rem" /></State>
      <State label="Round"><Skeleton width="2.5rem" height="2.5rem" rounded="50%" /></State>
    </StateGrid>
    <State label="List row">
      <div class="flex w-full items-center gap-3" aria-busy="true">
        <Skeleton width="2.5rem" height="2.5rem" rounded="50%" class="shrink-0" />
        <div class="grid min-w-0 flex-1 gap-2">
          <Skeleton width="40%" />
          <Skeleton width="70%" height="0.75rem" />
        </div>
      </div>
    </State>
  </div>

  {#snippet good()}
    <div class="flex w-full max-w-60 items-center gap-3">
      <Skeleton width="2.25rem" height="2.25rem" rounded="50%" class="shrink-0" />
      <div class="grid min-w-0 flex-1 gap-2">
        <Skeleton width="50%" /><Skeleton width="85%" height="0.75rem" />
      </div>
    </div>
  {/snippet}
  {#snippet bad()}
    <div class="grid w-full max-w-60 gap-2">
      <Skeleton /><Skeleton /><Skeleton /><Skeleton />
    </div>
  {/snippet}
</ComponentDoc>
