import { execFileSync } from 'node:child_process';
import { APP, MOCK } from './server';

export default function build() {
	execFileSync('pnpm', ['exec', 'vite', 'build'], { cwd: APP, env: MOCK, stdio: 'inherit' });
}
