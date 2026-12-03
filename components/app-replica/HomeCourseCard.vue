<script setup lang="ts">
// Replicates the grid variant of the app's src/components/course/CourseCard.vue: thumbnail
// with the Course pill, up to three uppercase tags (+N), title, description and author.
// The card and the author open notices, since the course page and profiles are not replicated.
export interface HomeCourse { id: string; title: string; description: string; author: string; tags: string[]; from: string; to: string; icon: string }
const props = defineProps<{ course: HomeCourse }>()
const { say } = useAppReplica()
</script>

<template>
  <a href="#" class="hcc" @click.prevent="say('The course page opens here in the app.')">
    <div class="hcc-thumb">
      <div class="hcc-img"><AppReplicaHomeThumb :from="props.course.from" :to="props.course.to" :icon="props.course.icon" /></div>
      <div class="hcc-stats">
        <span class="hcc-pill">
          <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>
          Course
        </span>
      </div>
    </div>
    <div class="hcc-body">
      <div v-if="props.course.tags.length" class="hcc-tags">
        <span v-for="tag in props.course.tags.slice(0, 3)" :key="tag" class="hcc-tag">{{ tag }}</span>
        <span v-if="props.course.tags.length > 3" class="hcc-tag hcc-tag--more">+{{ props.course.tags.length - 3 }}</span>
      </div>
      <h3 class="hcc-title">{{ props.course.title }}</h3>
      <p class="hcc-desc">{{ props.course.description }}</p>
      <div class="hcc-spacer" />
      <div class="hcc-author">
        <button type="button" class="hcc-author-link" @click.stop.prevent="say('The instructor’s profile opens here in the app.')">
          <span class="hcc-avatar"><span>{{ props.course.author.charAt(0).toUpperCase() }}</span></span>
          <span class="hcc-author-name">{{ props.course.author }}</span>
        </button>
      </div>
    </div>
  </a>
</template>

<style scoped>
.hcc {
  display: flex; flex-direction: column; height: 100%; overflow: hidden; border-radius: 0.75rem; background: var(--app-card);
  box-shadow: 0 1px 3px rgb(0 0 0 / 0.04), 0 4px 12px rgb(0 0 0 / 0.03); text-decoration: none; color: inherit; cursor: pointer;
  transition-property: scale, box-shadow, transform; transition-duration: 120ms; transition-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
}
.hcc:active { scale: 0.985; }
.hcc:hover { transform: translateY(-3px); box-shadow: 0 8px 25px rgb(0 0 0 / 0.08), 0 2px 10px rgb(0 0 0 / 0.04), 0 0 0 1px color-mix(in srgb, var(--app-primary) 8%, transparent); }
.dark .hcc { box-shadow: 0 1px 3px rgb(0 0 0 / 0.3), 0 4px 12px rgb(0 0 0 / 0.2); }
.dark .hcc:hover { box-shadow: 0 8px 25px rgb(0 0 0 / 0.4), 0 2px 10px rgb(0 0 0 / 0.3), 0 0 0 1px color-mix(in srgb, var(--app-primary) 12%, transparent); }
.hcc-thumb { position: relative; aspect-ratio: 16 / 9; overflow: hidden; background: var(--app-muted); }
.hcc-img { width: 100%; height: 100%; transition: transform 320ms ease; }
.hcc-img svg { display: block; width: 100%; height: 100%; }
.hcc:hover .hcc-img { transform: scale(1.04); }
.hcc-stats { position: absolute; bottom: 0.5rem; left: 0.5rem; display: flex; gap: 0.375rem; }
.hcc-pill {
  display: inline-flex; align-items: center; gap: 0.25rem; padding: 0.1875rem 0.4375rem; font-size: 0.6875rem; line-height: 1.6;
  font-weight: 600; letter-spacing: 0.01em; color: #fff; border-radius: 0.375rem; background: color-mix(in srgb, var(--app-success) 80%, black);
}
.hcc-pill svg { width: 0.75rem; height: 0.75rem; }
.hcc-body { display: flex; flex-direction: column; flex: 1; padding: 0.875rem 1rem 1rem; }
.hcc-tags { display: flex; flex-wrap: nowrap; overflow: clip; gap: 0.375rem; margin-bottom: 0.5rem; }
.hcc-tag {
  display: inline-block; font-size: 0.625rem; line-height: 1.6; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em;
  color: var(--app-primary); background: color-mix(in srgb, var(--app-primary) 7%, transparent); padding: 0.125rem 0.375rem;
  border-radius: 0.25rem; white-space: nowrap; max-width: 10rem; overflow: hidden; text-overflow: ellipsis;
}
.hcc-tag--more { color: var(--app-muted-foreground); background: var(--app-muted); }
.hcc-title {
  margin: 0; font-size: 0.9375rem; font-weight: 700; letter-spacing: -0.01em; line-height: 1.35; color: var(--app-foreground);
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; min-height: 2.6em; transition: color 120ms;
}
.hcc:hover .hcc-title { color: var(--app-primary); }
.hcc-desc {
  margin: 0.25rem 0 0; font-size: 0.8125rem; line-height: 1.5; color: var(--app-muted-foreground);
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; min-height: 2.5em;
}
.hcc-spacer { flex: 1; }
.hcc-author { display: flex; align-items: center; gap: 0.5rem; margin-top: 0.75rem; padding-top: 0.625rem; border-top: 1px solid color-mix(in srgb, var(--app-border) 40%, transparent); }
.hcc-author-link { display: flex; align-items: center; gap: 0.5rem; min-width: 0; background: none; border: 0; padding: 0; margin: 0; cursor: pointer; text-align: start; font: inherit; }
.hcc-avatar { width: 1.375rem; height: 1.375rem; border-radius: 50%; background: linear-gradient(135deg, var(--app-primary), var(--app-accent)); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.hcc-avatar span { font-size: 0.5rem; line-height: 1.6; font-weight: 700; color: #fff; }
.hcc-author-name { font-size: 0.75rem; line-height: 1.6; color: var(--app-muted-foreground); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.hcc-author-link:hover .hcc-author-name { color: var(--app-primary); text-decoration: underline; }
.pw-window.is-inline .hcc, .pw-window.is-inline .hcc-thumb, .pw-window.is-inline .hcc-tag,
.pw-window.is-inline .hcc-title, .pw-window.is-inline .hcc-desc, .pw-window.is-inline .hcc-author-name { overflow: clip; }
</style>
