<script lang="ts">
  import { SERIES_COLORS, SeriesTable } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { bytes, LONG_NAME } from '../samples';

  const props = [
    {
      name: 'rows',
      type: 'SeriesRow[]',
      description:
        'Each has an id, label, color, avg, min, max and value, and can have a share or a finding.'
    },
    { name: 'format', type: '(value: number) => string', description: 'Writes a value.' },
    { name: 'label', type: 'string', description: 'Names the table.' },
    {
      name: 'valueLabel',
      type: 'string',
      default: "'Now'",
      description: 'Over the last value.'
    },
    {
      name: 'avgLabel',
      type: 'string',
      default: "'Avg'",
      description: 'Over the first value.'
    },
    {
      name: 'shares',
      type: 'boolean',
      default: 'false',
      description: 'Adds the part of the whole.'
    },
    {
      name: 'sortable',
      type: 'boolean',
      default: 'false',
      description: 'A click on a column heading sorts by it.'
    },
    {
      name: 'hideable',
      type: 'boolean',
      default: 'true',
      description: 'A switch beside each name.'
    },
    {
      name: 'pickable',
      type: 'boolean',
      default: 'true',
      description: 'A click on a name keeps only that series. Turn off when no chart follows.'
    },
    {
      name: 'isolated',
      type: 'string | null',
      default: 'null',
      description: 'The only series shown. Can be bound.'
    },
    {
      name: 'hidden',
      type: 'string[]',
      default: '[]',
      description: 'Series switched off. Can be bound.'
    },
    {
      name: 'emphasis',
      type: 'string | null',
      default: 'null',
      description: 'The series pointed at. Can be bound.'
    }
  ];

  const keys = [
    { keys: ['Enter'], action: 'On a name, shows only that series, then all again' },
    { keys: ['Space'], action: 'On the eye, hides or shows the series' },
    { keys: ['Alt', 'click'], action: 'Hides that series, or shows it again' }
  ];
  const rows = [
    {
      id: 'web',
      label: 'web',
      color: SERIES_COLORS[0],
      avg: 419,
      min: 340,
      max: 513,
      value: 423,
      share: 0.62
    },
    {
      id: 'worker',
      label: 'worker',
      color: SERIES_COLORS[1],
      avg: 211,
      min: 160,
      max: 265,
      value: 212,
      share: 0.29
    },
    {
      id: 'cron',
      label: 'cron',
      color: SERIES_COLORS[2],
      avg: 62,
      min: 48,
      max: 90,
      value: 58,
      share: 0.09
    }
  ];
  const many = Array.from({ length: 9 }, (_, i) => ({
    ...rows[i % 3],
    id: `pod-${i}`,
    label: `storefront-7f9c-${i}`,
    color: SERIES_COLORS[i] ?? 'var(--neutral-8)',
    avg: 80 + i * 37
  }));
</script>

<ComponentDoc
  title="Series table"
  {props}
  {keys}
  guide={['Bind it to the chart above.', 'List colours the chart does not use.']}
>
  <StateGrid columns={2}>
    <State align="fill" label="With shares">
      <SeriesTable {rows} format={bytes} label="Memory by process" shares />
    </State>
    <State align="fill" label="Sortable">
      <SeriesTable {rows} format={bytes} label="Memory by process" sortable />
    </State>
    <State align="fill" label="More than six">
      <SeriesTable rows={many} format={bytes} label="Memory by pod" />
    </State>
    <State align="fill" label="With a finding">
      <SeriesTable
        rows={rows.map((row, i) => (i ? row : { ...row, finding: 'Growing for 40 minutes' }))}
        format={bytes}
        label="Memory by process"
      />
    </State>
    <State align="fill" label="Long names and missing values">
      <SeriesTable
        rows={rows.map((row, i) =>
          i
            ? { ...row, dashed: i === 2, avg: null, min: null, max: null, value: null }
            : { ...row, label: LONG_NAME }
        )}
        format={bytes}
        label="Memory by process"
      />
    </State>
    <State align="fill" label="One series">
      <SeriesTable rows={rows.slice(0, 1)} format={bytes} label="Memory by process" />
    </State>
    <State align="fill" label="Only names">
      <SeriesTable
        {rows}
        format={bytes}
        label="Memory by process"
        hideable={false}
        pickable={false}
      />
    </State>
  </StateGrid>
  <StateGrid columns={1}>
    <State align="fill" label="Wide, with a finding">
      <SeriesTable
        rows={rows.map((row, i) => (i ? row : { ...row, finding: 'Growing for 40 minutes' }))}
        format={bytes}
        label="Memory by process"
        sortable
      />
    </State>
  </StateGrid>
  {#snippet good()}
    <SeriesTable {rows} format={bytes} label="Memory by process" class="w-full" />
  {/snippet}
  {#snippet bad()}
    <SeriesTable
      rows={rows.map((row) => ({ ...row, color: 'var(--neutral-8)' }))}
      format={bytes}
      label="Memory by process"
      class="w-full"
    />
  {/snippet}
</ComponentDoc>
