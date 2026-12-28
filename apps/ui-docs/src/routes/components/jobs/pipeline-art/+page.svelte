<script lang="ts">
  import { EmptyState, StepPipeline, PipelineArt } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { plan } from '../demo';
</script>

<ComponentDoc
  title="Pipeline art"
  truncates
  props={[]}
  guide={[
    'Use it as the icon of the empty jobs list.',
    'Use it where there are real steps to show.'
  ]}
>
  <StateGrid columns={2}>
    <State label="Alone" align="fill"><PipelineArt /></State>
    <State label="In an empty state" align="fill"
      ><EmptyState
        title="No jobs yet"
        description="Scripts, commands and containers on a schedule or on demand."
        >{#snippet icon()}<PipelineArt />{/snippet}</EmptyState
      ></State
    >
  </StateGrid>

  {#snippet good()}<EmptyState title="No jobs yet"
      >{#snippet icon()}<PipelineArt />{/snippet}</EmptyState
    >{/snippet}
  {#snippet bad()}<div class="grid w-full gap-3" data-truncates>
      <PipelineArt /><StepPipeline steps={plan().slice(0, 1)} />
    </div>{/snippet}
</ComponentDoc>
