<script lang="ts">
  import { Button, ProjectSpotlight, type ProjectSpotlightItem } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { ExternalLink } from 'lucide-svelte';
  import { dusk, pictured, projects, reef } from '../samples';

  const props = [
    {
      name: 'items',
      type: 'ProjectSpotlightItem[]',
      description: 'Name, picture, status and apps for each project.'
    },
    {
      name: 'variant',
      type: "'spotlight' | 'banner'",
      default: 'spotlight',
      description: 'A rounded panel, or art across the whole page.'
    },
    { name: 'size', type: "'lg' | 'md'", default: 'lg', description: 'How tall it is.' },
    {
      name: 'primary',
      type: '{ label, href?, icon? }',
      description: 'The main button. It opens the project without one.'
    },
    { name: 'tools', type: 'Snippet', description: 'More buttons beside it.' },
    { name: 'label', type: 'string', description: 'Name for screen readers.' }
  ];

  const kinds = ['deployment', 'database', 'job'] as const;
  const appList = (count: number) =>
    Array.from({ length: count }, (_, i) => ({ name: `app-${i + 1}`, kind: kinds[i % 3] }));

  const extremes: ProjectSpotlightItem[] = [
    {
      id: 'long-word',
      name: 'harbour-trust-ticketing-and-tide-times-production-eu-west',
      description:
        'Sells tickets for the pier, shows the tide times for the next fourteen days, sends the reminders by mail and keeps the accounts for every kiosk on the promenade.',
      href: '#long-word',
      url: '#visit-long-word',
      background: dusk,
      owner: 'The Harbour Trust and Promenade Conservation Association',
      status: 'nightly-accounts-export stopped 4 minutes ago after running out of memory twice',
      tone: 'error',
      apps: appList(12)
    },
    {
      id: 'eighty',
      name: 'The North Pier ticket office, tide times, lost property and winter opening hours',
      href: '#eighty',
      url: '#visit-eighty',
      background: reef,
      owner: 'Harbour Trust',
      status: 'All 128 apps running',
      tone: 'success',
      apps: appList(128)
    },
    {
      id: 'no-picture',
      name: 'Missing picture',
      description: 'Its picture and icon no longer load.',
      href: '#no-picture',
      image: '/missing-icon.png',
      background: '/missing-picture.png',
      status: 'No apps yet',
      tone: 'neutral',
      apps: []
    },
    {
      id: 'japanese',
      name: '港の桟橋チケット売り場と潮汐時刻表',
      description: '桟橋のチケットと潮の時刻をお知らせします。',
      href: '#japanese',
      url: '#visit-japanese',
      background: dusk,
      owner: '港湾管理組合',
      status: '一つのアプリを構築中',
      tone: 'progress',
      apps: appList(1)
    },
    {
      id: 'arabic',
      name: 'رصيف الميناء الشمالي',
      description: 'تذاكر الرصيف ومواعيد المد والجزر.',
      href: '#arabic',
      url: '#visit-arabic',
      background: reef,
      owner: 'هيئة الميناء',
      status: 'جميع التطبيقات تعمل',
      tone: 'success',
      apps: appList(4)
    },
    {
      id: 'emoji',
      name: '🎡 Pier 👩‍👩‍👧‍👦 family day 🏴‍☠️',
      href: '#emoji',
      background: dusk,
      status: 'Running',
      tone: 'success',
      apps: appList(5)
    },
    ...projects
  ];

  const keys = [
    { keys: ['←', '→'], action: 'Shows the other projects' },
    { keys: ['Enter'], action: 'Opens the project' }
  ];
</script>

<ComponentDoc
  title="Project spotlight"
  {props}
  {keys}
  guide={['Lead with the project that needs help.', 'Show more than five.']}
>
  <div class="examples">
    <StateGrid columns={1}>
      <State label="Several projects" align="fill">
        <ProjectSpotlight items={projects} label="Several projects" />
      </State>
      <State label="One project, medium" align="fill">
        <ProjectSpotlight items={projects.slice(1, 2)} size="md" label="One project" />
      </State>
      <State label="With a picture" align="fill">
        <ProjectSpotlight items={[pictured]} size="md" label="With a picture" />
      </State>
      <State label="Own button and tools" align="fill">
        <ProjectSpotlight
          items={projects.slice(2)}
          size="md"
          primary={{ label: 'Visit', href: '#visit', icon: ExternalLink }}
          label="Own button"
          >{#snippet tools()}<Button variant="media">New app</Button>{/snippet}</ProjectSpotlight
        >
      </State>
      <State label="Banner" align="fill">
        <ProjectSpotlight items={projects.slice(0, 1)} variant="banner" label="Banner" />
      </State>
      <State label="Long names, many apps, a missing picture" align="fill">
        <ProjectSpotlight items={extremes} size="md" label="Extremes" />
      </State>
      <State label="Long names beside tools" align="fill">
        <ProjectSpotlight items={extremes.slice(0, 1)} label="Long, with tools"
          >{#snippet tools()}<Button variant="media">New app</Button>{/snippet}</ProjectSpotlight
        >
      </State>
      <State label="Long names in a banner" align="fill">
        <ProjectSpotlight items={extremes} variant="banner" label="Long banner" />
      </State>
    </StateGrid>
  </div>

  {#snippet good()}<div class="w-full">
      <ProjectSpotlight items={projects.slice(0, 1)} size="md" label="Good" />
    </div>{/snippet}
  {#snippet bad()}<div class="w-full">
      <ProjectSpotlight
        items={[...projects, ...projects.map((p) => ({ ...p, id: `${p.id}-2` }))]}
        size="md"
        label="Bad"
      />
    </div>{/snippet}
</ComponentDoc>

<style>
  .examples {
    display: contents;
  }

  .examples :global(figure) {
    will-change: transform;
  }
</style>
