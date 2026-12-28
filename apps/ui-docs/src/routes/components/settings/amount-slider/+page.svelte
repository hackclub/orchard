<script lang="ts">
  import { AmountSlider } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    { name: 'label', type: 'string', description: 'Name above the slider.' },
    {
      name: 'value',
      type: 'number | null',
      default: 'null',
      description: 'The amount, bindable. Null uses the fallback.'
    },
    { name: 'stops', type: 'number[]', description: 'Amounts the slider lands on.' },
    {
      name: 'marks',
      type: 'number[]',
      description: 'Labels under the track. Picked from the stops when left out.'
    },
    {
      name: 'fitMarks',
      type: 'boolean',
      default: 'false',
      description: 'Hides middle labels that would touch another one.'
    },
    { name: 'format', type: '(n: number) => string', description: 'Turns an amount into text.' },
    {
      name: 'parse',
      type: '(text: string) => number | null',
      description: 'Reads a typed amount.'
    },
    {
      name: 'fallback',
      type: 'number | null',
      default: 'null',
      description: 'Amount used while value is null.'
    },
    {
      name: 'fallbackLabel',
      type: 'string',
      default: "'Default'",
      description: 'Name of the fallback.'
    },
    {
      name: 'limit',
      type: 'number | null',
      default: 'null',
      description: 'Most that can be picked.'
    },
    {
      name: 'limitLabel',
      type: 'string',
      default: "'Your limit'",
      description: 'Name of the limit in the error.'
    },
    {
      name: 'exhaustedText',
      type: 'string',
      default: "'Nothing left'",
      description: 'Shown when the limit is 0.'
    },
    {
      name: 'usage',
      type: 'number | null',
      default: 'null',
      description: 'Amount in use now, drawn on the track.'
    },
    {
      name: 'recommended',
      type: 'number | null',
      default: 'null',
      description: 'Suggested amount, marked in green.'
    },
    { name: 'disabled', type: 'boolean', default: 'false', description: 'Blocks changes.' },
    {
      name: 'onchange',
      type: '(value: number | null) => void',
      description: 'Called on every new amount.'
    }
  ];
  const keys = [
    { keys: ['→', '↑'], action: 'Moves to the next stop.' },
    { keys: ['←', '↓'], action: 'Moves to the previous stop.' },
    { keys: ['Home', 'End'], action: 'Goes to the smallest or largest amount.' },
    { keys: ['Enter'], action: 'Applies a typed amount.' },
    { keys: ['Esc'], action: 'Drops a typed amount.' }
  ];

  const MB = 1024 ** 2;
  const stops = [128, 256, 512, 1024, 2048, 4096, 8192].map((n) => n * MB);
  const format = (n: number) =>
    n >= 1024 * MB ? `${Number((n / 1024 / MB).toFixed(1))} GB` : `${Math.round(n / MB)} MB`;
  const parse = (text: string) => {
    const [, amount, unit] = text.match(/^([\d.]+)\s*(mb|gb)?$/i) ?? [];
    if (!amount) return null;
    return Number(amount) * (unit?.toLowerCase() === 'gb' ? 1024 : 1) * MB;
  };
  const marks = [128 * MB, 1024 * MB, 4096 * MB];
  const memory = { stops, marks, format, parse };
  const cpuStops = [100, 250, 500, 1000, 2000, 4000, 8000, 12000];
  const cpu = {
    stops: cpuStops,
    format: (n: number) => `${n / 1000} CPU`,
    parse: (text: string) => (parseFloat(text) ? parseFloat(text) * 1000 : null)
  };
  let picked = $state<number | null>(1024 * MB);
</script>

<ComponentDoc
  title="Amount slider"
  {props}
  {keys}
  guide={['Show what is in use now.', 'Leave people to guess what they need.']}
>
  <StateGrid columns={2}>
    <State align="fill" label="With a limit and usage"
      ><AmountSlider
        label="Memory"
        {...memory}
        bind:value={picked}
        limit={4096 * MB}
        fallback={512 * MB}
        usage={300 * MB}
      /></State
    >
    <State align="fill" label="Fallback"
      ><AmountSlider
        label="Memory"
        {...memory}
        fallback={512 * MB}
        fallbackLabel="Team default"
      /></State
    >
    <State align="fill" label="Recommended"
      ><AmountSlider
        label="Memory"
        {...memory}
        value={2048 * MB}
        fallback={512 * MB}
        usage={300 * MB}
        recommended={512 * MB}
      /></State
    >
    <State align="fill" label="Error, over the limit"
      ><AmountSlider label="Memory" {...memory} value={4096 * MB} limit={2048 * MB} /></State
    >
    <State align="fill" label="Nothing left"
      ><AmountSlider
        label="Memory"
        {...memory}
        value={1024 * MB}
        limit={0}
        fallback={512 * MB}
        exhaustedText="All 8 GB in your plan are in use"
      /></State
    >
    <State align="fill" label="Disabled, while saving"
      ><AmountSlider label="Memory" {...memory} value={1024 * MB} disabled /></State
    >
    <State align="fill" label="Long label"
      ><AmountSlider
        label="Memory for every worker in the background queue"
        {...memory}
        value={1024 * MB}
        fallback={512 * MB}
        fallbackLabel="Organization default"
      /></State
    >
    <State align="fill" label="Long end labels"
      ><AmountSlider label="CPU" {...cpu} value={2000} limit={50750} fitMarks /></State
    >
  </StateGrid>

  {#snippet good()}<div class="w-full max-w-72">
      <AmountSlider label="Memory" {...memory} value={1024 * MB} usage={300 * MB} />
    </div>{/snippet}
  {#snippet bad()}<div class="w-full max-w-72">
      <AmountSlider label="Memory" {...memory} value={1024 * MB} />
    </div>{/snippet}
</ComponentDoc>
