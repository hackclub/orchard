<script lang="ts">
  import { onDestroy } from 'svelte';
  import {
    Alert,
    AuthShell,
    Button,
    CodeInput,
    CommandSnippet,
    Divider,
    Field,
    Input,
    List,
    ListRow,
    Skeleton,
    ToneTile
  } from '@orchardlabs/ui';
  import { Check, ChevronLeft, ChevronRight, KeyRound, Mail } from 'lucide-svelte';

  let {
    view = 'filled',
    retry
  }: { view?: 'filled' | 'loading' | 'empty' | 'error'; retry?: () => void } = $props();

  const HOST = 'orchard.my';
  const RIGHT_CODE = '424242';
  const seed = () => (view === 'filled' ? [{ id: 'hackclub', name: 'Hack Club' }] : []);
  const providers = seed();

  type Step = 'start' | 'choose' | 'passkey' | 'code' | 'done';

  let step = $state<Step>('start');
  let email = $state('');
  let code = $state('');
  let fault = $state<string | null>(null);
  let busy = $state<'provider' | 'check' | 'send' | 'verify' | 'passkey' | null>(null);
  let resent = $state(false);
  let returned = $state(false);

  const address = $derived(email.trim().toLowerCase());
  const landed = $derived(step === 'done');

  const timers = new Set<ReturnType<typeof setTimeout>>();
  onDestroy(() => timers.forEach(clearTimeout));

  function after(ms: number, run: () => void) {
    const timer = setTimeout(() => {
      timers.delete(timer);
      run();
    }, ms);
    timers.add(timer);
  }

  function go(next: Step) {
    fault = null;
    code = '';
    step = next;
  }

  function work(kind: NonNullable<typeof busy>, then: () => void) {
    if (busy) return;
    busy = kind;
    fault = null;
    after(700, () => {
      busy = null;
      then();
    });
  }

  function land() {
    go('done');
    after(1100, () => location.assign('/screens/your-apps'));
  }

  function continueWithEmail() {
    if (!/^\S+@\S+\.\S+$/.test(address)) {
      fault = 'Enter the email address you use with Orchard.';
      return;
    }
    work('check', () => go('choose'));
  }

  function usePasskey() {
    if (busy) return;
    go('passkey');
    work('passkey', land);
  }

  function verify() {
    if (code.length < 6) {
      fault = 'Enter all 6 digits.';
      return;
    }
    work('verify', () => {
      if (code === RIGHT_CODE) land();
      else fault = 'That code is wrong or expired. Check it, or send a new one.';
    });
  }

  function resend() {
    work('send', () => {
      code = '';
      resent = true;
      after(4000, () => (resent = false));
    });
  }

  function back() {
    returned = step === 'choose';
    go(step === 'choose' ? 'start' : 'choose');
  }
</script>

{#snippet head(title: string, lead: string, who?: string)}
  <header class="mb-2">
    {#if step !== 'start'}
      <div class="mb-5 -ml-2 flex h-10 items-center">
        <Button variant="ghost" size="sm" icon={ChevronLeft} disabled={!!busy} onclick={back}
          >Back</Button
        >
      </div>
    {/if}
    <h1 class="text-title-2 text-balance">{title}</h1>
    <p class="mt-1 text-body wrap-anywhere text-pretty text-muted">
      {lead}{#if who}<span class="font-medium text-fg">{who}</span>{/if}
    </p>
  </header>
{/snippet}

<AuthShell bloom={landed} {landed}>
  {#snippet wordmark()}<img src="/screens/orchard.svg" alt="Orchard" />{/snippet}
  {#snippet headline()}sign in to <em class="logotype">Orchard</em>.{/snippet}

  <div class="grid gap-4">
    {#if step === 'start'}
      {@render head('Sign in', HOST)}
      {#if view === 'error'}
        <Alert tone="error" title="Sign in did not load">
          Check your connection, then try again.
          <div class="mt-3">
            <CommandSnippet
              prompt=""
              label="Copy request"
              command="GET /apiv1/auth/providers 503"
              wrap
            />
          </div>
          {#snippet actions()}<Button size="sm" onclick={retry}>Try again</Button>{/snippet}
        </Alert>
      {:else if view === 'loading'}
        <div class="grid gap-4" role="status" aria-label="Loading sign-in options">
          <Skeleton height="2.5rem" rounded="0.75rem" />
          <Divider label="or" />
          <Skeleton height="1.125rem" width="3rem" />
          <Skeleton height="2.5rem" rounded="0.75rem" />
          <Skeleton height="2.5rem" rounded="0.75rem" />
        </div>
      {:else}
        {#each providers as provider (provider.id)}
          <Button
            variant="primary"
            size="lg"
            class="w-full"
            loading={busy === 'provider'}
            onclick={() => work('provider', land)}>Continue with {provider.name}</Button
          >
        {/each}
        {#if providers.length}<Divider label="or" />{/if}
        <form
          class="grid gap-3"
          novalidate
          onsubmit={(event) => {
            event.preventDefault();
            continueWithEmail();
          }}
        >
          <Field label="Email" error={fault}>
            <Input
              type="email"
              name="email"
              size="lg"
              placeholder="you@example.com"
              autocomplete="email webauthn"
              autofocus={returned}
              error={!!fault}
              bind:value={email}
              oninput={() => (fault = null)}
            />
          </Field>
          <Button
            type="submit"
            size="lg"
            class="w-full"
            variant={providers.length ? 'secondary' : 'primary'}
            loading={busy === 'check'}>Continue</Button
          >
        </form>
      {/if}
    {:else if step === 'choose'}
      {@render head('Choose how to sign in', '', address)}
      <List label="Sign-in methods">
        <ListRow
          title="Passkey"
          subtitle="Touch ID, Windows Hello or a security key"
          onclick={usePasskey}
        >
          {#snippet leading()}
            <ToneTile tone="accent" size={32}><KeyRound size={16} /></ToneTile>
          {/snippet}
          {#snippet trailing()}<ChevronRight size={16} class="text-faint" />{/snippet}
        </ListRow>
        <ListRow
          title="Email me a code"
          subtitle="A 6-digit code, valid for 10 minutes"
          onclick={() => work('send', () => go('code'))}
        >
          {#snippet leading()}
            <ToneTile tone="accent" size={32}><Mail size={16} /></ToneTile>
          {/snippet}
          {#snippet trailing()}<ChevronRight size={16} class="text-faint" />{/snippet}
        </ListRow>
      </List>
    {:else if step === 'passkey'}
      {@render head('Use your passkey', '', address)}
      <Button
        variant="primary"
        size="lg"
        class="w-full"
        icon={KeyRound}
        loading={busy === 'passkey'}
        onclick={usePasskey}>Sign in with passkey</Button
      >
    {:else if step === 'code'}
      {@render head('Check your email', 'Enter the code we sent to ', address)}
      <form
        class="grid gap-3"
        novalidate
        onsubmit={(event) => {
          event.preventDefault();
          verify();
        }}
      >
        <Field for="sign-in-code" error={fault}>
          <CodeInput
            id="sign-in-code"
            bind:value={code}
            error={!!fault}
            autofocus
            disabled={busy === 'verify'}
            oncomplete={verify}
          />
        </Field>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          class="w-full"
          disabled={code.length < 6}
          loading={busy === 'verify'}>Continue</Button
        >
      </form>
      <div class="-mt-1 flex justify-center">
        <Button
          variant="ghost"
          size="sm"
          loading={busy === 'send'}
          disabled={resent}
          onclick={resend}>{resent ? 'New code sent' : 'Send a new code'}</Button
        >
      </div>
    {:else}
      <header class="grid justify-items-center text-center" role="status">
        <ToneTile tone="success" solid size={40} label="Signed in">
          <Check size={18} strokeWidth={2.5} />
        </ToneTile>
        <h1 class="mt-4 text-title-2">You're in</h1>
        <p class="mt-1 text-body text-muted">Opening Orchard</p>
      </header>
    {/if}
  </div>
</AuthShell>
