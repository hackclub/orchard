<script lang="ts">
  import { Badge, Button, ProductHeader } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { logo } from '../samples';

  const props = [
    { name: 'title', type: 'string', description: 'The name.' },
    {
      name: 'layout',
      type: "'poster' | 'hero'",
      default: 'poster',
      description: 'A large picture beside the text, or one centred line with buttons at the end.'
    },
    {
      name: 'icon',
      type: 'string | null',
      description: 'The picture. The first letter stands in without one.'
    },
    { name: 'eyebrow', type: 'string | Snippet', description: 'Above the name.' },
    { name: 'description', type: 'string', description: 'What it is.' },
    { name: 'meta', type: 'string | Snippet', description: 'Facts, often badges.' },
    { name: 'actions', type: 'Snippet', description: 'Buttons.' }
  ];
</script>

<ComponentDoc
  title="Product header"
  {props}
  guide={['Say what it does in one line.', 'List every feature.']}
>
  <StateGrid columns={1}>
    <State label="Poster" align="fill">
      <ProductHeader
        title="Ghost"
        icon={logo}
        eyebrow="Publishing"
        description="A blog and newsletter with its own editor."
        >{#snippet meta()}<Badge>v5.2</Badge><Badge>cms</Badge>{/snippet}{#snippet actions()}<Button
            variant="primary">Deploy</Button
          >{/snippet}</ProductHeader
      >
    </State>
    <State label="Hero" align="fill">
      <ProductHeader
        layout="hero"
        title="North Pier"
        icon={logo}
        eyebrow="Harbour Trust"
        meta="12 apps · 4 members"
        >{#snippet actions()}<Button>New app</Button><Button variant="primary">Visit</Button
          >{/snippet}</ProductHeader
      >
    </State>
    <State label="Hero, no picture" align="fill">
      <ProductHeader layout="hero" title="North Pier" meta="12 apps · 4 members"
        >{#snippet eyebrow()}<Badge>Team</Badge>{/snippet}{#snippet actions()}<Button
            >Settings</Button
          >{/snippet}</ProductHeader
      >
    </State>
    <State label="Hero, many actions" align="fill">
      <ProductHeader layout="hero" title="North Pier" icon={logo} meta="12 apps · 4 members"
        >{#snippet actions()}<Button>Invite people</Button><Button>Settings</Button><Button
            >New app</Button
          ><Button variant="primary">Visit the site</Button>{/snippet}</ProductHeader
      >
    </State>
    <State label="Name only" align="fill">
      <ProductHeader title="Plausible" icon={logo} />
    </State>
    <State label="No picture" align="fill">
      <ProductHeader
        title="Umami"
        eyebrow="Analytics"
        description="Counts visits without cookies."
      />
    </State>
    <State label="Long text" align="fill">
      <ProductHeader
        title="Customer invoices export with timezones"
        eyebrow="Finance and accounting"
        description="Sends every invoice from the last month to the finance team, in the time zone each customer picked, with a copy for the archive."
        >{#snippet meta()}<Badge>v12.0.4</Badge><Badge>finance</Badge><Badge>scheduled</Badge
          >{/snippet}{#snippet actions()}<Button variant="primary">Deploy</Button
          >{/snippet}</ProductHeader
      >
    </State>
  </StateGrid>

  {#snippet good()}<ProductHeader
      title="Umami"
      description="Counts visits without cookies."
    />{/snippet}
  {#snippet bad()}<ProductHeader
      title="Umami"
      description="Visits, referrers, devices, countries, funnels, events, reports, teams, exports and an API."
    />{/snippet}
</ComponentDoc>
