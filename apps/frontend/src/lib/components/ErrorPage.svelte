<script lang="ts">
	import { ArrowLeft } from '@lucide/svelte';
	import { Button, Icon } from '@orchardlabs/ui';

	interface Props {
		status?: number;
		message?: string;
	}

	let { status = 404, message = '' }: Props = $props();

	const defaultMessages: Record<number, string> = {
		400: 'The request was invalid.',
		401: 'You need to sign in to view this page.',
		403: "You don't have access to this page.",
		404: "The page you're looking for doesn't exist.",
		408: 'The request took too long.',
		429: 'Too many requests. Try again in a moment.',
		500: 'Something went wrong on our end.',
		502: 'The server is temporarily unavailable.',
		503: 'The service is temporarily unavailable.',
		504: 'The server took too long to respond.'
	};

	const displayMessage = $derived(message || defaultMessages[status] || 'Something went wrong.');
</script>

<div class="nf-page">
	<div class="nf-bg">
		<div class="nf-orb nf-orb-1"></div>
		<div class="nf-orb nf-orb-2"></div>
		<div class="nf-orb nf-orb-3"></div>
		<div class="nf-grid-overlay"></div>
	</div>

	<div class="nf-card">
		<img
			src="https://http.cat/{status}"
			alt={String(status)}
			class="nf-cat"
			onerror={(e: Event) => {
				(e.currentTarget as HTMLImageElement).style.display = 'none';
			}}
		/>
		<h1 class="nf-title">{displayMessage}</h1>
		<Button variant="primary" href="/">
			<Icon icon={ArrowLeft} text="body" />
			Back to dashboard
		</Button>
	</div>
</div>

<style>
	.nf-page {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 100vh;
		position: relative;
		overflow: hidden;
		background: var(--bg-app);
	}

	.nf-bg {
		position: absolute;
		inset: 0;
		z-index: 0;
		overflow: hidden;
	}

	.nf-grid-overlay {
		position: absolute;
		inset: 0;
		background-image:
			linear-gradient(var(--border-default) 1px, transparent 1px),
			linear-gradient(90deg, var(--border-default) 1px, transparent 1px);
		background-size: 60px 60px;
		opacity: 0.4;
		mask-image: radial-gradient(ellipse 80% 60% at 50% 50%, black 20%, transparent 100%);
		-webkit-mask-image: radial-gradient(ellipse 80% 60% at 50% 50%, black 20%, transparent 100%);
	}

	.nf-orb {
		position: absolute;
		border-radius: 50%;
		filter: blur(80px);
		opacity: 0.35;
		will-change: transform;
	}

	.nf-orb-1 {
		width: 420px;
		height: 420px;
		background: var(--color-primary-600);
		top: -12%;
		right: -8%;
		animation: nf-float-1 18s ease-in-out infinite;
	}

	.nf-orb-2 {
		width: 350px;
		height: 350px;
		background: color-mix(in srgb, var(--color-primary-600) 50%, #818cf8);
		bottom: -8%;
		left: -5%;
		animation: nf-float-2 22s ease-in-out infinite;
	}

	.nf-orb-3 {
		width: 250px;
		height: 250px;
		background: color-mix(in srgb, var(--color-primary-600) 40%, var(--online-indicator));
		top: 40%;
		left: 50%;
		animation: nf-float-3 15s ease-in-out infinite;
	}

	@keyframes nf-float-1 {
		0%,
		100% {
			transform: translate(0, 0) scale(1);
		}
		33% {
			transform: translate(-40px, 30px) scale(1.08);
		}
		66% {
			transform: translate(20px, -50px) scale(0.95);
		}
	}
	@keyframes nf-float-2 {
		0%,
		100% {
			transform: translate(0, 0) scale(1);
		}
		33% {
			transform: translate(50px, -40px) scale(1.05);
		}
		66% {
			transform: translate(-30px, 20px) scale(0.92);
		}
	}
	@keyframes nf-float-3 {
		0%,
		100% {
			transform: translate(0, 0) scale(1);
		}
		50% {
			transform: translate(-60px, 40px) scale(1.12);
		}
	}

	.nf-card {
		position: relative;
		z-index: 1;
		text-align: center;
		max-width: 26rem;
		width: 100%;
		padding: var(--card-pad-lg);
		background: var(--bg-raised);
		margin: var(--space-6);
		border-radius: calc(var(--radius-card) * var(--corner-scale));
		corner-shape: var(--corner);
		box-shadow: var(--shadow-overlay);
	}

	.nf-cat {
		width: 100%;
		max-width: 20rem;
		border-radius: calc(var(--radius-card) * var(--corner-scale));
		corner-shape: var(--corner);
		margin: 0 auto var(--space-6);
		display: block;
		object-fit: cover;
	}

	@media (max-width: 47.99rem) {
		.nf-cat {
			border-radius: calc((var(--radius-card) - var(--card-pad-lg)) * var(--corner-scale));
			corner-shape: var(--corner);
		}
	}

	.nf-title {
		font-size: var(--text-title-3);
		font-weight: var(--weight-semibold);
		color: var(--text-default);
		margin-bottom: var(--space-6);
		line-height: 1.5;
	}
</style>
