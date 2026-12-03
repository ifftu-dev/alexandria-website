<script setup lang="ts">
// Replicates src/components/credential/SelectiveShareModal.vue ("Share selected
// details", the share flow’s advanced option): credential, details to reveal,
// audience and a one-time code. Create builds a demo presentation locally; Copy
// copies it. The app asks the backend to sign the presentation.
import { SKILLS_DEMO } from './Skills.vue'

const props = defineProps<{ open: boolean; credKey?: string | null }>()
const emit = defineEmits<{ close: [] }>()
const demo = inject(SKILLS_DEMO)!
const form = reactive({ credential: '', reveal: 'credentialSubject.level', audience: '', nonce: '' })
const result = ref<string | null>(null)
function uuid(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : '6f1c2a9e-3b4d-4e5f-8a7b-9c0d1e2f3a4b'
}
watch(() => props.open, (open) => {
  if (!open) return
  Object.assign(form, { credential: (props.credKey && demo.cred(props.credKey)?.id) ?? '', reveal: 'credentialSubject.level', audience: '', nonce: uuid() })
  result.value = null
}, { immediate: true })
function create() {
  result.value = JSON.stringify({
    '@context': ['https://www.w3.org/ns/credentials/v2'], type: ['VerifiablePresentation'], holder: demo.learnerDid,
    audience: form.audience || null, nonce: form.nonce, credentialIds: [form.credential],
    revealed: form.reveal.split(',').map(s => s.trim()).filter(Boolean),
    proof: { type: 'DataIntegrityProof', cryptosuite: 'eddsa-rdfc-2022', proofPurpose: 'authentication', proofValue: 'z58DAdFfa9SkqZMVPxAQpic7ndSayn1PzZs6ZjWp1CktyGesjuTSwRdo' },
  }, null, 2)
}
async function copy() { if (result.value) await navigator.clipboard?.writeText(result.value).catch(() => {}) }
</script>

<template>
  <AppReplicaSkillsModal :open="open" title="Share selected details" max-width="36rem" @close="emit('close')">
    <div v-if="!result" class="se-stack">
      <div><label class="sk-label" for="se-cred">Credential</label><input id="se-cred" v-model="form.credential" class="sk-input" placeholder="urn:uuid:…"></div>
      <div><label class="sk-label" for="se-reveal">Details to share (comma-separated)</label><input id="se-reveal" v-model="form.reveal" class="sk-input" placeholder="credentialSubject.level"></div>
      <div><label class="sk-label" for="se-aud">Who you’re sharing with</label><input id="se-aud" v-model="form.audience" class="sk-input" placeholder="did:web:hirer.example"></div>
      <div><label class="sk-label" for="se-nonce">One-time code</label><input id="se-nonce" v-model="form.nonce" class="sk-input"></div>
    </div>
    <div v-else class="se-stack is-tight">
      <p class="se-ready">Ready to share.</p>
      <pre class="se-pre">{{ result }}</pre>
    </div>
    <template #footer>
      <div class="se-foot">
        <button type="button" class="sk-btn sk-btn-ghost" @click="emit('close')">Close</button>
        <button v-if="!result" type="button" class="sk-btn sk-btn-primary" @click="create">Create</button>
        <button v-else type="button" class="sk-btn sk-btn-outline" @click="copy">Copy</button>
      </div>
    </template>
  </AppReplicaSkillsModal>
</template>

<style scoped>
.se-stack { display: flex; flex-direction: column; gap: 1rem; }
.se-stack.is-tight { gap: 0.75rem; }
.se-ready { margin: 0; font-size: 0.875rem; line-height: 1.25rem; }
.se-pre { margin: 0; max-height: 16rem; overflow: auto; border-radius: 0.375rem; background: color-mix(in srgb, var(--app-muted) 30%, transparent); padding: 0.75rem; font-family: var(--font-app-mono); font-size: 0.75rem; line-height: 1rem; }
.pw-window.is-inline .se-pre { overflow: clip; }
.se-foot { display: flex; justify-content: flex-end; gap: 0.5rem; }
</style>
