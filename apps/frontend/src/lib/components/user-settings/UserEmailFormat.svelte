<script lang="ts">
	import { apiFetch, toasts, user } from '$lib/stores';
	import { Card, ToggleRow } from '@orchardlabs/ui';
	import { SettingsList } from '$lib/components/ui';

	let saving = $state(false);
	let plainText = $state(false);
	$effect(() => {
		plainText = Boolean($user?.plainTextEmail);
	});

	async function toggle(next: boolean) {
		saving = true;
		try {
			const res = await apiFetch('/apiv1/auth/me', {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ plainTextEmail: next })
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(data.message || "Couldn't change your email format");
			await user.fetchUser();
			toasts.add({
				title: next ? 'Emails will be plain text' : 'Emails will be formatted',
				color: 'success'
			});
		} catch (e) {
			plainText = !next;
			toasts.add({
				title: e instanceof Error ? e.message : "Couldn't change your email format",
				color: 'error'
			});
		} finally {
			saving = false;
		}
	}
</script>

<Card title="Email">
	<SettingsList>
		<ToggleRow
			bind:checked={plainText}
			label="Plain text emails"
			hint="Sign-in codes, invitations and notifications arrive as plain text, with no images or styling."
			disabled={saving}
			onchange={() => toggle(plainText)}
		/>
	</SettingsList>
</Card>
