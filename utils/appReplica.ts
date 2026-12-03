import type { InjectionKey, Ref } from 'vue'

/** Every screen the home page's app replica can show, one per app destination it covers. */
export type AppReplicaScreen = 'home' | 'goals' | 'discussions' | 'community' | 'skills' | 'tutoring' | 'classroom'

/** What the replica's shell gives its screens. */
export interface AppReplicaContext {
  /** Open a screen, as the app's router would. `detail` picks an item on it, such as a classroom's id. */
  go: (screen: AppReplicaScreen, detail?: string) => void
  /** The item `go` was asked for, if any. */
  detail: Readonly<Ref<string | undefined>>
  /** Show a short notice, for actions the replica does not carry out (a download, a network call). */
  say: (message: string) => void
  /** The name of the person signed in, which rotates (see AppReplica.vue). */
  learner: Readonly<Ref<string>>
  /** True in the full view, where the replica scrolls; false inline, where it never does. */
  full: Readonly<Ref<boolean>>
}

export const APP_REPLICA: InjectionKey<AppReplicaContext> = Symbol('app-replica')

/** The shell's context, or an inert one when a screen renders on its own. */
export function useAppReplica(): AppReplicaContext {
  return inject(APP_REPLICA, () => ({
    go: () => {},
    detail: ref<string | undefined>(undefined),
    say: () => {},
    learner: ref('Priya'),
    full: ref(true),
  }), true)
}
