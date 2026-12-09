import { browser, dev } from '$app/environment';

const KEY = 'phc_zgzBmeEE9qoCtYrpcRWQ8AnUPwh4x3ePjeVFqWZNkGvY';

let started = false;

function whenIdle(run: () => void, timeout: number) {
	if ('requestIdleCallback' in window) {
		window.requestIdleCallback(run, { timeout });
		return;
	}
	setTimeout(run, Math.min(timeout, 1500));
}

function declined(): boolean {
	const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
	return nav.globalPrivacyControl === true || nav.doNotTrack === '1';
}

export function startAnalytics() {
	if (!browser || dev || started) return;
	started = true;
	if (declined()) return;
	whenIdle(() => {
		import('posthog-js')
			.then(({ default: posthog }) => {
				posthog.init(KEY, {
					api_host: '/relay',
					ui_host: 'https://us.posthog.com',
					defaults: '2025-05-24',
					persistence: 'memory',
					respect_dnt: true,
					capture_pageview: 'history_change',
					person_profiles: 'identified_only',
					disable_capture_url_hashes: true,
					disable_session_recording: true,
					disable_surveys: true,
					advanced_disable_feature_flags: true
				});
			})
			.catch(() => {});
	}, 2000);
}
