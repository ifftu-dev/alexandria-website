<script setup lang="ts">
// Replicates the app's src/components/opinions/ThreadComposer.vue: post type, title, link,
// body, the publishing consent and the media pickers. The replica uploads nothing, so the file
// pickers say so, and a video post (which needs an uploaded video) cannot be published here.
interface ComposerContent { title: string; body: string; post_kind: 'text' | 'link' | 'video'; url: string | null; video_cid: string | null; thumbnail_cid: string | null }
const props = defineProps<{ initial?: ComposerContent; submitLabel?: string }>()
const emit = defineEmits<{ submit: [content: ComposerContent]; cancel: [] }>()
const { say } = useAppReplica()
const kind = ref<ComposerContent['post_kind']>(props.initial?.post_kind ?? 'text')
const title = ref(props.initial?.title ?? '')
const body = ref(props.initial?.body ?? '')
const link = ref(props.initial?.url ?? '')
const video = ref(props.initial?.video_cid ?? null)
const consent = ref(false)
const KINDS = [['text', 'Text'], ['link', 'Link'], ['video', 'Video']] as const
const valid = computed(() => title.value.trim() && (kind.value === 'text' ? body.value.trim() : kind.value === 'link' ? /^https?:\/\//.test(link.value) : video.value) && consent.value)
function pick() { say('Media is published to peers from the app, so the replica does not upload files.') }
function submit() {
  if (!valid.value) return
  emit('submit', { title: title.value.trim(), body: body.value.trim(), post_kind: kind.value, url: kind.value === 'link' ? link.value.trim() : null, video_cid: kind.value === 'video' ? video.value : null, thumbnail_cid: props.initial?.thumbnail_cid ?? null })
}
</script>

<template>
  <form class="composer" @submit.prevent="submit">
    <div class="kinds" role="group" aria-label="Post type">
      <button v-for="[k, label] in KINDS" :key="k" type="button" :class="{ 'is-on': kind === k }" :aria-pressed="kind === k" @click="kind = k">{{ label }}</button>
    </div>
    <label class="field">Title<input v-model="title" required maxlength="300" class="input"></label>
    <label v-if="kind === 'link'" class="field">Link URL<input v-model="link" required type="url" placeholder="https://" class="input"></label>
    <label class="field">Your perspective<textarea v-model="body" maxlength="20000" rows="7" :required="kind === 'text'" class="input" /></label>
    <label class="consent"><input v-model="consent" type="checkbox">I agree to publish this post and its qualifying credential and endorsement evidence to peers. Uploaded media becomes publicly retrievable as soon as it is uploaded, even if I cancel this post.</label>
    <label v-if="kind === 'video'" class="field">Video · MP4 or WebM · up to 25 MB<input type="file" accept="video/mp4,video/webm" :disabled="!consent" class="file" @click.prevent="pick"><span v-if="video" class="ready">Media ready</span></label>
    <label class="field">Thumbnail (optional) · PNG, JPEG or WebP · up to 25 MB<input type="file" accept="image/png,image/jpeg,image/webp" :disabled="!consent" class="file" @click.prevent="pick"></label>
    <div class="actions"><button type="submit" class="ard-btn ard-btn-sm" :disabled="!valid">{{ submitLabel ?? (initial ? 'Save changes' : 'Publish post') }}</button><button type="button" class="cancel" @click="emit('cancel')">Cancel</button></div>
  </form>
</template>

<style scoped>
.composer > * + * { margin-top: 1rem; }
.kinds { display: flex; gap: 0.5rem; }
.kinds button { border: 0; border-radius: var(--radius-lg); padding: 0.375rem 0.75rem; font: inherit; font-size: 0.75rem; line-height: 1rem; font-weight: 500; background: color-mix(in srgb, var(--app-muted) 50%, transparent); color: var(--app-muted-foreground); cursor: pointer; }
.kinds button.is-on { background: color-mix(in srgb, var(--app-primary) 10%, transparent); color: var(--app-primary); }
.field { display: block; font-size: 0.875rem; line-height: 1.25rem; }
.field .input { margin-top: 0.25rem; }
.file { display: block; margin-top: 0.5rem; font: inherit; color: inherit; }
.ready { color: var(--app-primary); }
.consent { display: flex; align-items: flex-start; gap: 0.5rem; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-muted-foreground); }
.consent input { margin: 0.25rem 0 0; flex-shrink: 0; }
.actions { display: flex; gap: 0.75rem; }
.cancel { border: 0; background: transparent; padding: 0 1rem; font: inherit; font-size: 0.875rem; line-height: 1.25rem; color: var(--app-foreground); cursor: pointer; }
</style>
