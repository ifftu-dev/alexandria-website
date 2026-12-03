<script setup lang="ts">
/**
 * Shown in place of a verdict when the page could not load its checker: the
 * verifier module or its trust inputs did not load, or are not the files the
 * page was built with (composables/useVerifierModule.ts). Not a verdict, so it
 * takes no verdict color or symbol: one sentence and three ways forward.
 */
import { VERIFY_DOCS } from '~/utils/verifyDocs'

function reload() {
  window.location.reload()
}
</script>

<template>
  <div class="vu" role="alert">
    <p class="vu-line">This page could not load its checker, so it gives no answer.</p>
    <ul class="vu-ways">
      <li><button type="button" class="btn" @click="reload">Reload the page</button></li>
      <li><a class="btn-ghost btn-solid" :href="VERIFY_DOCS.keptFile" rel="noopener">Use the verifier file you keep</a></li>
      <li><a class="btn-ghost btn-solid" :href="VERIFY_DOCS.app" rel="noopener">Use the Alexandria app</a></li>
    </ul>
  </div>
</template>

<style scoped>
.vu {
  border: 1px solid rgb(var(--color-border));
  border-radius: 14px;
  padding: 20px;
  background: rgb(var(--color-card));
}
.vu-line { margin: 0; font-size: 15px; font-weight: 600; line-height: 1.5; color: rgb(var(--color-foreground)); }
.vu-ways { display: flex; flex-wrap: wrap; gap: 8px; margin: 14px 0 0; padding: 0; list-style: none; }
@media (max-width: 480px) {
  .vu-ways { flex-direction: column; }
  .vu-ways .btn, .vu-ways .btn-solid { width: 100%; justify-content: center; }
}
</style>
