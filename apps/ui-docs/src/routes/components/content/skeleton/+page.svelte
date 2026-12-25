<script lang="ts">
  import { Card, Skeleton } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const usage = `<script>
  import { Skeleton } from '@orchardlabs/ui';
${'</'}script>

<div aria-busy="true">
  <Skeleton width="60%" height="1.25rem" />
  <Skeleton width="100%" />
</div>`;

  const props = [
    { name: 'width', type: 'string', default: "'100%'", description: 'Any CSS width.' },
    { name: 'height', type: 'string', default: "'1rem'", description: 'Any CSS height.' },
    { name: 'rounded', type: 'string', default: "'0.5rem'", description: 'Any CSS radius.' }
  ];
</script>

<ComponentDoc
  title="Skeleton"
  description="Stands in for content that is loading, at the size the content will have."
  {usage}
  {props}
>
  <div class="grid gap-6" data-allow-clip>
    <StateGrid>
      <State label="line"><Skeleton /></State>
      <State label="heading"><Skeleton width="60%" height="1.5rem" /></State>
      <State label="round"><Skeleton width="2.5rem" height="2.5rem" rounded="50%" /></State>
    </StateGrid>
    <Card>
      <div class="flex items-center gap-3" aria-busy="true">
        <Skeleton width="2.5rem" height="2.5rem" rounded="0.625rem" class="shrink-0" />
        <div class="grid min-w-0 flex-1 gap-2">
          <Skeleton width="40%" height="1rem" />
          <Skeleton width="70%" height="0.75rem" />
        </div>
      </div>
    </Card>
  </div>
</ComponentDoc>
