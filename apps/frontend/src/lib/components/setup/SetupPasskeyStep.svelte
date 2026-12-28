<script lang="ts">
	import { Button, Field, SecretInput, SetupStep, Swap } from '@orchardlabs/ui';
	import { toasts, user } from '$lib/stores';
	import { setOwnPassword } from '$lib/utils/set-password';
	import { StepUpError } from '$lib/utils/step-up';
	import {
		registerPasskey,
		passkeysSupported,
		secureContextWarning,
		passkeyErrorMessage
	} from '$lib/utils/passkey';

	let { onDone }: { onDone: () => Promise<void> | void } = $props();

	const uid = $props.id();
	const MIN_LENGTH = 12;

	let working = $state(false);
	let error = $state<string | null>(null);
	let password = $state('');
	let confirm = $state('');
	let current = $state('');
	let needsCurrent = $state(false);
	let stale = $state(false);
	let choice = $state<'passkey' | 'password' | null>(null);

	const warning = $derived(secureContextWarning());
	const supported = $derived(passkeysSupported());
	const passkeyAvailable = $derived(supported && !warning);
	const mode = $derived(choice ?? (passkeyAvailable ? 'passkey' : 'password'));

	function noteStepUp(err: unknown) {
		if (err instanceof StepUpError && err.needsCurrentPassword) needsCurrent = true;
		stale = err instanceof StepUpError && err.needsSignIn;
	}

	async function add() {
		if (working) return;
		working = true;
		error = null;
		try {
			await registerPasskey('This device', needsCurrent ? current : undefined);
			current = '';
			toasts.add({ title: 'Passkey added', color: 'success' });
			await onDone();
		} catch (err) {
			noteStepUp(err);
			error = passkeyErrorMessage(err);
		} finally {
			working = false;
		}
	}

	async function savePassword() {
		if (working) return;
		if (password.length < MIN_LENGTH) {
			error = `A password needs at least ${MIN_LENGTH} characters.`;
			return;
		}
		if (password !== confirm) {
			error = "The passwords don't match.";
			return;
		}

		working = true;
		error = null;
		try {
			await setOwnPassword(password, needsCurrent ? current : undefined);
			password = '';
			confirm = '';
			current = '';
			toasts.add({ title: 'Password set', color: 'success' });
			await onDone();
		} catch (err) {
			noteStepUp(err);
			error = err instanceof Error ? err.message : "Couldn't set the password.";
		} finally {
			working = false;
		}
	}
</script>

{#snippet currentField()}
	<Field label="Current password" for="{uid}-current">
		<SecretInput
			id="{uid}-current"
			size="lg"
			bind:value={current}
			autocomplete="current-password"
		/>
	</Field>
{/snippet}

{#snippet signInAgain()}
	<Button variant="primary" size="lg" shape="capsule" onclick={() => user.signOut()}>
		Sign in again
	</Button>
{/snippet}

{#snippet lockedOut()}
	If you get locked out, run <code>sudo orchardctl login</code> on the server to get a one-time link.
{/snippet}

<Swap key={mode}>
	{#if mode === 'passkey'}
		<SetupStep
			title="Create your passkey"
			text={error ?? 'It stays on this device, and you have no password to remember.'}
			children={needsCurrent ? currentField : undefined}
			fields
		>
			{#snippet actions()}
				{#if stale}
					{@render signInAgain()}
				{:else}
					<Button variant="primary" size="lg" shape="capsule" loading={working} onclick={add}>
						{working ? 'Waiting for your device' : 'Create passkey'}
					</Button>
				{/if}
				<Button
					variant="ghost"
					size="lg"
					shape="capsule"
					disabled={working}
					onclick={() => ((choice = 'password'), (error = null))}
				>
					Set a password instead
				</Button>
			{/snippet}
		</SetupStep>
	{:else}
		<SetupStep
			title="Set a password"
			text={error ??
				(passkeyAvailable
					? 'Lets you sign in without this device. Use at least 12 characters.'
					: `${warning ?? "This browser can't create a passkey."} Use a password for now. You can add a passkey later if this instance gets TLS.`)}
			fields
			note={passkeyAvailable ? undefined : lockedOut}
		>
			{#if needsCurrent}
				{@render currentField()}
			{/if}
			<Field label="New password" for="{uid}-password">
				<SecretInput
					id="{uid}-password"
					size="lg"
					bind:value={password}
					autocomplete="new-password"
				/>
			</Field>
			<Field label="Confirm password" for="{uid}-confirm">
				<SecretInput
					id="{uid}-confirm"
					size="lg"
					bind:value={confirm}
					autocomplete="new-password"
				/>
			</Field>

			{#snippet actions()}
				{#if stale}
					{@render signInAgain()}
				{:else}
					<Button
						variant="primary"
						size="lg"
						shape="capsule"
						loading={working}
						onclick={savePassword}
					>
						Set password
					</Button>
				{/if}
				{#if passkeyAvailable}
					<Button
						variant="ghost"
						size="lg"
						shape="capsule"
						disabled={working}
						onclick={() => ((choice = 'passkey'), (error = null))}
					>
						Use a passkey instead
					</Button>
				{/if}
			{/snippet}
		</SetupStep>
	{/if}
</Swap>
