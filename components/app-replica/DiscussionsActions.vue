<script setup lang="ts">
// Replicates the app's src/components/opinions/ThreadActions.vue: Edit and Delete for your own
// contributions, Report for everyone, each confirming in an inline form.
const props = defineProps<{ deleted: boolean; reported: boolean; owner: boolean; canEdit: boolean }>()
const emit = defineEmits<{ act: [action: { kind: 'delete' } | { kind: 'report'; reason: string }]; edit: [] }>()
const REASONS = [['spam', 'Spam'], ['harassment', 'Harassment'], ['misinformation', 'Misinformation'], ['off_topic', 'Off topic'], ['other', 'Other']] as const
const menu = ref<'delete' | 'report' | null>(null)
const reason = ref('spam')
function submit() {
  emit('act', menu.value === 'delete' ? { kind: 'delete' } : { kind: 'report', reason: reason.value })
  menu.value = null
}
</script>

<template>
  <div class="thread-actions">
    <div class="row">
      <button v-if="owner && !deleted" type="button" class="edit" :disabled="!props.canEdit" @click="emit('edit')">Edit</button>
      <button v-if="owner && !deleted" type="button" @click="menu = menu === 'delete' ? null : 'delete'">Delete</button>
      <button v-if="!deleted" type="button" :disabled="reported" @click="menu = menu === 'report' ? null : 'report'">{{ reported ? 'Reported' : 'Report' }}</button>
    </div>
    <form v-if="menu" class="confirm" @submit.prevent="submit">
      <p>{{ menu === 'delete' ? 'Delete this contribution from the thread? A signed deletion will sync to peers. Replies remain, and copies already held by other people cannot be erased.' : 'This publishes a signed report and its reason to peers. Reports do not automatically remove content. Do not include private information.' }}</p>
      <select v-if="menu === 'report'" v-model="reason" aria-label="Reason for report"><option v-for="[value, label] in REASONS" :key="value" :value="value">{{ label }}</option></select>
      <div class="row"><button type="submit" class="go">{{ menu === 'delete' ? 'Delete' : 'Publish report' }}</button><button type="button" @click="menu = null">Cancel</button></div>
    </form>
  </div>
</template>

<style scoped>
.thread-actions { font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.row { display: flex; gap: 1rem; }
button { padding: 0; border: 0; background: transparent; color: inherit; font: inherit; cursor: pointer; }
button:disabled { cursor: default; }
.edit:disabled { opacity: 0.4; }
.confirm { margin-top: 0.75rem; border: 1px solid var(--app-border); border-radius: var(--radius-xl); padding: 1rem; }
.confirm > * + * { margin-top: 0.75rem; }
.confirm p { margin-bottom: 0; }
select { appearance: none; border: 1px solid var(--app-border); border-radius: var(--radius-lg); background: var(--app-background) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='none' stroke='%236b7280' stroke-width='1.8'%3E%3Cpath d='m5 7.5 5 5 5-5'/%3E%3C/svg%3E") no-repeat right 0.75rem center / 1rem; padding: 0.5rem 2.5rem 0.5rem 0.5rem; color: var(--app-foreground); font: inherit; }
.go { font-weight: 500; color: var(--app-primary); }
@media (pointer: coarse) { .thread-actions button { min-height: 44px; } }
</style>
