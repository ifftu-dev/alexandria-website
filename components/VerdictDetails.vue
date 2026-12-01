<script setup lang="ts">
/**
 * The collapsed detail under a verdict: per-check results, the verifier’s
 * reason codes, where the status came from, what the page cannot tell and
 * what it did not check. Out of the way unless asked for.
 */
import type { CheckRow, VerdictDetails } from '~/utils/verdict'

defineProps<{
  details: VerdictDetails
  /** Repeat who stands behind it, for verdicts whose headline leaves it out. */
  showProvenance: boolean
}>()

const MARK: Record<CheckRow['state'], string> = { pass: '✓', fail: '✕', unknown: '?', skip: '–' }
</script>

<template>
  <details class="vd">
    <summary>Details</summary>

    <p v-if="showProvenance && details.provenance" class="vd-p" :class="{ caution: details.provenance.caution }">
      {{ details.provenance.text }}
    </p>

    <ul class="vd-checks">
      <li v-for="check in details.checks" :key="check.label" :class="check.state">
        <span class="vd-mark" aria-hidden="true">{{ MARK[check.state] }}</span>
        <span><b>{{ check.label }}</b> <span class="vd-detail">{{ check.detail }}</span></span>
      </li>
    </ul>

    <dl class="vd-meta">
      <dt>Reason codes</dt>
      <dd class="mono">{{ details.reasonCodes.length ? details.reasonCodes.join(', ') : 'none' }}</dd>
      <dt>Status</dt>
      <dd>{{ details.statusSource }}</dd>
      <dt>Holder</dt>
      <dd>{{ details.holder }}</dd>
      <template v-if="details.credentialId">
        <dt>Credential</dt>
        <dd class="mono">{{ details.credentialId }}</dd>
      </template>
    </dl>

    <p class="vd-h">Not checked here</p>
    <ul class="vd-not">
      <li v-for="line in details.notChecked" :key="line">{{ line }}</li>
    </ul>
  </details>
</template>

<style scoped>
.vd { margin-top: 14px; border-top: 1px solid rgb(var(--color-border)); padding-top: 10px; }
.vd summary {
  cursor: pointer;
  font-size: 12.5px;
  font-weight: 600;
  color: rgb(var(--color-primary));
  min-height: 40px;
  display: flex;
  align-items: center;
  width: max-content;
}
.vd summary::marker, .vd summary::-webkit-details-marker { display: none; }
.vd summary::before { content: '›'; display: inline-block; width: 14px; transition: transform 150ms ease; }
.vd[open] summary::before { transform: rotate(90deg); }
@media (prefers-reduced-motion: reduce) { .vd summary::before { transition: none; } }

.vd-p { margin: 4px 0 0; font-size: 12.5px; line-height: 1.55; overflow-wrap: anywhere; }
.vd-p.caution { color: rgb(var(--color-warn)); }

.vd-checks { list-style: none; margin: 10px 0 0; padding: 0; display: grid; gap: 8px; }
.vd-checks li { display: flex; gap: 10px; font-size: 12.5px; line-height: 1.5; }
.vd-mark { flex: none; width: 15px; font-weight: 700; }
.vd-checks li.pass .vd-mark { color: rgb(var(--color-ok)); }
.vd-checks li.fail .vd-mark { color: rgb(var(--color-no)); }
.vd-checks li.unknown .vd-mark { color: rgb(var(--color-warn)); }
.vd-checks li.skip .vd-mark { color: rgb(var(--color-muted-foreground)); }
.vd-detail { color: rgb(var(--color-muted-foreground)); }

.vd-meta { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 6px 14px; margin: 14px 0 0; }
.vd-meta dt { font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: rgb(var(--color-muted-foreground)); padding-top: 2px; }
.vd-meta dd { margin: 0; font-size: 12.5px; line-height: 1.55; overflow-wrap: anywhere; }

.vd-h { margin: 14px 0 0; font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: rgb(var(--color-muted-foreground)); }
.vd-not { margin: 6px 0 0; padding-inline-start: 18px; display: grid; gap: 4px; }
.vd-not li { font-size: 12.5px; line-height: 1.55; color: rgb(var(--color-muted-foreground)); }

@media (max-width: 480px) {
  .vd-meta { grid-template-columns: minmax(0, 1fr); gap: 2px; }
  .vd-meta dd { margin-bottom: 8px; }
}
</style>
