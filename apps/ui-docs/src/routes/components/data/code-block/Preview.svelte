<script lang="ts">
  import { CodeBlock } from '@orchardlabs/ui';

  const code = `FROM node:24-alpine
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN corepack enable && pnpm install --frozen-lockfile
COPY . .
CMD ["node", "server.js"]`;
</script>

<CodeBlock {code} title="Dockerfile" syntax="dockerfile" />
