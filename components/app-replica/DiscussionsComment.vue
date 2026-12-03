<script setup lang="ts">
// Replicates the app's src/components/opinions/ThreadComment.vue: a comment with its collapse
// toggle, votes, Reply (for people whose credential qualifies them in this topic) and actions,
// and its replies below it, nested up to eight levels.
interface Item { id: string; parent_id: string | null; author_did: string; body: string; created_at: number; edited: boolean; deleted: boolean; score: number; my_vote: number; reported: boolean }
type Action = { kind: 'vote'; value: number } | { kind: 'comment' | 'edit_comment'; body: string } | { kind: 'delete' } | { kind: 'report'; reason: string }
const props = defineProps<{ item: Item; items: Item[]; actor: string; eligible: boolean; depth: number; sort: string }>()
const emit = defineEmits<{ act: [item: Item, action: Action, parent?: string] }>()
const collapsed = ref(false)
const mode = ref<'reply' | 'edit' | null>(null)
const body = ref('')
const consent = ref(false)
const children = computed(() => props.items.filter(c => c.parent_id === props.item.id).sort((a, b) => props.sort === 'top' ? b.score - a.score || a.created_at - b.created_at : a.created_at - b.created_at))
function edit() { mode.value = 'edit'; body.value = props.item.body; consent.value = false }
function reply() { mode.value = 'reply'; body.value = ''; consent.value = false }
function submit() {
  if (!body.value.trim() || !consent.value) return
  emit('act', props.item, { kind: mode.value === 'edit' ? 'edit_comment' : 'comment', body: body.value.trim() }, mode.value === 'reply' ? props.item.id : undefined)
  mode.value = null; body.value = ''; consent.value = false
}
</script>

<template>
  <article class="comment" :class="{ deep: depth > 2 }">
    <div class="head">
      <button type="button" :aria-expanded="!collapsed" aria-label="Collapse or expand replies" class="toggle" @click="collapsed = !collapsed">{{ collapsed ? '+' : '−' }}</button>
      <AppReplicaDiscussionsMeta :author="item.author_did" :created-at="item.created_at" :own="item.author_did === actor" :edited="item.edited" />
    </div>
    <template v-if="!collapsed">
      <p class="body" :class="{ gone: item.deleted }">{{ item.deleted ? '[Comment deleted]' : item.body }}</p>
      <div v-if="!item.deleted" class="bar">
        <AppReplicaDiscussionsVotes :score="item.score" :vote="item.my_vote" @vote="emit('act', item, { kind: 'vote', value: $event })" />
        <button v-if="depth < 8" type="button" :disabled="!eligible" class="reply" @click="reply">Reply</button>
        <AppReplicaDiscussionsActions class="end" :deleted="item.deleted" :reported="item.reported" :owner="actor === item.author_did" :can-edit="eligible" @edit="edit" @act="emit('act', item, $event)" />
      </div>
      <form v-if="mode" class="form" @submit.prevent="submit">
        <textarea v-model="body" maxlength="10000" required rows="3" aria-label="Comment" class="input" />
        <label class="consent"><input v-model="consent" type="checkbox">Publish this comment and its qualifying credential and endorsement evidence to peers.</label>
        <div class="row"><button type="submit" class="ard-btn ard-btn-sm" :disabled="!body.trim() || !consent">Submit</button><button type="button" class="cancel" @click="mode = null">Cancel</button></div>
      </form>
      <AppReplicaDiscussionsComment v-for="child in children" :key="child.id" :item="child" :items="items" :actor="actor" :eligible="eligible" :depth="depth + 1" :sort="sort" @act="(i, a, p) => emit('act', i, a, p)" />
    </template>
  </article>
</template>

<style scoped>
.comment { margin-top: 1.5rem; min-width: 0; border-inline-start: 1px solid color-mix(in srgb, var(--app-border) 50%, transparent); padding-inline-start: 0.75rem; }
.comment.deep { padding-inline-start: 0.5rem; }
@container ar (min-width: 640px) { .comment, .comment.deep { padding-inline-start: 1rem; } }
.head { display: flex; align-items: center; gap: 0.5rem; }
.toggle { display: flex; width: 1.5rem; height: 1.5rem; flex-shrink: 0; align-items: center; justify-content: center; border: 0; border-radius: 0.25rem; background: transparent; padding: 0; font: inherit; font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); cursor: pointer; }
.toggle:hover { background: var(--app-muted); }
.body { margin: 0.75rem 0 0; white-space: pre-wrap; overflow-wrap: break-word; font-size: 0.875rem; line-height: 1.625; }
.body.gone { font-style: italic; color: var(--app-muted-foreground); }
.bar { margin-top: 0.75rem; display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; }
.reply { border: 0; background: transparent; padding: 0; font: inherit; font-size: 0.75rem; line-height: 1rem; font-weight: 500; color: var(--app-muted-foreground); cursor: pointer; }
.reply:disabled { opacity: 0.4; cursor: default; }
.end { margin-inline-start: auto; }
.form { margin-top: 0.75rem; }
.form > * + * { margin-top: 0.75rem; }
.form .input { width: 100%; }
.consent { display: flex; gap: 0.5rem; font-size: 0.75rem; line-height: 1rem; color: var(--app-muted-foreground); }
.consent input { margin: 0; }
.row { display: flex; gap: 0.75rem; }
.cancel { border: 0; background: transparent; padding: 0; font: inherit; font-size: 0.75rem; line-height: 1rem; color: var(--app-foreground); cursor: pointer; }
</style>
