<script lang="ts">
  import { AppIcon, Button, ResourceHeader, StatusBadge, resourceStatus } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    { name: 'title', type: 'string', description: 'The name.' },
    { name: 'leading', type: 'Snippet', description: 'Its icon.' },
    { name: 'badges', type: 'Snippet', description: 'Status, right after the name.' },
    { name: 'actions', type: 'Snippet', description: 'Buttons at the end.' },
    { name: 'facts', type: 'Snippet', description: 'One quiet line under the name.' }
  ];
</script>

<ComponentDoc
  title="Resource header"
  {props}
  guide={['Keep facts to one line.', 'Repeat the status in words below it.']}
>
  <StateGrid columns={1}>
    <State label="Everything" align="fill">
      <ResourceHeader title="storefront"
        >{#snippet leading()}<AppIcon
            name="storefront"
            size="lg"
          />{/snippet}{#snippet badges()}<StatusBadge
            meta={resourceStatus('running')}
          />{/snippet}{#snippet actions()}<Button>Redeploy</Button><Button variant="primary"
            >Visit</Button
          >{/snippet}{#snippet facts()}<span>shop.example.com</span><span
            >Deployed 4 minutes ago</span
          >{/snippet}</ResourceHeader
      >
    </State>
    <State label="Icon and status" align="fill">
      <ResourceHeader title="checkout-api"
        >{#snippet leading()}<AppIcon
            name="checkout-api"
            size="lg"
          />{/snippet}{#snippet badges()}<StatusBadge
            meta={resourceStatus('building')}
          />{/snippet}</ResourceHeader
      >
    </State>
    <State label="Several buttons" align="fill">
      <ResourceHeader title="orders-primary"
        >{#snippet leading()}<AppIcon
            name="orders-primary"
            kind="database"
            size="lg"
          />{/snippet}{#snippet badges()}<StatusBadge
            meta={resourceStatus('running')}
          />{/snippet}{#snippet actions()}<Button>Connect</Button><Button>Back up</Button><Button
            >Restart</Button
          >{/snippet}{#snippet facts()}<span>Postgres 17</span><span>2 replicas</span><span
            >Backed up 1 hour ago</span
          >{/snippet}</ResourceHeader
      >
    </State>
    <State label="Name only" align="fill">
      <ResourceHeader title="Settings" />
    </State>
    <State label="No icon" align="fill">
      <ResourceHeader title="orders-primary"
        >{#snippet badges()}<StatusBadge
            meta={resourceStatus('restoring')}
          />{/snippet}{#snippet facts()}<span>Postgres 17</span>{/snippet}</ResourceHeader
      >
    </State>
    <State label="No icon, with buttons" align="fill">
      <ResourceHeader title="orders-primary"
        >{#snippet badges()}<StatusBadge
            meta={resourceStatus('running')}
          />{/snippet}{#snippet actions()}<Button>Connect</Button><Button variant="primary"
            >Back up</Button
          >{/snippet}{#snippet facts()}<span>Postgres 17</span><span>2 replicas</span
          >{/snippet}</ResourceHeader
      >
    </State>
    <State label="One short button" align="fill">
      <ResourceHeader title="web"
        >{#snippet actions()}<Button>Edit</Button>{/snippet}{#snippet facts()}<span
            >Deployed 4 minutes ago</span
          >{/snippet}</ResourceHeader
      >
    </State>
    <State label="Long name" align="fill">
      <ResourceHeader title="customer-invoices-export-with-timezones-production-eu-west-1"
        >{#snippet leading()}<AppIcon
            name="invoices"
            kind="job"
            size="lg"
          />{/snippet}{#snippet badges()}<StatusBadge
            meta={resourceStatus('failed')}
          />{/snippet}{#snippet actions()}<Button>Run now</Button>{/snippet}{#snippet facts()}<span
            >Every day at 02:00</span
          >{/snippet}</ResourceHeader
      >
    </State>
  </StateGrid>

  {#snippet good()}<ResourceHeader title="web"
      >{#snippet badges()}<StatusBadge meta={resourceStatus('running')} />{/snippet}</ResourceHeader
    >{/snippet}
  {#snippet bad()}<ResourceHeader title="web"
      >{#snippet badges()}<StatusBadge
          meta={resourceStatus('running')}
        />{/snippet}{#snippet facts()}<span>This app is running</span>{/snippet}</ResourceHeader
    >{/snippet}
</ComponentDoc>
