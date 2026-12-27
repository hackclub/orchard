<script lang="ts">
  import { Button, FeatureHero } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { features } from '../demo';

  let playing = $state(false);

  const props = [
    {
      name: 'items',
      type: 'FeatureItem[]',
      description: 'Each takes id, title, and optional eyebrow, description, image, href.'
    },
    { name: 'action', type: 'string', default: "'Open'", description: 'Text of the button.' },
    {
      name: 'label',
      type: 'string',
      default: "'Featured'",
      description: 'Name read out for the banner.'
    },
    {
      name: 'columns',
      type: 'number',
      default: '4',
      description: 'Columns of the page below, so the picture lines up with the last one.'
    },
    {
      name: 'interval',
      type: 'number',
      default: '7000',
      description: 'Milliseconds before the next one. 0 stays. Hover and focus pause it.'
    },
    { name: 'index', type: 'number', default: '0', description: 'The one on show. Bindable.' },
    { name: 'onselect', type: '(item) => void', description: 'Runs when the button is pressed.' }
  ];

  const keys = [{ keys: ['Left', 'Right'], action: 'Moves to the previous or next one' }];
</script>

<ComponentDoc
  title="Feature hero"
  truncates
  {props}
  {keys}
  guide={['Feature two to five things worth starting with.', 'Use it to announce news.']}
>
  <StateGrid columns={1}>
    <State label="With an image" align="fill">
      <FeatureHero items={features} interval={0} action="Deploy" />
    </State>
    <State label="Without an image" align="fill">
      <FeatureHero items={features} index={1} interval={0} action="Deploy" />
    </State>
    <State label="One item" align="fill">
      <FeatureHero items={[features[2]]} action="Deploy" />
    </State>
    <State label="Long text" align="fill">
      <FeatureHero
        interval={0}
        action="Deploy"
        items={[
          {
            id: 'long',
            title: 'Self-hosted video conferencing for large distributed teams',
            eyebrow: 'Communication and collaboration',
            description:
              'Rooms, recordings, captions and screen sharing for up to two hundred people, with every file kept on storage you own and nothing sent to anyone else.'
          }
        ]}
      />
    </State>
    <State label="Live" align="fill">
      <div class="grid gap-4">
        <div>
          <Button size="sm" onclick={() => (playing = !playing)}>{playing ? 'Stop' : 'Play'}</Button
          >
        </div>
        <FeatureHero items={features} interval={playing ? 2000 : 0} action="Deploy" />
      </div>
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="w-full">
      <FeatureHero items={features.slice(0, 2)} interval={0} action="Deploy" />
    </div>
  {/snippet}
  {#snippet bad()}
    <div class="w-full">
      <FeatureHero
        interval={0}
        action="Read more"
        items={[{ id: 'news', title: 'We have a new look', eyebrow: 'News' }]}
      />
    </div>
  {/snippet}
</ComponentDoc>
