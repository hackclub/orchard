<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { untrack } from 'svelte';
  import { Eye, EyeOff, Lock, LockOpen, Plus, Trash2, TriangleAlert, X } from '@lucide/svelte';
  import CopyButton from '../data/CopyButton.svelte';
  import Button from '../forms/Button.svelte';
  import Textarea from '../forms/Textarea.svelte';
  import { arrive, depart, group, reflow, resize } from '../../motion/index';
  import Popover from '../overlays/Popover.svelte';
  import Tooltip from '../overlays/Tooltip.svelte';
  import { envVarsToRaw, looksSecretKey, rawToEnvVars } from './env';
  import { rowKeys } from './keys';
  import { appear, arriveFlush, moveFocus, swap } from './motion.svelte';
  import type { EnvVarEditorProps, EnvVarEditorRow, EnvVarIssue } from './types';

  let {
    rows = $bindable([] as EnvVarEditorRow[]),
    mode = $bindable('grid'),
    raw = $bindable(''),
    secrets = false,
    stored = new Set<string>(),
    issues = new Map<string, EnvVarIssue[]>(),
    reference = undefined,
    confirmSecret = false,
    minRows = 0,
    stack = true,
    disabled = false,
    onedit = undefined,
    accessory = undefined,
    tokenized = undefined,
    addon = undefined
  }: EnvVarEditorProps = $props();

  let revealed = $state<Set<number>>(new Set());
  let replacing = $state<Set<number>>(new Set());
  const touched = new Set<number>();
  let focusId: number | null = null;
  let sheet = $state<HTMLElement>();
  const { keysOf, plan, fresh, keyOf, stateOf } = rowKeys<EnvVarEditorRow>(
    (row, before) => row.value === before.value && row.key.trim() === before.key.trim()
  );
  const keys = $derived(keysOf(rows));
  let shownMode = untrack(() => mode);

  $effect.pre(() => {
    const next = mode;
    if (next === shownMode) return;
    shownMode = next;
    untrack(() => {
      if (next === 'raw') {
        raw = envVarsToRaw(rows);
        return;
      }
      const merged = merge(rawToEnvVars(raw));
      place([...merged.map(({ id }) => id), fresh()], [...merged.map(({ row }) => row), blank()]);
    });
  });

  $effect.pre(() => {
    void stored;
    untrack(() => {
      if (replacing.size) replacing = new Set();
    });
  });

  function place(ids: number[], next: EnvVarEditorRow[]) {
    plan(ids);
    rows = next;
    untrack(() => keys);
  }

  function blank(key = '', value = '', secret = false): EnvVarEditorRow {
    return secrets ? { key, value, secret } : { key, value };
  }

  function merge(parsed: { key: string; value: string }[]) {
    const taken = new Set<number>();
    const before = new Map(rows.filter((r) => r.key.trim()).map((r) => [r.key.trim(), r]));
    return parsed.map(({ key, value }) => {
      const old = before.get(key);
      const secret = old ? !!old.secret || stored.has(key) : stored.has(key) || looksSecretKey(key);
      const row = blank(key, value, secret);
      if (old?.sealed) row.sealed = true;
      const known = old ? keyOf(old) : -1;
      const id = known < 0 || taken.has(known) ? fresh() : known;
      taken.add(id);
      return { row, id };
    });
  }

  function locked(row: EnvVarEditorRow) {
    return secrets && hasStored(row);
  }

  function keyEdited(row: EnvVarEditorRow) {
    if (secrets && !hasStored(row) && !touched.has(stateOf(row))) {
      row.secret = looksSecretKey(row.key);
    }
    if (hasStored(row)) row.secret = true;
    edited();
  }

  function edited() {
    onedit?.();
  }

  function toggle(set: Set<number>, id: number) {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  }

  function addRow() {
    place([...keys, fresh()], [...rows, blank()]);
    edited();
  }

  function removeRow(i: number) {
    if (rows.length <= minRows) return;
    moveFocus(sheet, i, '[data-env-remove] button');
    place(keys.toSpliced(i, 1), rows.toSpliced(i, 1));
    edited();
  }

  function hasStored(row: EnvVarEditorRow) {
    return stored.has(row.key.trim());
  }

  function sealed(row: EnvVarEditorRow) {
    return (
      secrets && !!row.secret && hasStored(row) && row.value === '' && !replacing.has(stateOf(row))
    );
  }

  function setSecret(row: EnvVarEditorRow, secret: boolean) {
    if (locked(row)) return;
    touched.add(stateOf(row));
    row.secret = secret;
    edited();
  }

  function replace(row: EnvVarEditorRow) {
    const id = stateOf(row);
    replacing = new Set(replacing).add(id);
    focusId = id;
  }

  function keep(row: EnvVarEditorRow) {
    row.value = '';
    const next = new Set(replacing);
    next.delete(stateOf(row));
    replacing = next;
    edited();
  }

  function claimFocus(id: number) {
    return (el: HTMLInputElement) => {
      if (focusId !== id) return;
      focusId = null;
      el.focus();
    };
  }

  function onPaste(e: ClipboardEvent, i: number) {
    const text = e.clipboardData?.getData('text') ?? '';
    if (!text.includes('\n') && !text.includes('=')) return;
    const parsed = rawToEnvVars(text);
    if (parsed.length === 0) return;
    e.preventDefault();
    const pasted = new Set(parsed.map((p) => p.key));
    const merged = merge(parsed);
    const next = rows
      .map((row, at) => ({ row, id: keys[at] }))
      .filter(({ row }, at) => at !== i && !pasted.has(row.key.trim()));
    next.splice(Math.min(i, next.length), 0, ...merged);
    place(
      next.map(({ id }) => id),
      next.map(({ row }) => row)
    );
    edited();
  }

  function masked(row: EnvVarEditorRow) {
    if (revealed.has(stateOf(row))) return false;
    return secrets ? !!row.secret : true;
  }

  function placeholder(row: EnvVarEditorRow) {
    if (secrets && hasStored(row) && row.value === '') return 'New value';
    return row.key.trim() ? 'value' : '';
  }
</script>

<div
  class="frame"
  data-field
  class:frame--grid={mode !== 'raw'}
  {@attach mode === 'raw' ? undefined : resize()}
  {@attach swap(() => mode)}
>
  {#if mode === 'raw'}
    <Textarea
      bind:value={raw}
      oninput={edited}
      {disabled}
      mono
      rows={8}
      autoGrow
      maxRows={20}
      aria-label="Environment variables as a .env file"
      placeholder={'KEY1=value1\nKEY2=value2\n# Comments are ignored'}
    />
  {:else}
    <div
      class="sheet"
      class:sheet--stack={stack}
      class:sheet--disabled={disabled}
      role="list"
      aria-label="Environment variables"
      bind:this={sheet}
      {@attach reflow()}
      {@attach group('plate', { rows: '[data-env-row]' })}
    >
      {#each rows as row, i (keys[i])}
        {@const id = stateOf(row)}
        {@const key = row.key.trim()}
        {@const found = (key && issues.get(key)) || []}
        {@const tone = found.some((f) => f.tone === 'error') ? 'error' : 'warning'}
        <div class="row" role="listitem" data-env-row in:arriveFlush out:depart>
          <div class="key">
            <input
              class="cell cell--key"
              placeholder="KEY"
              aria-label="Variable name"
              autocomplete="off"
              spellcheck={false}
              {disabled}
              bind:value={row.key}
              oninput={() => keyEdited(row)}
              onpaste={(e) => onPaste(e, i)}
            />
            {#if found.length}
              <span class="flag" in:arrive out:depart>
                <Tooltip text={found.map((f) => f.text).join(' ')} delay={0}>
                  <span
                    class="issue issue--{tone}"
                    role="img"
                    aria-label={found.map((f) => f.text).join(' ')}
                  >
                    <Icon icon={TriangleAlert} text="body" weight="medium" />
                  </span>
                </Tooltip>
              </span>
            {/if}
          </div>
          {#if sealed(row)}
            <div class="cell--value value sealed" in:appear>
              <span class="sealed-label">
                <Icon icon={Lock} text="footnote" />Hidden
                <Button
                  variant="ghost"
                  size="sm"
                  icon={X}
                  label="Clear the hidden value of {key} and type a new one"
                  {disabled}
                  onclick={() => replace(row)}
                />
              </span>
            </div>
          {:else if tokenized?.(row)}
            <div class="cell--value value" in:appear>
              <span class="token-slot">{@render accessory?.(row, i)}</span>
            </div>
          {:else}
            <div
              class="cell--value value"
              in:appear
              {@attach swap(() => masked(row), { text: '.cell' })}
            >
              <input
                class="cell"
                type={masked(row) ? 'password' : 'text'}
                placeholder={placeholder(row)}
                aria-label={row.key ? `Value of ${row.key}` : 'Value'}
                autocomplete="off"
                spellcheck={false}
                {disabled}
                bind:value={row.value}
                oninput={edited}
                onkeydown={(e) => {
                  if (e.key === 'Escape' && replacing.has(id)) keep(row);
                }}
                onblur={() => {
                  if (replacing.has(id) && row.value === '') keep(row);
                }}
                {@attach claimFocus(id)}
              />
              {@render accessory?.(row, i)}
            </div>
          {/if}
          <div class="tools" class:tools--wide={secrets}>
            {#if (secrets ? row.secret : true) && !sealed(row) && !tokenized?.(row)}
              <span class="tool">
                <Button
                  variant="ghost"
                  size="sm"
                  icon={revealed.has(id) ? EyeOff : Eye}
                  label={revealed.has(id) ? 'Hide value' : 'Show value'}
                  onclick={() => (revealed = toggle(revealed, id))}
                />
              </span>
            {/if}
            {#if reference && key}
              <span class="tool">
                <CopyButton text={reference(key)} label="Copy {reference(key)}" {disabled} />
              </span>
            {/if}
            {#if secrets}
              <span class="tool">
                {#if locked(row)}
                  <Tooltip text="Sealed. Remove it and add it back to make it visible">
                    <Button
                      variant="tinted"
                      size="sm"
                      icon={Lock}
                      label="{key} is sealed. Remove it and add it back to make it visible"
                      aria-disabled="true"
                    />
                  </Tooltip>
                {:else if row.secret || !confirmSecret}
                  <Button
                    variant={row.secret ? 'tinted' : 'ghost'}
                    size="sm"
                    icon={row.secret ? Lock : LockOpen}
                    label={row.secret ? 'Make plain' : 'Make secret'}
                    aria-pressed={!!row.secret}
                    {disabled}
                    onclick={() => setSecret(row, !row.secret)}
                  />
                {:else}
                  <Popover placement="bottom-end">
                    {#snippet trigger(attrs)}
                      <Button
                        {...attrs}
                        variant="ghost"
                        size="sm"
                        icon={LockOpen}
                        label="Make secret"
                        aria-pressed={false}
                        {disabled}
                      />
                    {/snippet}
                    {#snippet children({ close })}
                      <div class="confirm">
                        <p class="confirm-title">Make {key || 'this value'} secret</p>
                        <p class="confirm-text">
                          Once saved, nobody can read it again. You can still replace it.
                        </p>
                        <div class="confirm-actions">
                          <Button variant="ghost" size="sm" onclick={close}>Cancel</Button>
                          <Button
                            variant="primary"
                            size="sm"
                            icon={Lock}
                            onclick={() => {
                              setSecret(row, true);
                              close();
                            }}>Make secret</Button
                          >
                        </div>
                      </div>
                    {/snippet}
                  </Popover>
                {/if}
              </span>
            {/if}
            <span class="tool" data-env-remove>
              <Button
                variant="ghost"
                size="sm"
                icon={Trash2}
                label="Remove variable"
                disabled={disabled || rows.length <= minRows}
                onclick={() => removeRow(i)}
              />
            </span>
          </div>
        </div>
      {/each}
      <div class="add" data-list-add>
        <Button variant="ghost" size="sm" icon={Plus} {disabled} onclick={addRow}
          >Add variable</Button
        >
        {@render addon?.()}
      </div>
    </div>
  {/if}
</div>

<style>
  .frame {
    --env-pad: var(--inset-panel);
    min-width: 0;
  }
  .frame--grid {
    overflow: clip;
    border-radius: calc(var(--radius-inner, var(--radius-data)) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-raised);
  }
  .sheet--stack {
    container-type: inline-size;
  }
  .row {
    --line: linear-gradient(var(--rule), var(--rule)) no-repeat;
    position: relative;
    display: flex;
    align-items: center;
    width: 100%;
    min-height: var(--control-lg);
    padding-right: var(--space-1);
    background: var(--line) 0 100% / 100% 1px;
  }
  .cell {
    min-width: 0;
    height: var(--control-lg);
    padding: 0 var(--env-pad);
    border: none;
    background: transparent;
    color: var(--text-default);
    font-family: var(--font-mono);
    font-size: var(--text-callout);
  }
  .cell:focus-visible,
  .key:has(.cell--key:focus-visible) {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(var(--space-1) * -1);
    border-radius: var(--radius-field);
    corner-shape: var(--corner-capsule);
  }
  .key .cell--key:focus-visible {
    outline-color: transparent;
  }
  .cell {
    text-overflow: ellipsis;
  }
  .cell::placeholder {
    color: var(--text-faint);
  }
  .key {
    display: flex;
    align-items: center;
    align-self: stretch;
    gap: var(--gap-control);
    flex: 2;
    min-width: 0;
    padding-right: var(--space-3);
  }
  .cell--key {
    flex: 1;
    font-weight: var(--weight-medium);
  }
  .flag {
    display: inline-flex;
  }
  .issue {
    display: grid;
    place-items: center;
    color: var(--status-warning);
  }
  .issue--error {
    color: var(--status-error);
  }
  .cell--value {
    flex: 3;
    min-width: 0;
    align-self: stretch;
    background: var(--line) 0 0 / 1px 100%;
  }
  .value {
    display: flex;
    align-items: center;
    gap: var(--gap-hint);
  }
  .value .cell {
    flex: 1;
    color: var(--text-muted);
  }
  .token-slot {
    display: flex;
    min-width: 0;
    padding-inline: var(--space-2);
  }
  .sealed-label {
    display: flex;
    align-items: center;
    gap: var(--gap-control-sm);
    flex: 1;
    padding-left: var(--env-pad);
    color: var(--text-muted);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
  }
  .tools {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: calc(var(--space-1) / 2);
    flex-shrink: 0;
  }
  .tools--wide {
    width: 7.5rem;
  }
  .tool {
    display: inline-flex;
    opacity: 0;
    transition: opacity var(--fade-out) var(--curve-in);
  }
  @starting-style {
    .row .tool.tool {
      opacity: 0;
    }
  }
  .row:has(:focus-visible) .tool,
  .tool:has(:popover-open) {
    opacity: 1;
    transition: opacity var(--fade-in) var(--curve-out);
  }
  @media (hover: hover) and (pointer: fine) {
    .row:hover .tool {
      opacity: 1;
      transition: opacity var(--fade-in) var(--curve-out);
    }
  }
  @media not ((hover: hover) and (pointer: fine)) {
    .tool {
      opacity: 1;
    }
  }
  @container (max-width: 26rem) {
    .sheet--stack .row {
      flex-wrap: wrap;
    }
    .sheet--stack .key {
      flex: 1;
      height: var(--control-lg);
    }
    .sheet--stack .tools,
    .sheet--stack .tools--wide {
      width: auto;
    }
    .sheet--stack .cell--value {
      order: 1;
      flex: 0 0 calc(100% + var(--space-1));
      min-height: var(--control-lg);
      margin-right: calc(var(--space-1) * -1);
      background: none;
    }
  }
  .sheet--disabled .cell {
    opacity: 0.5;
    cursor: not-allowed;
  }
  .sheet--disabled > :global([data-group-plate]) {
    display: none;
  }
  @media (pointer: coarse) {
    .row {
      min-height: var(--row-table);
    }
    .cell,
    .sheet--stack .key,
    .sheet--stack .cell--value {
      height: var(--row-table);
      min-height: var(--row-table);
      font-size: var(--text-touch);
    }
    .tools {
      gap: var(--space-4);
    }
    .tools--wide {
      width: 10rem;
    }
  }
  .add {
    display: flex;
    align-items: center;
    gap: var(--gap-hint);
    padding: var(--space-1);
  }
  .confirm {
    display: flex;
    flex-direction: column;
    gap: var(--gap-hint);
    max-width: 17rem;
    padding: var(--card-pad-sm);
  }
  .confirm-title {
    font-weight: var(--weight-medium);
    color: var(--text-default);
  }
  .confirm-text {
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    color: var(--text-muted);
  }
  .confirm-actions {
    display: flex;
    justify-content: flex-end;
    gap: var(--gap-control);
    margin-top: var(--gap-related);
  }
</style>
