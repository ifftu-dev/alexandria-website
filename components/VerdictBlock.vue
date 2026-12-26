<script setup lang="ts">
/**
 * One credential’s verdict: Valid, Not valid or Can’t confirm yet, with the
 * one line each carries (who stands behind it and the status date; the reason;
 * what is missing and the next step), and the details collapsed beneath.
 *
 * The verdict’s wording, symbol and color come from the acceptance decision
 * alone (utils/verdict.ts). A self-reported line takes the caution color and
 * leaves the verdict as it is.
 */
import type { CheckedBy } from '~/utils/checkedBy'
import type { VerdictView } from '~/utils/verdict'

withDefaults(defineProps<{
  view: VerdictView
  /** Names the credential in a list of several. */
  label?: string
  /** A row among several rather than the one result on the page. */
  row?: boolean
  /** The build that checked it, for the Details. */
  checkedBy?: CheckedBy | null
}>(), { label: undefined, row: false, checkedBy: null })
</script>

<template>
  <article class="vb" :class="[view.state, { row }]">
    <component :is="row ? 'h3' : 'p'" class="vb-verdict">
      <span class="vb-sym" aria-hidden="true">{{ view.symbol }}</span>
      <span>{{ view.verdict }}</span>
      <span v-if="label" class="vb-label">{{ label }}</span>
    </component>

    <template v-if="view.state === 'valid'">
      <p v-if="view.provenance" class="vb-line vb-prov" :class="{ caution: view.provenance.caution }">
        {{ view.provenance.text }}
      </p>
      <p v-if="view.status" class="vb-line vb-status">{{ view.status }}</p>
    </template>
    <template v-else>
      <p v-if="view.reason" class="vb-line">{{ view.reason }}</p>
      <p v-if="view.nextStep" class="vb-line vb-next">{{ view.nextStep }}</p>
    </template>

    <VerdictDetails :details="view.details" :show-provenance="view.state !== 'valid'" :checked-by="checkedBy" />
  </article>
</template>

<style scoped>
.vb {
  border: 1px solid rgb(var(--color-border));
  border-radius: 14px;
  padding: 20px;
  background: rgb(var(--color-card));
}
.vb.row { padding: 16px; }
.vb.valid { border-color: rgb(var(--color-ok) / 0.5); }
.vb.not-valid { border-color: rgb(var(--color-no) / 0.5); }
.vb.cannot-confirm { border-color: rgb(var(--color-warn) / 0.5); }

.vb-verdict { margin: 0; font-size: 19px; font-weight: 700; display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px 9px; letter-spacing: -0.01em; }
.vb.row .vb-verdict { font-size: 16px; }
.vb.valid .vb-verdict { color: rgb(var(--color-ok)); }
.vb.not-valid .vb-verdict { color: rgb(var(--color-no)); }
.vb.cannot-confirm .vb-verdict { color: rgb(var(--color-warn)); }
.vb-sym { width: 1em; text-align: center; }
.vb-label { font-family: var(--font-mono); font-size: 12px; font-weight: 500; color: rgb(var(--color-muted-foreground)); }

.vb-line { margin: 8px 0 0; font-size: 14px; line-height: 1.55; overflow-wrap: anywhere; }
.vb-prov.caution { color: rgb(var(--color-warn)); font-weight: 600; }
.vb-status { color: rgb(var(--color-muted-foreground)); font-size: 13px; }
.vb-next { font-weight: 600; }
</style>
