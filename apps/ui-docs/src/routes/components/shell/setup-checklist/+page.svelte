<script lang="ts">
  import { SetupChecklist, type SetupChecklistItem } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    {
      name: 'items',
      type: 'SetupChecklistItem[]',
      description: 'What is left, with a link to where it is done.'
    },
    {
      name: 'loading',
      type: 'boolean',
      default: 'false',
      description: 'A placeholder until there is something to show.'
    },
    { name: 'description', type: 'string', description: 'One line under the count.' },
    {
      name: 'doneTitle',
      type: 'string',
      default: 'Everything is set up',
      description: 'The title once nothing is left.'
    }
  ];

  const items: SetupChecklistItem[] = [
    { id: 'passkey', title: 'Add a passkey', detail: 'Added 2 days ago', done: true },
    {
      id: 'backups',
      title: 'Store backups',
      detail: 'Nothing is backed up yet',
      href: '#backups',
      done: false,
      severity: 'warning'
    },
    {
      id: 'email',
      title: 'Send email',
      detail: 'For invitations and alerts',
      href: '#email',
      done: false
    }
  ];
</script>

<ComponentDoc
  title="Setup checklist"
  {props}
  guide={[
    'Link each line to the place it is done.',
    'Add things people already finished elsewhere.'
  ]}
>
  <StateGrid columns={2}>
    <State label="Some left" align="fill">
      <SetupChecklist {items} description="These are optional. Each one turns on a feature." />
    </State>
    <State label="All done" align="fill">
      <SetupChecklist items={items.map((item) => ({ ...item, done: true }))} />
    </State>
    <State label="Nowhere to go" align="fill">
      <SetupChecklist items={items.map(({ href: _, ...item }) => item)} />
    </State>
    <State label="Loading" align="fill">
      <SetupChecklist items={[]} loading />
    </State>
    <State label="Long text" align="fill">
      <SetupChecklist
        items={[
          {
            id: 'long',
            title: 'Move the certificate issuer to the address the whole team reads',
            detail: 'notices-for-the-certificate-authority@customer-invoices-export.example.com',
            href: '#long',
            done: false
          }
        ]}
      />
    </State>
  </StateGrid>

  {#snippet good()}<div class="w-full"><SetupChecklist items={items.slice(1, 3)} /></div>{/snippet}
  {#snippet bad()}<div class="w-full">
      <SetupChecklist
        items={[
          { id: 'a', title: 'Read about email', done: false },
          { id: 'b', title: 'Think about backups', done: false }
        ]}
      />
    </div>{/snippet}
</ComponentDoc>
