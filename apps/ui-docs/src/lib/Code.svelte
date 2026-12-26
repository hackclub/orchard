<script lang="ts">
  import { highlight } from './highlight';

  let { code }: { code: string } = $props();
</script>

<pre><code
    >{#each highlight(code) as token, i (i)}{#if token.kind}<span class={token.kind}
          >{token.text}</span
        >{:else}{token.text}{/if}{/each}</code
  ></pre>

<style>
  pre {
    margin: 0;
    font-family: var(--font-mono);
    font-size: var(--text-callout);
    line-height: 1.65;
    tab-size: 2;
  }
  .keyword {
    color: var(--syntax-keyword);
  }
  .string {
    color: var(--syntax-string);
  }
  .number {
    color: var(--syntax-number);
  }
  .literal {
    color: var(--syntax-literal);
  }
  .key {
    color: var(--syntax-key);
  }
  .tag {
    color: var(--syntax-tag);
  }
  .comment {
    color: var(--syntax-comment);
  }
  .punct {
    color: var(--syntax-punct);
  }
</style>
