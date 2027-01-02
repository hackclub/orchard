<script lang="ts">
  import { Button, LoadingBar } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { LONG } from '../demo';

  let value = $state<number | null>(null);

  function play() {
    value = 0;
    const timer = setInterval(() => {
      value = Math.min(1, (value ?? 0) + 0.2);
      if (value === 1) {
        clearInterval(timer);
        setTimeout(() => (value = null), 600);
      }
    }, 400);
  }

  const props = [
    {
      name: 'value',
      type: 'number | null',
      default: 'null',
      description: 'From 0 to 1. Null when that is unknown.'
    },
    {
      name: 'label',
      type: 'string',
      description:
        'What is measured, like "Usage this week". "Loading usage" only while the length is unknown.'
    },
    {
      name: 'labelHidden',
      type: 'boolean',
      default: 'false',
      description: 'Keeps the label for screen readers only.'
    },
    {
      name: 'detail',
      type: 'string',
      description: 'How much is done, like 3 of 7 days. Hidden while the value is unknown.'
    },
    {
      name: 'tone',
      type: "'neutral' | 'accent' | 'success' | 'warning' | 'error'",
      default: "'neutral'",
      description: 'Colour of the bar. Red is only for failed.'
    },
    {
      name: 'delay',
      type: 'number',
      default: '300',
      description: 'Milliseconds to wait before it appears, so quick loads show nothing.'
    }
  ];
</script>

<ComponentDoc
  title="Loading bar"
  truncates
  {props}
  guide={['Use it where a chart or a report is about to appear.', 'Use it for a single button.']}
>
  <StateGrid>
    <State label="Unknown length" align="fill"
      ><div class="w-full" data-allow-clip>
        <LoadingBar delay={0} label="Loading usage" />
      </div></State
    >
    <State label="Known length" align="fill">
      <LoadingBar delay={0} label="Usage this week" value={0.4} />
    </State>
    <State label="With a detail" align="fill">
      <LoadingBar delay={0} label="Usage this week" detail="3 of 7 days" value={3 / 7} />
    </State>
    <State label="Done" align="fill">
      <LoadingBar delay={0} label="Usage this week" detail="7 of 7 days" value={1} />
    </State>
    {#each ['accent', 'success', 'warning'] as const as tone (tone)}
      <State label="Tone {tone}" align="fill">
        <LoadingBar delay={0} label="Usage this week" detail="3 of 7 days" value={3 / 7} {tone} />
      </State>
    {/each}
    <State label="Failed" align="fill">
      <LoadingBar
        delay={0}
        label="Couldn't load usage"
        detail="3 of 7 days"
        value={3 / 7}
        tone="error"
      />
    </State>
    <State label="Failed before it started" align="fill">
      <LoadingBar delay={0} label="Couldn't load usage" tone="error" />
    </State>
    <State label="Label hidden" align="fill">
      <LoadingBar delay={0} label="Memory this week" labelHidden value={0.7} />
    </State>
    <State label="Live" align="fill">
      <div class="flex items-center gap-4">
        <Button size="sm" disabled={value !== null} onclick={play}>Load usage</Button>
        <div class="min-w-0 flex-1">
          {#if value !== null}<LoadingBar
              delay={0}
              label="Usage this week"
              labelHidden
              {value}
            />{/if}
        </div>
      </div>
    </State>
    <State label="Long text" align="fill">
      <LoadingBar delay={0} label="Usage of {LONG}" detail="12 of 30 days" value={0.4} />
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="w-full max-w-60"><LoadingBar delay={0} label="Usage this week" value={0.5} /></div>
  {/snippet}
  {#snippet bad()}
    <div class="grid w-full max-w-60 gap-3">
      <Button disabled>Save changes</Button>
      <LoadingBar delay={0} label="Please wait" value={0.5} />
    </div>
  {/snippet}
</ComponentDoc>
