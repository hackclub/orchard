<script lang="ts">
  import { Alert, Button, Field, Input, SetupCard, SetupStep } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    { name: 'title', type: 'string', description: 'What this step does.' },
    {
      name: 'text',
      type: 'string | Snippet',
      description: 'One or two sentences under the title.'
    },
    { name: 'status', type: 'string', description: 'A live fact, like the host being checked.' },
    { name: 'address', type: 'string', description: 'An address to show on one line.' },
    {
      name: 'fields',
      type: 'boolean',
      default: 'false',
      description: 'Lays the children out as a form.'
    },
    {
      name: 'busy',
      type: 'boolean',
      default: 'false',
      description: 'Shows a spinner in place of the children.'
    },
    { name: 'children', type: 'Snippet', description: 'The fields or details.' },
    { name: 'result', type: 'Snippet', description: 'What a test found, above the buttons.' },
    { name: 'actions', type: 'Snippet', description: 'Full width buttons, the main one first.' },
    { name: 'note', type: 'Snippet', description: 'Help under the buttons.' }
  ];

  let name = $state('North Pier');
  let tested = $state(true);
  let issuing = $state(true);
</script>

<ComponentDoc
  title="Setup step"
  {props}
  guide={['Put it in a setup card.', 'Ask for two things in one step.']}
>
  <StateGrid columns={2}>
    <State label="Fields" align="fill">
      <div
        class="grid grid-cols-[minmax(0,1fr)] justify-items-center overflow-hidden rounded-card bg-app p-6"
        data-allow-clip
      >
        <SetupCard total={4} index={1}>
          <SetupStep
            title="Name your organization"
            text="You can rename it later in its settings."
            fields
          >
            <Field label="Organization name"><Input size="lg" bind:value={name} /></Field>
            {#snippet actions()}
              <Button variant="primary" size="lg" shape="capsule">Save</Button>
              <Button variant="ghost" size="lg" shape="capsule">Skip for now</Button>
            {/snippet}
          </SetupStep>
        </SetupCard>
      </div>
    </State>
    <State label="Address and result" align="fill">
      <div
        class="grid grid-cols-[minmax(0,1fr)] justify-items-center overflow-hidden rounded-card bg-app p-6"
        data-allow-clip
      >
        <SetupCard total={4} index={2}>
          <SetupStep title="Check your address" address="https://apps.northpier.example">
            {#snippet result()}
              {#if tested}<Alert tone="success">The address works.</Alert>{/if}
            {/snippet}
            {#snippet actions()}
              <Button variant="primary" size="lg" shape="capsule" onclick={() => (tested = !tested)}
                >Test address</Button
              >
            {/snippet}
          </SetupStep>
        </SetupCard>
      </div>
    </State>
    <State label="Failed" align="fill">
      <div
        class="grid grid-cols-[minmax(0,1fr)] justify-items-center overflow-hidden rounded-card bg-app p-6"
        data-allow-clip
      >
        <SetupCard total={4} index={2}>
          <SetupStep title="Send email" status="smtp.northpier.example">
            {#snippet result()}
              <Alert tone="error">The server refused the password.</Alert>
            {/snippet}
            {#snippet actions()}
              <Button variant="primary" size="lg" shape="capsule">Send a test again</Button>
              <Button variant="ghost" size="lg" shape="capsule">Skip for now</Button>
            {/snippet}
          </SetupStep>
        </SetupCard>
      </div>
    </State>
    <State label="Busy" align="fill">
      <div
        class="grid grid-cols-[minmax(0,1fr)] justify-items-center overflow-hidden rounded-card bg-app p-6"
        data-allow-clip
      >
        <SetupCard total={4} index={3}>
          <SetupStep
            title="Your certificate"
            status={issuing ? 'Checking apps.northpier.example' : 'apps.northpier.example is ready'}
            busy={issuing}
          >
            <Alert tone="success">Valid for 90 days. It renews on its own.</Alert>
            {#snippet actions()}
              <Button variant="ghost" size="lg" shape="capsule" onclick={() => (issuing = !issuing)}
                >{issuing ? 'Finish the check' : 'Check again'}</Button
              >
            {/snippet}
          </SetupStep>
        </SetupCard>
      </div>
    </State>
    <State label="Note" align="fill">
      <div
        class="grid grid-cols-[minmax(0,1fr)] justify-items-center overflow-hidden rounded-card bg-app p-6"
        data-allow-clip
      >
        <SetupCard total={4} index={0}>
          <SetupStep title="Create your passkey" text="It stays on this device.">
            {#snippet actions()}
              <Button variant="primary" size="lg" shape="capsule">Create passkey</Button>
            {/snippet}
            {#snippet note()}If you get locked out, ask another admin for a sign-in link.{/snippet}
          </SetupStep>
        </SetupCard>
      </div>
    </State>
  </StateGrid>

  {#snippet good()}<p class="text-title-3">Add S3 storage</p>{/snippet}
  {#snippet bad()}<p class="text-title-3">
      Would you like to add storage, email and limits now?
    </p>{/snippet}
</ComponentDoc>
