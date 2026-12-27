import guide from '../../../../../packages/ui/AGENTS.md?raw';

export function GET() {
  return new Response(guide, { headers: { 'content-type': 'text/markdown; charset=utf-8' } });
}
