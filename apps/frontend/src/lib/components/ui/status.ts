import { statusMeta, type StatusMeta } from '@orchardlabs/ui/components/content/status';
export * from '@orchardlabs/ui/components/content/status';

export function edgeSwitchStatus(
	phase: 'preparing' | 'ready' | 'draining',
	needsYou: boolean
): StatusMeta {
	if (needsYou)
		return statusMeta('warning', phase === 'ready' ? 'Change your DNS' : 'Add DNS records');
	return statusMeta('progress', 'Switching', true);
}
