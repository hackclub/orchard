<script lang="ts">
  import { StepLogs } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { LOGS } from '../demo';

  let count = $state(1);
  const live = $derived(
    Array.from({ length: count }, (_, i) => `processed ${(i + 1) * 128} records`).join('\n')
  );
  const more = () => (count += 1);

  const ESC = String.fromCharCode(27);
  const COLORS = [
    `2026-01-14T23:58:07.120Z ${ESC}[38;5;208mvite${ESC}[0m building for production`,
    `2026-01-14T23:58:09.480Z ${ESC}[1;38;2;46;160;67m\u2713${ESC}[0m 1,204 modules transformed`,
    `2026-01-15T00:00:02.015Z ${ESC}[43m WARN ${ESC}[0m ${ESC}[33mone chunk is over 500 kB`,
    `2026-01-15T00:00:02.016Z split it with a dynamic import${ESC}[0m`,
    '2026-01-15T00:00:03.500Z next build at 2026-01-15T06:00:00Z'
  ].join('\n');
  const shape = new Intl.DateTimeFormat('en-GB', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZone: 'UTC'
  });
  const utc = (time: number) => `${shape.format(time)} UTC`;

  const STAMP = /\d{4}-\d\d-\d\dT[\d:.]+Z/g;
  const inline = (text: string) => text.replace(STAMP, (stamp) => utc(Date.parse(stamp)));

  const props = [
    {
      name: 'text',
      type: 'string | null',
      description: 'Output so far. Null while it loads, empty when there is none.'
    },
    {
      name: 'running',
      type: 'boolean',
      default: 'false',
      description: 'Marks the output as live. It follows the end until you scroll up.'
    },
    {
      name: 'truncated',
      type: 'boolean',
      default: 'false',
      description: 'Says that older output was cut.'
    },
    { name: 'loading', type: 'boolean', default: 'false', description: 'Turns the refresh icon.' },
    {
      name: 'height',
      type: 'string',
      description: 'Any CSS height. Without it, it grows with the output up to 26rem.'
    },
    {
      name: 'filename',
      type: 'string',
      default: "'output'",
      description: 'Name of the download, without .log.'
    },
    {
      name: 'formatTime',
      type: '(time: number) => string',
      description: 'Writes the time of a line, for example in UTC. Without it, local HH:MM:SS.'
    },
    {
      name: 'formatText',
      type: '(text: string) => string',
      description:
        'Changes how the words of a line are drawn. Search looks at the drawn words. Copy and download keep the original.'
    },
    {
      name: 'expanded',
      type: 'boolean',
      default: 'false',
      description: 'Covers the window. Can be bound.'
    },
    { name: 'onrefresh', type: '() => void', description: 'Adds a refresh button.' },
    {
      name: 'children',
      type: 'Snippet',
      description: 'Draws the lines yourself. Colors in text already work without it.'
    }
  ];
</script>

<ComponentDoc
  title="Step logs"
  {props}
  guide={[
    'Use it for the output of one step.',
    'Use it for app logs. They have times, sources and more than one step.'
  ]}
>
  <StateGrid columns={2}>
    <State label="Finished" align="fill"><StepLogs text={LOGS} /></State>
    <State label="Running" align="fill"><StepLogs text={live} running onrefresh={more} /></State>
    <State label="Loading" align="fill"><StepLogs text={null} loading onrefresh={more} /></State>
    <State label="No output" align="fill"><StepLogs text="" /></State>
    <State label="Long text" align="fill"
      ><StepLogs truncated text={`${LOGS}\nhttps://example.com/${'segment/'.repeat(24)}`} /></State
    >
    <State label="Times in UTC, 256 colors" align="fill"
      ><StepLogs text={COLORS} formatTime={utc} formatText={inline} /></State
    >
    <State label="Running, no output yet" align="fill"><StepLogs text="" running /></State>
    <State label="Fixed height" align="fill"
      ><StepLogs height="8rem" text={Array(40).fill(LOGS).join('\n')} /></State
    >
    <State label="Own lines" align="fill"
      ><StepLogs text={LOGS}
        >{#each LOGS.split('\n') as line, i (i)}<span class:text-muted={i === 0}>{line}</span
          >{'\n'}{/each}</StepLogs
      ></State
    >
  </StateGrid>

  {#snippet good()}<div class="w-full"><StepLogs text={LOGS} /></div>{/snippet}
  {#snippet bad()}<div class="w-full">
      <StepLogs text={'GET / 200\nGET /health 200\nGET /cart 500'} />
    </div>{/snippet}
</ComponentDoc>
