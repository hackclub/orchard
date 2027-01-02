<script lang="ts">
  import { Button, Metric, Sparkline } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    {
      name: 'values',
      type: '(number | null)[]',
      description: 'Oldest first. null leaves a gap.'
    },
    {
      name: 'variant',
      type: "'area' | 'line' | 'bar' | 'winloss'",
      default: "'area'",
      description: 'winloss shows only which side of base each value is on.'
    },
    {
      name: 'markers',
      type: "boolean | ('min' | 'max' | 'last')[]",
      default: 'false',
      description: 'Dots on the lowest, highest and newest value.'
    },
    {
      name: 'band',
      type: '[low: number, high: number]',
      description: 'A quiet range behind the line, such as normal.'
    },
    {
      name: 'previous',
      type: '(number | null)[]',
      description: 'An earlier period, dotted.'
    },
    {
      name: 'base',
      type: 'number',
      default: '0',
      description: 'Where bars start, and what wins and losses are against.'
    },
    {
      name: 'delta, better',
      type: "boolean, 'up' | 'down' | 'neither'",
      default: 'false',
      description: 'The change beside it, and which way is good.'
    },
    {
      name: 'live',
      type: 'boolean',
      default: 'false',
      description: 'A beating dot on the newest value.'
    },
    {
      name: 'formatIndex',
      type: '(index: number) => string',
      description: 'Names the time picked. With it, a callout shows the value.'
    },
    { name: 'color', type: 'string', description: 'A series colour, in place of a tone.' },
    {
      name: 'tone',
      type: "'accent' | 'neutral' | 'success' | 'warning' | 'error'",
      default: "'neutral'",
      description: 'Colour of the line.'
    },
    { name: 'height', type: 'number', default: '24', description: 'In pixels.' },
    {
      name: 'label',
      type: 'string',
      description: 'Accessible name. Without one it is hidden from screen readers.'
    },
    {
      name: 'interactive',
      type: 'boolean',
      default: 'false',
      description: 'Picks values with a pointer or the arrow keys.'
    },
    {
      name: 'format',
      type: '(value: number) => string',
      default: 'String',
      description: 'How a picked value is read aloud.'
    },
    {
      name: 'onscrub',
      type: '(index: number | null) => void',
      description: 'The picked value, or null when it ends.'
    }
  ];

  const keys = [
    { keys: ['←', '→'], action: 'Picks the previous or next value' },
    { keys: ['Home', 'End'], action: 'Picks the first or last value' },
    { keys: ['Escape'], action: 'Stops picking' }
  ];

  const values = [32, 44, 38, 56, 62, 48, 70, 82, 76, 94];
  let shown = $state.raw(values);
  let recent = $state.raw(values);
  const errors = [0, 0, 0, 2, 0, 0, 14, 9, 3, 0];
  const gap = [40, 44, 38, 42, null, null, 51, 48, 53, 50];
</script>

<ComponentDoc
  title="Sparkline"
  {props}
  {keys}
  guide={['Put a number and a period beside it.', 'Leave people to guess the scale.']}
>
  <StateGrid>
    <State align="fill" label="Accent"><Sparkline {values} tone="accent" /></State>
    <State align="fill" label="Neutral"><Sparkline {values} /></State>
    <State align="fill" label="Success"><Sparkline {values} tone="success" /></State>
    <State align="fill" label="Warning"><Sparkline {values} tone="warning" /></State>
    <State align="fill" label="Error"><Sparkline values={errors} tone="error" /></State>
    <State align="fill" label="Missing values"><Sparkline values={gap} /></State>
    <State align="fill" label="All zero"><Sparkline values={[0, 0, 0, 0]} tone="neutral" /></State>
    <State align="fill" label="Interactive">
      <Sparkline {values} interactive label="Requests by day" />
    </State>
    <State align="fill" label="Interactive, fewer values">
      <div class="grid gap-3">
        <Sparkline values={recent} interactive label="Requests by day" />
        <div>
          <Button
            size="sm"
            onclick={() => (recent = recent === values ? values.slice(0, 4) : values)}
            >{recent === values ? 'Show 4 days' : 'Show 10 days'}</Button
          >
        </div>
      </div>
    </State>
    <State align="fill" label="Taller"><Sparkline {values} height={56} /></State>
    <State align="fill" label="One value"><Sparkline values={[40]} /></State>
    <State align="fill" label="Changes">
      <div class="grid gap-3">
        <Sparkline values={shown} height={40} tone="accent" label="Requests by day" />
        <div>
          <Button size="sm" onclick={() => (shown = [...shown].reverse())}>New values</Button>
        </div>
      </div>
    </State>
    <State align="fill" label="Line"><Sparkline {values} variant="line" /></State>
    <State align="fill" label="Bars"><Sparkline {values} variant="bar" /></State>
    <State align="fill" label="Wins and losses">
      <Sparkline values={[3, 5, -2, 4, -1, -6, 2, 0, 7, 4]} variant="winloss" tone="success" />
    </State>
    <State align="fill" label="Lowest, highest and newest">
      <Sparkline {values} markers height={32} />
    </State>
    <State align="fill" label="Normal range">
      <Sparkline {values} band={[40, 70]} height={32} variant="line" />
    </State>
    <State align="fill" label="Against last week">
      <Sparkline {values} previous={values.map((value, i) => value * 0.7 + i)} height={32} />
    </State>
    <State align="fill" label="With the change">
      <Sparkline {values} delta better="up" tone="success" />
    </State>
    <State align="fill" label="Tiny">
      <Sparkline {values} height={12} />
    </State>
    <State align="fill" label="Tiny with a picked value">
      <div class="grid w-24 gap-3">
        {#each [12, 14, 24, 28] as height (height)}
          <Sparkline {values} {height} interactive label="{height} pixels tall" />
        {/each}
      </div>
    </State>
    <State align="fill" label="Below zero">
      <Sparkline values={[-40, 25, -10, 60, -80, 35, -80]} variant="bar" />
    </State>
    <State align="fill" label="No values"><Sparkline values={[]} /></State>
    <State align="fill" label="Many values">
      <Sparkline
        values={Array.from({ length: 240 }, (_, i) => 50 + 30 * Math.sin(i / 9) + (i % 7) * 3)}
        interactive
        label="Requests by minute"
      />
    </State>
    <State align="fill" label="Own colour">
      <Sparkline {values} color="var(--hue-pink)" height={32} />
    </State>
  </StateGrid>

  {#snippet good()}
    <Metric class="w-full max-w-48" label="Failed requests" value={14} detail="Last 10 days">
      {#snippet chart()}<Sparkline values={errors} tone="error" />{/snippet}
    </Metric>
  {/snippet}
  {#snippet bad()}
    <div class="w-full max-w-48"><Sparkline values={errors} tone="error" /></div>
  {/snippet}
</ComponentDoc>
