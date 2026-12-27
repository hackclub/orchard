import type { RailStep } from '../../ui/steprail';
import type { EdgeDomain, EdgeMove, EdgeMoveRecord, EdgeProvider } from './edge-api';

export const SERVED_BY: Record<EdgeProvider, string> = {
	direct: 'Orchard',
	cloudflare: 'Cloudflare',
	vercel: 'Vercel'
};

export type SwitchStage = 'confirm' | 'setup' | 'records' | 'dns' | 'wait' | 'done';

export function switchStage(d: EdgeDomain, to: EdgeProvider): SwitchStage {
	if (!d.move) return d.provider === to ? 'done' : 'confirm';
	if (d.move.phase === 'draining') return 'wait';
	if (d.move.phase === 'ready') return 'dns';
	return d.move.setupRecords.length > 0 ? 'records' : 'setup';
}

export function switchingTo(to: EdgeProvider): string {
	return `Switching to ${to === 'direct' ? 'direct' : SERVED_BY[to]}`;
}

export function switchNeedsYou(move: EdgeMove): boolean {
	return move.phase === 'ready' || (move.phase === 'preparing' && move.setupRecords.length > 0);
}

export function switchTitle(stage: SwitchStage, to: EdgeProvider, records: number): string {
	switch (stage) {
		case 'confirm':
			return to === 'direct' ? 'Switch to direct' : `Switch to ${SERVED_BY[to]}`;
		case 'setup':
			return to === 'direct' ? 'Checking Orchard' : `Setting up ${SERVED_BY[to]}`;
		case 'records':
			return records === 1 ? 'Add this record' : 'Add these records';
		case 'dns':
			return records === 1 ? 'Change your DNS' : 'Change these records';
		case 'wait':
			return 'Waiting for old DNS to expire';
		case 'done':
			return to === 'direct' ? 'Now direct' : `Now on ${SERVED_BY[to]}`;
	}
}

export function switchRecords(d: EdgeDomain, stage: SwitchStage): EdgeMoveRecord[] {
	if (stage === 'records') return d.move?.setupRecords ?? [];
	if (stage === 'dns') return d.move?.records ?? [];
	return [];
}

export function switchWhere(move: EdgeMove, stage: SwitchStage): string | null {
	if (stage !== 'dns' && stage !== 'records') return null;
	if (move.where === 'instance-admin') return 'Ask your instance admin to change it.';
	const place = move.where === 'hackclub-dns' ? ' in hackclub/dns' : '';
	if (stage === 'dns') return `Replace the current record${place || ' for this domain'}.`;
	return place
		? `Add it${place} and keep the current record.`
		: 'Keep the current record as it is.';
}

export function finishTime(iso: string | null, now = Date.now()): string | null {
	if (!iso) return null;
	const at = new Date(iso);
	if (at.getTime() <= now) return null;
	return at.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function switchSteps(d: EdgeDomain, to: EdgeProvider, stage: SwitchStage): RailStep[] {
	const order: SwitchStage[] = ['setup', 'dns', 'wait'];
	const at = stage === 'done' ? 3 : order.indexOf(stage === 'records' ? 'setup' : stage);
	const failed = stage !== 'done' && !!d.applyError;
	const until = finishTime(d.move?.drainUntil ?? null);
	const details: (string | undefined)[] = [
		d.move?.issue ?? undefined,
		undefined,
		until ? `Until about ${until}` : (d.move?.issue ?? 'Making a last check')
	];
	return [
		to === 'direct' ? 'Check Orchard' : `Set up ${SERVED_BY[to]}`,
		'Change DNS',
		'Wait for old DNS'
	].map((label, i) => ({
		id: order[i],
		label,
		status: i < at ? 'done' : i > at ? 'queued' : failed ? 'failed' : 'running',
		detail: i === at ? (d.applyError ?? details[i]) : undefined
	}));
}
