import type { Handle } from '@sveltejs/kit';
import { fontGate } from '@orchardlabs/ui/tokens/font-gate';

const gate = fontGate({ wait: 3000, also: ["'JetBrains Mono'"] });

export const handle: Handle = ({ event, resolve }) =>
  resolve(event, {
    transformPageChunk: ({ html }) =>
      html.replace('%ui.fonts.head%', () => gate.head).replace('%ui.fonts.body%', () => gate.body)
  });
