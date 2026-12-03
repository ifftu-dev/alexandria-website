<script setup lang="ts">
/**
 * Interactive replica of the Alexandria app's shell, around the replica screens
 * in components/app-replica/.
 *
 * Replicates, from the app's src/: App.vue and layouts/AppLayout.vue (topbar,
 * sidebar beside the content, bottom bar, mobile tab bar, the chat button on
 * narrow windows); components/layout/AppTopBar.vue, AppSidebar.vue,
 * SidebarSkillGraph.vue (as SkillGraph.vue), AppBottomBar.vue,
 * MobileTabBar.vue; components/omni/OmniSearch.vue with
 * composables/useOmniSearch.ts. Breakpoints are container queries on `ar`, the
 * replica's window, rather than media queries.
 *
 * Deliberate differences:
 * - It sits in PreviewWindow: inline it never scrolls (every scroller is
 *   clipped), and "Open full view" is where the content scrolls.
 * - Below the md breakpoint it shows the phone app, so the sidebar toggle
 *   (desktop only in the app) is hidden there; the tab bar sits in the flow
 *   rather than fixed, which looks the same.
 * - The signed-in name rotates (see NAMES), so the avatar shows its initial on
 *   the profile color rather than an emoji avatar.
 * - Pages the replica does not have (notifications, chat, profile, settings…)
 *   answer with a short notice (`say`), styled like the app's own floating
 *   tooltip, since the app has no toast.
 * - The sync message in the bottom bar stays rather than fading after a check.
 * - ⌘F/Ctrl+F and "/" open search only while the pointer or focus is inside the
 *   window (or the full view is open), so the page keeps its own shortcuts.
 */
import {
  AppReplicaHome, LazyAppReplicaClassroom, LazyAppReplicaCommunity, LazyAppReplicaDiscussions,
  LazyAppReplicaGoals, LazyAppReplicaSkills, LazyAppReplicaTutoring,
} from '#components'

/**
 * Home is the only screen the page prerenders, so the rest load as their own
 * chunks: imported directly, every screen's styles would be inlined into the
 * home page's HTML (some 240 KB of CSS nobody sees until they click). They are
 * fetched once the browser is idle, so switching screens does not wait.
 */
const SCREENS = {
  home: AppReplicaHome,
  goals: LazyAppReplicaGoals,
  discussions: LazyAppReplicaDiscussions,
  community: LazyAppReplicaCommunity,
  skills: LazyAppReplicaSkills,
  tutoring: LazyAppReplicaTutoring,
  classroom: LazyAppReplicaClassroom,
} satisfies Record<AppReplicaScreen, unknown>

interface Place { screen: AppReplicaScreen, detail?: string }

const pw = ref<{ full: boolean } | null>(null)
const full = computed(() => pw.value?.full ?? false)
const shell = ref<HTMLElement | null>(null)
const main = ref<HTMLElement | null>(null)
const searchButton = ref<HTMLButtonElement | null>(null)

// ─── Navigation, with the history the back and forward buttons walk ───

const places = ref<Place[]>([{ screen: 'home' }])
const cursor = ref(0)
const place = computed(() => places.value[cursor.value]!)
const screen = computed(() => place.value.screen)
const detail = computed(() => place.value.detail)
const canGoBack = computed(() => cursor.value > 0)
const canGoForward = computed(() => cursor.value < places.value.length - 1)

function toTop() {
  if (main.value) main.value.scrollTop = 0
}

function go(next: AppReplicaScreen, nextDetail?: string) {
  themeMenuOpen.value = false
  userMenuOpen.value = false
  const current = place.value
  if (current.screen !== next || current.detail !== nextDetail) {
    places.value = [...places.value.slice(0, cursor.value + 1), { screen: next, detail: nextDetail }]
    cursor.value = places.value.length - 1
  }
  nextTick(toTop)
}

function back() {
  if (!canGoBack.value) return
  cursor.value -= 1
  nextTick(toTop)
}

function forward() {
  if (!canGoForward.value) return
  cursor.value += 1
  nextTick(toTop)
}

// ─── The signed-in name ───

/**
 * The person the replica is signed in as. It cycles so no single region reads as
 * the default learner — the app is meant for anyone, and one hard-coded name says
 * otherwise. Priya is first because the prerendered HTML ships that frame, and the
 * cycling only starts once the client has hydrated.
 *
 * Ramlal, Lakshmi, Muthu, Sunita, Gopal and Kamla are here deliberately: village
 * names, not the metropolitan Indian names a marketing site defaults to. The
 * learner this app is built for is likelier to be in a district town than a
 * tier-one city, and the shell should say so. Haripada and Anima are Bengali,
 * Jagabandhu and Basanti Odia — two states whose names a pan-Indian list of the
 * usual sort leaves out entirely.
 *
 * The order alternates Indian and non-Indian throughout, so a rotation that is
 * half one country still reads as the world.
 */
const NAMES = [
  'Priya', 'Wei', 'Haripada', 'María', 'Ramlal', 'Mohammed',
  'Lakshmi', 'Yuki', 'Basanti', 'Amara', 'Muthu', 'Sofia',
  'Anima', 'Ivan', 'Sunita', 'Linh', 'Jagabandhu', 'Fatima',
  'Gopal', 'Thabo', 'Kamla', 'Lucas',
] as const

const nameIndex = ref(0)
const learner = computed(() => NAMES[nameIndex.value]!)
const initial = computed(() => learner.value.slice(0, 1).toUpperCase())

/**
 * Advance the name roughly once a second. The hero is often on screen for only a
 * few seconds, and a name that turns over slowly reads as a hard-coded one to
 * anybody who does not stay — the whole point is that it visibly is not.
 *
 * Reduced motion keeps the rotation and drops the animation: the name still
 * turns over, it just cuts rather than slides. It pauses in a background tab,
 * where the repaint buys nothing anyone can see.
 */
let nameTimer: ReturnType<typeof setInterval> | null = null

function stopNames() {
  if (nameTimer) { clearInterval(nameTimer); nameTimer = null }
}

function startNames() {
  if (nameTimer || document.hidden) return
  nameTimer = setInterval(() => {
    nameIndex.value = (nameIndex.value + 1) % NAMES.length
  }, 1100)
}

function onVisibility() {
  if (document.hidden) stopNames()
  else startNames()
}

// ─── Notices for what the replica does not carry out ───

const toast = ref('')
let toastTimer: ReturnType<typeof setTimeout> | null = null
function say(message: string) {
  toast.value = message
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { toast.value = '' }, 2600)
}

provide(APP_REPLICA, { go, detail, say, learner, full })

// ─── Platform words for the shortcuts ───

const apple = ref(true)
const combo = (key: string, shift = false) => apple.value ? `⌘${shift ? '⇧' : ''}${key}` : `Ctrl+${shift ? 'Shift+' : ''}${key}`

// ─── Topbar ───

const collapsed = ref(false)
const { theme: siteTheme, setTheme } = useTheme()
/** The site's choice once hydrated; "system" before, as the prerendered page has it. */
const mounted = ref(false)
const theme = computed(() => mounted.value ? siteTheme.value : 'system')
const themeMenuOpen = ref(false)
const userMenuOpen = ref(false)
const themeMenu = ref<HTMLElement | null>(null)
const userMenu = ref<HTMLElement | null>(null)
const unread = 2

const THEME_ICONS = {
  light: 'M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z',
  dark: 'M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z',
  system: 'M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z',
} as const
const THEMES = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
] as const

function selectTheme(value: 'light' | 'dark' | 'system') {
  setTheme(value)
  themeMenuOpen.value = false
}

const USER_MENU = [
  { label: 'My Profile', notice: 'Your profile opens here in the app.', d: 'M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z' },
  { label: 'Sponsor', notice: 'Sponsoring opens here in the app.', d: 'M3 21v-2a4 4 0 014-4h10a4 4 0 014 4v2M7 7a4 4 0 108 0 4 4 0 00-8 0z' },
  { label: 'My Reputation', notice: 'Your reputation opens here in the app.', d: 'M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z' },
  { label: 'Sentinel', notice: 'Sentinel, the assessment integrity view, opens here in the app.', d: 'M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z' },
  { label: 'Activity log', notice: 'Your activity log opens here in the app.', d: 'M9 12h6m-6 4h6M9 8h6M5.25 3.75h13.5v16.5H5.25z' },
  { label: 'Settings', notice: 'Settings open here in the app.', d: 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z M15 12a3 3 0 11-6 0 3 3 0 016 0z' },
  { label: 'Enter diagnostics', notice: 'Diagnostics shows technical tools in the app.', d: 'M9.75 3.75h4.5m-6 0h7.5l-.75 4.5 3.75 7.5A3 3 0 0116.07 20.25H7.93a3 3 0 01-2.68-4.5L9 8.25l-.75-4.5z' },
] as const

function fromUserMenu(notice: string) {
  userMenuOpen.value = false
  say(notice)
}

function onDocumentClick(event: MouseEvent) {
  const target = event.target as Node
  if (themeMenu.value && !themeMenu.value.contains(target)) themeMenuOpen.value = false
  if (userMenu.value && !userMenu.value.contains(target)) userMenuOpen.value = false
}

// ─── Sidebar ───

const NAV = [
  { screen: 'home', label: 'Home', d: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
  { screen: 'discussions', label: 'Discussions', d: 'M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z' },
  { screen: 'community', label: 'Community', d: 'M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3' },
  { screen: 'skills', label: 'Skills & Credentials', d: 'M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z' },
  { screen: 'goals', label: 'Goals', d: '' },
] as const
const SKILLS_ICON = NAV[3].d
const TUTORING_ICON = 'M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z'
const CLASSROOMS_ICON = 'M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m.94 3.198l.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0112 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 016 18.719m12 0a5.971 5.971 0 00-.941-3.197m0 0A5.995 5.995 0 0012 12.75a5.995 5.995 0 00-5.058 2.772m0 0a3 3 0 00-4.681 2.72 8.986 8.986 0 003.74.477m.94-3.197a5.971 5.971 0 00-.94 3.197M15 6.75a3 3 0 11-6 0 3 3 0 016 0zm6 3a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0zm-13.5 0a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z'

const SESSIONS = [
  { id: 's-root-pass', title: '6G root pass review', status: 'active' },
  { id: 's-isometric', title: 'Reading isometric drawings', status: 'ended' },
  { id: 's-solar-load', title: 'Solar load calculation', status: 'cancelled' },
].map(s => ({ ...s, initials: s.title.split(' ').slice(0, 2).map(w => w[0] ?? '').join('').toUpperCase() }))

const CLASSROOMS = [
  { id: 'c-welding', name: 'Welding · Batch 12', members: 24, icon: '🔥' },
  { id: 'c-solar', name: 'Solar installers circle', members: 41, icon: '☀️' },
]

const sections = reactive({ tutoring: true, classrooms: true })

// ─── Mobile tab bar ───

const TABS = [
  { screen: 'home', label: 'Home', d: NAV[0].d },
  { screen: 'tutoring', label: 'Live Tutoring', d: TUTORING_ICON },
  { screen: 'classroom', label: 'Classrooms', d: 'M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253' },
  { screen: 'skills', label: 'Skill Graph', d: 'M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 0 0 1.946-.806 3.42 3.42 0 0 1 4.438 0 3.42 3.42 0 0 0 1.946.806 3.42 3.42 0 0 1 3.138 3.138 3.42 3.42 0 0 0 .806 1.946 3.42 3.42 0 0 1 0 4.438 3.42 3.42 0 0 0-.806 1.946 3.42 3.42 0 0 1-3.138 3.138 3.42 3.42 0 0 0-1.946.806 3.42 3.42 0 0 1-4.438 0 3.42 3.42 0 0 0-1.946-.806 3.42 3.42 0 0 1-3.138-3.138 3.42 3.42 0 0 0-.806-1.946 3.42 3.42 0 0 1 0-4.438 3.42 3.42 0 0 0 .806-1.946 3.42 3.42 0 0 1 3.138-3.138z' },
] as const

// ─── Omni search ───

type OmniType = 'skill' | 'course' | 'catalog' | 'classroom'
interface OmniItem { id: string, type: OmniType, title: string, subtitle?: string, to?: Place, notice?: string }

const GROUPS: { type: OmniType, label: string }[] = [
  { type: 'skill', label: 'Skills' },
  { type: 'course', label: 'Courses' },
  { type: 'catalog', label: 'Public catalog' },
  { type: 'classroom', label: 'Classrooms' },
]
const COURSE_NOTICE = 'The course player opens here in the app.'
const skill = (title: string, subtitle: string, credential?: string): OmniItem => ({
  id: `skill:${title}`, type: 'skill', title, subtitle, to: { screen: 'skills', detail: credential ?? 'browse' },
})
const OMNI: OmniItem[] = [
  skill('Welding safety', 'Apply · Health & safety', 'cred-welding-safety'),
  skill('Workshop first aid', 'Apply · Health & safety'),
  skill('Metallurgy basics', 'Understand · Welding & fabrication', 'cred-metallurgy'),
  skill('Weld symbol reading', 'Understand · Welding & fabrication', 'cred-weld-symbols'),
  skill('Pipe welding 6G position', 'Apply · Welding & fabrication'),
  skill('TIG welding', 'Apply · Welding & fabrication'),
  skill('Non-destructive testing', 'Analyze · Welding & fabrication'),
  skill('Pressure vessel welding', 'Evaluate · Welding & fabrication'),
  skill('Solar site survey', 'Apply · Renewable energy'),
  skill('Solar inverter sizing', 'Analyze · Renewable energy'),
  skill('Bookkeeping basics', 'Apply · Business', 'cred-bookkeeping'),
  skill('Spoken English B1', 'Apply · Languages', 'cred-english'),
  ...[
    ['Pipe welding fundamentals', 'Kalinga Technical Institute'],
    ['Reading weld symbols', 'Ravi Kumar'],
    ['Solar panel installation basics', 'Wei Chen'],
    ['Bookkeeping for small workshops', 'Amara Okafor'],
    ['Spoken English for the workplace', 'Sofia Reyes'],
    ['Guitar: fretboard theory', 'Lucas Moreau'],
  ].map(([title, subtitle]): OmniItem => ({ id: `course:${title}`, type: 'course', title: title!, subtitle, notice: COURSE_NOTICE })),
  ...[
    ['Arc welding safety', 'Safe setup, fumes and eye protection for arc welding'],
    ['Electrical wiring basics', 'Circuits, cable sizing and safe connections'],
    ['Customer service essentials', 'Quoting, follow-up and handling complaints'],
  ].map(([title, subtitle]): OmniItem => ({ id: `catalog:${title}`, type: 'catalog', title: title!, subtitle, notice: COURSE_NOTICE })),
  { id: 'classroom:c-welding', type: 'classroom', title: 'Welding · Batch 12', subtitle: 'Pipe welding practice group: 6G positions, root passes and bend-test prep.', to: { screen: 'classroom', detail: 'c-welding' } },
  { id: 'classroom:c-solar', type: 'classroom', title: 'Solar installers circle', subtitle: 'Site surveys, panel mounting and small-business tips for rooftop solar installers.', to: { screen: 'classroom', detail: 'c-solar' } },
]

const omniOpen = ref(false)
const omniQuery = ref('')
const omniIndex = ref(0)
const omniInput = ref<HTMLInputElement | null>(null)
const omniList = ref<HTMLElement | null>(null)
const recents = ref<OmniItem[]>([])

const omniResults = computed<OmniItem[]>(() => {
  const q = omniQuery.value.trim().toLowerCase()
  if (!q) return recents.value
  const hits = OMNI.filter(item => item.title.toLowerCase().includes(q) || item.subtitle?.toLowerCase().includes(q))
  return GROUPS.flatMap(group => hits.filter(item => item.type === group.type).slice(0, 5))
})
const omniSections = computed(() => omniQuery.value.trim()
  ? GROUPS.map(group => ({
      key: group.type,
      label: group.label,
      rows: omniResults.value.map((item, index) => ({ item, index })).filter(row => row.item.type === group.type),
    })).filter(section => section.rows.length > 0)
  : [{ key: 'recent', label: '', rows: omniResults.value.map((item, index) => ({ item, index })) }])

async function openOmni() {
  themeMenuOpen.value = false
  userMenuOpen.value = false
  omniOpen.value = true
  omniQuery.value = ''
  omniIndex.value = 0
  await nextTick()
  omniInput.value?.focus({ preventScroll: true })
}

function closeOmni() {
  omniOpen.value = false
  omniQuery.value = ''
  searchButton.value?.focus({ preventScroll: true })
}

function pickOmni(index: number) {
  const item = omniResults.value[index]
  if (!item) return
  recents.value = [item, ...recents.value.filter(r => r.id !== item.id)].slice(0, 8)
  closeOmni()
  if (item.to) go(item.to.screen, item.to.detail)
  else if (item.notice) say(item.notice)
}

function onOmniInput(event: Event) {
  omniQuery.value = (event.target as HTMLInputElement).value
  omniIndex.value = 0
}

async function onOmniKeydown(event: KeyboardEvent) {
  const total = omniResults.value.length
  if (event.key === 'Escape') {
    event.preventDefault()
    closeOmni()
  }
  else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'f') {
    event.preventDefault()
    closeOmni()
  }
  else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    if (!total) return
    omniIndex.value = (omniIndex.value + (event.key === 'ArrowDown' ? 1 : -1) + total) % total
    await nextTick()
    omniList.value?.querySelector('[data-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }
  else if (event.key === 'Enter') {
    event.preventDefault()
    pickOmni(omniIndex.value)
  }
}

// ─── Keys ───

/** Shortcuts belong to the replica only while somebody is using it. */
function engaged(): boolean {
  if (full.value) return true
  const win = shell.value?.closest('.pw-window')
  return !!win && (win.matches(':hover') || win.contains(document.activeElement))
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    if (themeMenuOpen.value || userMenuOpen.value) {
      themeMenuOpen.value = false
      userMenuOpen.value = false
      event.preventDefault()
    }
    return
  }
  if (omniOpen.value) return
  const el = document.activeElement
  const typing = el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || (el instanceof HTMLElement && el.isContentEditable)
  const search = (event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'f'
  const slash = event.key === '/' && !typing && !event.metaKey && !event.ctrlKey && !event.altKey
  if ((!search && !slash) || !engaged()) return
  event.preventDefault()
  // The site's own "/" palette listens on window too; this one wins inside the replica.
  event.stopImmediatePropagation()
  openOmni()
}

onMounted(() => {
  const platform = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ?? navigator.platform
  apple.value = /mac|iphone|ipad/i.test(platform)
  mounted.value = true
  window.addEventListener('keydown', onKeydown, true)
  document.addEventListener('click', onDocumentClick)
  document.addEventListener('visibilitychange', onVisibility)
  startNames()
  // Fetch the other screens' chunks while nothing else is happening.
  const prefetch = () => Object.values(SCREENS).forEach(c => (c as { __asyncLoader?: () => Promise<unknown> }).__asyncLoader?.())
  if ('requestIdleCallback' in window) requestIdleCallback(prefetch, { timeout: 4000 })
  else setTimeout(prefetch, 2000)
})
onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown, true)
  document.removeEventListener('click', onDocumentClick)
  document.removeEventListener('visibilitychange', onVisibility)
  stopNames()
  if (toastTimer) clearTimeout(toastTimer)
})
</script>

<template>
  <PreviewWindow
    ref="pw"
    label="Alexandria app preview"
    title="App preview · demo data"
    window-class="app-replica"
    frame-class="ar-frame"
  >
    <div ref="shell" class="ar-app" :class="{ 'is-collapsed': collapsed }">
      <!-- ═══ Topbar (AppTopBar.vue) ═══ -->
      <header class="ar-topbar">
        <div class="ar-topbar-left">
          <button
            class="ar-icon-btn ar-sidebar-toggle"
            type="button"
            :aria-label="collapsed ? 'Expand sidebar' : 'Collapse sidebar'"
            :title="collapsed ? 'Expand sidebar' : 'Collapse sidebar'"
            @click="collapsed = !collapsed"
          >
            <svg class="ar-i18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
              <rect x="3" y="3" width="18" height="18" rx="3" stroke-linecap="round" stroke-linejoin="round" />
              <path d="M9 3v18" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>
          <button class="ar-icon-btn" type="button" :disabled="!canGoBack" :aria-disabled="!canGoBack" aria-label="Go back" title="Back" @click="back">
            <svg class="ar-i17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" /></svg>
          </button>
          <button class="ar-icon-btn" type="button" :disabled="!canGoForward" :aria-disabled="!canGoForward" aria-label="Go forward" title="Forward" @click="forward">
            <svg class="ar-i17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" /></svg>
          </button>
          <span class="ar-alpha" title="Pre-release v0.11.2-alpha — not for production use">Alpha</span>
        </div>

        <div class="ar-search-wrap">
          <button ref="searchButton" type="button" class="ar-search" aria-label="Open search" @click="openOmni">
            <svg class="ar-search-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
            <span class="ar-search-placeholder ar-search-long">Search skills, courses, community groups…</span>
            <span class="ar-search-placeholder ar-search-short">Search</span>
            <kbd class="ar-search-kbd">{{ combo('F') }}</kbd>
          </button>
        </div>

        <div class="ar-topbar-right">
          <div class="ar-status"><span class="ar-status-dot" />Connected</div>

          <button class="ar-icon-btn ar-bell" type="button" :aria-label="`Notifications, ${unread} unread`" :title="`Notifications, ${unread} unread`" @click="say('Your notifications open here in the app.')">
            <svg class="ar-i18" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>
            <span class="ar-bell-count" aria-hidden="true">{{ unread }}</span>
          </button>

          <div class="ar-chat">
            <button class="ar-icon-btn" type="button" aria-label="Chat" :title="`Chat ${combo('J')}`" @click="say('Chat opens beside the page in the app.')">
              <svg class="ar-i18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 5h16v11H8l-4 4z" /><path stroke-linecap="round" d="M8 10h8M8 13h5" /></svg>
            </button>
          </div>

          <div ref="themeMenu" class="ar-menu-anchor">
            <button
              class="ar-icon-btn"
              type="button"
              aria-haspopup="listbox"
              :aria-expanded="themeMenuOpen"
              :aria-label="`Current theme: ${theme}. Tap to change.`"
              @click.stop="themeMenuOpen = !themeMenuOpen; userMenuOpen = false"
            >
              <svg class="ar-i18" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" :d="THEME_ICONS[theme]" /></svg>
            </button>
            <Transition name="ar-menu">
              <div v-if="themeMenuOpen" class="ar-theme-menu" role="listbox" aria-label="Theme">
                <div class="ar-theme-menu-inner">
                  <button
                    v-for="opt in THEMES"
                    :key="opt.value"
                    type="button"
                    class="ar-theme-option"
                    :class="{ 'is-on': theme === opt.value }"
                    role="option"
                    :aria-selected="theme === opt.value"
                    @click="selectTheme(opt.value)"
                  >
                    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" :d="THEME_ICONS[opt.value]" /></svg>
                    {{ opt.label }}
                  </button>
                </div>
              </div>
            </Transition>
          </div>

          <div ref="userMenu" class="ar-menu-anchor">
            <button
              class="ar-avatar"
              type="button"
              :aria-label="`Account menu for ${learner}`"
              aria-haspopup="true"
              :aria-expanded="userMenuOpen"
              @click.stop="userMenuOpen = !userMenuOpen; themeMenuOpen = false"
            >
              <Transition name="ar-nm" mode="out-in"><span :key="initial">{{ initial }}</span></Transition>
            </button>
            <Transition name="ar-menu">
              <div v-if="userMenuOpen" class="ar-user-menu">
                <div class="ar-user-head">
                  <div class="ar-user-name-row">
                    <p class="ar-user-name">{{ learner }}</p>
                    <span class="ar-user-role">Learner</span>
                  </div>
                  <p class="ar-user-sub">On this device</p>
                </div>
                <div class="ar-user-items">
                  <button v-for="item in USER_MENU" :key="item.label" type="button" class="ar-user-item" @click="fromUserMenu(item.notice)">
                    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" :d="item.d" /></svg>
                    {{ item.label }}
                  </button>
                </div>
                <div class="ar-user-items ar-user-foot">
                  <button type="button" class="ar-user-item" @click="fromUserMenu('Switching user locks this profile and opens the profile picker in the app.')">
                    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m6-5a4 4 0 11-8 0 4 4 0 018 0zm6 0a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
                    Switch user
                    <span class="ar-user-kbd">{{ combo('U', true) }}</span>
                  </button>
                  <button type="button" class="ar-user-item is-danger" @click="fromUserMenu('Locking your account closes this profile on this device in the app.')">
                    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
                    Lock account
                  </button>
                </div>
              </div>
            </Transition>
          </div>
        </div>
      </header>

      <div class="ar-body">
        <!-- ═══ Sidebar (AppSidebar.vue) ═══ -->
        <aside class="ar-sb">
          <nav class="ar-sb-nav" aria-label="Main">
            <div class="ar-sb-group">
              <button
                v-for="item in NAV"
                :key="item.screen"
                type="button"
                class="ar-sb-item"
                :aria-current="screen === item.screen ? 'page' : undefined"
                :title="collapsed ? item.label : undefined"
                @click="go(item.screen)"
              >
                <svg v-if="item.d" class="ar-sb-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75"><path stroke-linecap="round" stroke-linejoin="round" :d="item.d" /></svg>
                <svg v-else class="ar-sb-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75">
                  <circle cx="12" cy="12" r="8.25" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="0.75" fill="currentColor" />
                </svg>
                <span class="ar-sb-label">{{ item.label }}</span>
              </button>
            </div>

            <div class="ar-sb-separator" />

            <div class="ar-sb-group">
              <button
                v-if="collapsed"
                type="button"
                class="ar-sb-item"
                :aria-current="screen === 'tutoring' ? 'page' : undefined"
                title="Live Tutoring"
                @click="go('tutoring')"
              >
                <svg class="ar-sb-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75"><path stroke-linecap="round" stroke-linejoin="round" :d="TUTORING_ICON" /></svg>
              </button>
              <template v-else>
                <div class="ar-sb-section-header">
                  <button type="button" class="ar-sb-section-title" @click="go('tutoring')">Live Tutoring</button>
                  <button type="button" class="ar-sb-section-chevron" aria-label="Live Tutoring" :aria-expanded="sections.tutoring" @click="sections.tutoring = !sections.tutoring">
                    <svg :class="{ 'is-closed': !sections.tutoring }" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" /></svg>
                  </button>
                </div>
                <Transition name="ar-sec">
                  <div v-if="sections.tutoring" class="ar-sb-preview-list">
                    <button v-for="session in SESSIONS" :key="session.id" type="button" class="ar-sb-preview-card" :title="session.title" @click="go('tutoring', session.id)">
                      <span class="ar-sb-avatar">{{ session.initials }}</span>
                      <span class="ar-sb-preview-text"><span class="ar-sb-preview-title">{{ session.title }}</span></span>
                      <span v-if="session.status === 'active'" class="ar-sb-status" title="Active"><span class="ar-sb-live-dot" /></span>
                      <span v-else-if="session.status === 'ended'" class="ar-sb-status is-ended" title="Ended">
                        <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" /></svg>
                      </span>
                      <span v-else class="ar-sb-status is-ended" title="Cancelled">
                        <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                      </span>
                    </button>
                    <button type="button" class="ar-sb-view-all" @click="go('tutoring')">
                      View all sessions
                      <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" /></svg>
                    </button>
                  </div>
                </Transition>
              </template>
            </div>

            <div class="ar-sb-separator" />

            <div class="ar-sb-group">
              <button
                v-if="collapsed"
                type="button"
                class="ar-sb-item"
                :aria-current="screen === 'classroom' ? 'page' : undefined"
                title="Classrooms"
                @click="go('classroom')"
              >
                <svg class="ar-sb-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75"><path stroke-linecap="round" stroke-linejoin="round" :d="CLASSROOMS_ICON" /></svg>
              </button>
              <template v-else>
                <div class="ar-sb-section-header">
                  <button type="button" class="ar-sb-section-title" @click="go('classroom')">Classrooms</button>
                  <button type="button" class="ar-sb-section-chevron" aria-label="Classrooms" :aria-expanded="sections.classrooms" @click="sections.classrooms = !sections.classrooms">
                    <svg :class="{ 'is-closed': !sections.classrooms }" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" /></svg>
                  </button>
                </div>
                <Transition name="ar-sec">
                  <div v-if="sections.classrooms" class="ar-sb-preview-list">
                    <button v-for="room in CLASSROOMS" :key="room.id" type="button" class="ar-sb-preview-card" :title="room.name" @click="go('classroom', room.id)">
                      <span class="ar-sb-avatar is-classroom">{{ room.icon }}</span>
                      <span class="ar-sb-preview-text">
                        <span class="ar-sb-preview-title">{{ room.name }}</span>
                        <span class="ar-sb-preview-meta">{{ room.members }} members</span>
                      </span>
                    </button>
                    <button type="button" class="ar-sb-view-all" @click="go('classroom')">
                      View all classrooms
                      <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" /></svg>
                    </button>
                  </div>
                </Transition>
              </template>
            </div>
          </nav>

          <div v-if="collapsed" class="ar-sb-graph-collapsed">
            <button type="button" class="ar-sb-item" title="Skill Graph" @click="go('skills', 'graph')">
              <svg class="ar-sb-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.75"><path stroke-linecap="round" stroke-linejoin="round" :d="SKILLS_ICON" /></svg>
            </button>
          </div>
          <div v-else class="ar-sb-graph">
            <SkillGraph />
          </div>
        </aside>

        <!-- ═══ Content (AppLayout.vue <main>); the screens bring their own padding ═══ -->
        <main ref="main" class="ar-main">
          <component :is="SCREENS[screen]" :key="`${screen}:${detail ?? ''}`" />
        </main>
      </div>

      <!-- ═══ Bottom bar (AppBottomBar.vue) ═══ -->
      <footer class="ar-bottom-bar">
        <div class="ar-bottom-left">
          <svg class="ar-bottom-globe" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" /></svg>
          <span class="ar-medium">Connected · 8 connections</span>
        </div>
        <div class="ar-bottom-center">Courses are up to date</div>
        <div class="ar-bottom-right">
          Built with <span class="ar-heart">&#10084;</span> by
          <a href="https://www.ifftu.dev" target="_blank" rel="noopener noreferrer" class="ar-bottom-link">IFFTU</a>
        </div>
      </footer>

      <!-- ═══ Phone layout: chat button and tab bar (GlobalChatHost.vue, MobileTabBar.vue) ═══ -->
      <button type="button" class="ar-chat-fab" aria-label="Open chat" @click="say('Chat opens as a sheet over the page in the app.')">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 5h16v11H8l-4 4z" /></svg>
      </button>
      <nav class="ar-tabs" aria-label="Tabs">
        <button
          v-for="tab in TABS"
          :key="tab.screen"
          type="button"
          class="ar-tab"
          :class="{ 'is-on': screen === tab.screen }"
          :aria-current="screen === tab.screen ? 'page' : undefined"
          @click="go(tab.screen)"
        >
          <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" :stroke-width="screen === tab.screen ? 2.25 : 1.75"><path stroke-linecap="round" stroke-linejoin="round" :d="tab.d" /></svg>
          <span>{{ tab.label }}</span>
        </button>
      </nav>

      <!-- ═══ Omni search (OmniSearch.vue), over the whole window ═══ -->
      <Transition name="ar-fade">
        <div v-if="omniOpen" class="ar-omni" @click.self="closeOmni">
          <div class="ar-omni-card" role="dialog" aria-modal="true" aria-label="Search" @keydown="onOmniKeydown">
            <div class="ar-omni-input-row">
              <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
              <input
                ref="omniInput"
                :value="omniQuery"
                type="text"
                placeholder="Search skills, courses, communities, classrooms…"
                @input="onOmniInput"
              >
              <kbd>esc</kbd>
            </div>

            <div v-if="!omniQuery.trim() && !omniResults.length" class="ar-omni-empty">
              <p>Start typing to search across skills, courses, communities, and classrooms.</p>
              <p class="ar-omni-try">Try: <span>welding</span>, <span>solar</span>, <span>bookkeeping</span></p>
            </div>
            <div v-else-if="!omniResults.length" class="ar-omni-empty">
              <p>No results for “{{ omniQuery }}”</p>
            </div>
            <div v-else ref="omniList" class="ar-omni-list">
              <p v-if="!omniQuery.trim()" class="ar-omni-group">Recent</p>
              <div v-for="section in omniSections" :key="section.key" :class="{ 'ar-omni-section': section.label }">
                <p v-if="section.label" class="ar-omni-group is-labeled">{{ section.label }}</p>
                <button
                  v-for="{ item, index } in section.rows"
                  :key="item.id"
                  type="button"
                  class="ar-omni-row"
                  :class="{ 'is-on': index === omniIndex }"
                  :data-selected="index === omniIndex"
                  @click="pickOmni(index)"
                  @mousemove="omniIndex = index"
                >
                  <span class="ar-omni-icon">
                    <svg v-if="!section.label" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                    <svg v-else-if="item.type === 'skill'" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" /></svg>
                    <svg v-else-if="item.type === 'classroom'" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a3 3 0 015.356-1.857M17 10.5a4 4 0 10-8 0 4 4 0 008 0z" /></svg>
                    <svg v-else fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>
                  </span>
                  <span class="ar-omni-text">
                    <span class="ar-omni-title">{{ item.title }}</span>
                    <span v-if="item.subtitle" class="ar-omni-subtitle">{{ item.subtitle }}</span>
                  </span>
                </button>
              </div>
            </div>

            <div class="ar-omni-foot">
              <div class="ar-omni-hints">
                <span><kbd>↑</kbd><kbd>↓</kbd> navigate</span>
                <span><kbd>↵</kbd> select</span>
              </div>
              <span>{{ omniResults.length }} {{ omniResults.length === 1 ? 'result' : 'results' }}</span>
            </div>
          </div>
        </div>
      </Transition>

      <Transition name="ar-toast">
        <div v-if="toast" class="ar-toast" role="status">{{ toast }}</div>
      </Transition>
    </div>
  </PreviewWindow>
</template>

<style>
/* Unscoped: these name PreviewWindow's own boxes. The palette tokens are on
   `.app-replica` in assets/css/main.css. The base type is the app's body:
   Inter at 16px with a 1.6 line height. */
.app-replica .ar-frame { container-name: ar; }
.app-replica.pw-window { font-family: var(--font-app); font-size: 1rem; line-height: 1.6; color: var(--app-foreground); }
</style>

<style scoped>
/* Sizes are the app's own (Tailwind classes translated, scoped CSS copied). */
button { margin: 0; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: start; cursor: pointer; }
p { margin: 0; }
kbd { font-family: inherit; }

.ar-app {
  display: flex; flex-direction: column; height: 100%; overflow: clip;
  background: var(--app-background); color: var(--app-foreground);
  -webkit-user-select: none; user-select: none;
}
.ar-i18 { width: 1.125rem; height: 1.125rem; }
.ar-i17 { width: 1.05rem; height: 1.05rem; }
.ar-medium { font-weight: 500; }

/* ── Topbar ── */
.ar-topbar {
  display: flex; flex-shrink: 0; align-items: center; gap: 0.5rem; height: 3rem; padding: 0 0.75rem;
  border-bottom: 1px solid var(--app-border); background: var(--app-background);
}
.ar-topbar-left { display: flex; flex-shrink: 0; align-items: center; }
.ar-topbar-right { display: flex; flex-shrink: 0; align-items: center; gap: 0.5rem; }
.ar-icon-btn {
  display: flex; align-items: center; justify-content: center; width: 2.25rem; height: 2rem; border-radius: 0.5rem;
  color: var(--app-muted-foreground); transition: color 120ms, background 120ms;
}
.ar-icon-btn:hover { color: var(--app-foreground); background: color-mix(in srgb, var(--app-muted) 50%, transparent); }
.ar-icon-btn:disabled { opacity: 0.42; cursor: default; pointer-events: none; }
.ar-sidebar-toggle { display: none; }
@container ar (min-width: 768px) { .ar-sidebar-toggle { display: flex; } }
.ar-alpha {
  display: inline-flex; align-items: center; margin-inline-start: 0.5rem; padding: 0.0625rem 0.4375rem; border-radius: 9999px;
  background: color-mix(in srgb, var(--app-warning) 15%, transparent); color: rgb(234 179 8);
  font-size: 0.6875rem; font-weight: 500; line-height: 1.6; letter-spacing: 0.02em; text-transform: uppercase; cursor: default;
}
.dark .ar-alpha { color: rgb(253 224 71); }

.ar-search-wrap { display: flex; flex: 1 1 0%; justify-content: center; min-width: 0; padding: 0 0.25rem; }
.ar-search {
  position: relative; display: flex; align-items: center; width: 100%; max-width: 32rem;
  border: 1px solid transparent; border-radius: 0.5rem; background: color-mix(in srgb, var(--app-muted) 35%, transparent);
  transition: background 200ms, border-color 200ms;
}
.ar-search:hover { background: color-mix(in srgb, var(--app-muted) 55%, transparent); }
.dark .ar-search { background: color-mix(in srgb, white 5%, transparent); }
.dark .ar-search:hover { background: color-mix(in srgb, white 8%, transparent); }
.ar-search-icon {
  position: absolute; inset-inline-start: 0.625rem; width: 0.875rem; height: 0.875rem; flex-shrink: 0; pointer-events: none;
  color: color-mix(in srgb, var(--app-muted-foreground) 50%, transparent);
}
.ar-search-placeholder {
  display: block; flex: 1; overflow: hidden; padding: 0.375rem 0.75rem 0.375rem 2rem; pointer-events: none;
  color: color-mix(in srgb, var(--app-muted-foreground) 55%, transparent);
  font-size: 1rem; line-height: 1.5; white-space: nowrap; text-overflow: ellipsis;
}
.ar-search-long { display: none; }
.ar-search-kbd {
  position: absolute; inset-inline-end: 0.5rem; display: none; align-items: center; justify-content: center;
  min-width: 1.25rem; height: 1.25rem; padding: 0 0.375rem; border-radius: 0.25rem; pointer-events: none;
  border: 1px solid color-mix(in srgb, var(--app-border) 40%, transparent);
  background: color-mix(in srgb, var(--app-muted) 50%, transparent);
  color: color-mix(in srgb, var(--app-muted-foreground) 45%, transparent);
  font-size: 0.625rem; font-weight: 500;
}
@container ar (min-width: 640px) {
  .ar-search-placeholder { padding-inline-end: 3.5rem; font-size: 0.8125rem; }
  .ar-search-long { display: block; }
  .ar-search-short { display: none; }
  .ar-search-kbd { display: flex; }
}

.ar-status { display: none; align-items: center; gap: 0.375rem; color: var(--app-muted-foreground); font-size: 0.75rem; line-height: 1rem; }
.ar-status-dot { width: 0.5rem; height: 0.5rem; border-radius: 9999px; background: var(--app-success); }
.ar-chat { display: none; }
@container ar (min-width: 768px) { .ar-status, .ar-chat { display: flex; } }

.ar-bell { position: relative; }
.ar-bell-count {
  position: absolute; top: 0.1rem; inset-inline-end: 0.15rem; min-width: 1rem; height: 1rem; padding: 0 0.25rem;
  border-radius: 9999px; background: var(--app-error); color: var(--app-error-foreground);
  font-size: 0.6rem; font-weight: 700; line-height: 1rem; text-align: center; pointer-events: none;
}

.ar-menu-anchor { position: relative; }
.ar-avatar {
  display: flex; align-items: center; justify-content: center; width: 2rem; height: 2rem; overflow: hidden; border-radius: 9999px;
  background: #6366f1; color: #fff; font-size: 0.75rem; font-weight: 700; line-height: 1rem; transition: box-shadow 120ms;
}
.ar-avatar:hover { box-shadow: var(--shadow-md); }
.ar-nm-enter-active, .ar-nm-leave-active { transition: opacity 180ms ease, transform 180ms ease; }
.ar-nm-enter-from { opacity: 0; transform: translateY(0.3em); }
.ar-nm-leave-to { opacity: 0; transform: translateY(-0.3em); }

.ar-theme-menu, .ar-user-menu {
  position: absolute; z-index: 50; inset-inline-end: 0; margin-top: 0.5rem; transform-origin: top right;
  border: 1px solid var(--app-border); background: var(--app-card); box-shadow: var(--shadow-lg);
}
.ar-theme-menu { width: 9rem; border-radius: var(--radius-lg); }
.ar-theme-menu-inner { padding: 0.25rem; }
.ar-theme-option {
  display: flex; align-items: center; gap: 0.5rem; width: 100%; padding: 0.5rem 0.75rem; border-radius: 0.375rem;
  color: var(--app-foreground); font-size: 0.875rem; line-height: 1.25rem; transition: background-color 120ms, color 120ms;
}
.ar-theme-option:hover { background: var(--app-muted); }
.ar-theme-option.is-on { background: color-mix(in srgb, var(--app-primary) 10%, transparent); color: var(--app-primary); font-weight: 500; }
.ar-theme-option svg { width: 1rem; height: 1rem; flex-shrink: 0; }
.ar-user-menu { width: 14rem; border-radius: var(--radius-xl); }
.ar-user-head { padding: 0.75rem 1rem; border-bottom: 1px solid var(--app-border); }
.ar-user-name-row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 0.5rem; }
.ar-user-name { min-width: 0; max-width: 100%; overflow: hidden; color: var(--app-foreground); font-size: 0.875rem; font-weight: 500; line-height: 1.25rem; white-space: nowrap; text-overflow: ellipsis; }
.ar-user-role {
  display: inline-block; padding: 0.125rem 0.375rem; border-radius: 9999px; background: var(--app-muted);
  color: var(--app-muted-foreground); font-size: 10px; font-weight: 500; line-height: 1; white-space: nowrap;
}
.ar-user-sub { margin-top: 0.125rem; overflow: hidden; color: var(--app-muted-foreground); font-size: 0.75rem; line-height: 1rem; white-space: nowrap; text-overflow: ellipsis; }
.ar-user-items { padding: 0.25rem; }
.ar-user-foot { border-top: 1px solid var(--app-border); }
.ar-user-item {
  display: flex; align-items: center; gap: 0.5rem; width: 100%; padding: 0.5rem 0.75rem; border-radius: var(--radius-lg);
  color: var(--app-foreground); font-size: 0.875rem; line-height: 1.25rem; transition: background-color 120ms;
}
.ar-user-item:hover { background: var(--app-muted); }
.ar-user-item svg { width: 1rem; height: 1rem; color: var(--app-muted-foreground); }
.ar-user-item.is-danger { color: var(--app-error); }
.ar-user-item.is-danger svg { color: inherit; }
.ar-user-item.is-danger:hover { background: color-mix(in srgb, var(--app-error) 10%, transparent); }
.ar-user-kbd { margin-inline-start: auto; color: var(--app-muted-foreground); font-size: 0.75rem; line-height: 1rem; }
.ar-menu-enter-active { transition: opacity 120ms ease-out, transform 120ms ease-out; }
.ar-menu-leave-active { transition: opacity 120ms ease-in, transform 120ms ease-in; }
.ar-menu-enter-from, .ar-menu-leave-to { opacity: 0; transform: scale(0.95); }

/* ── Body: sidebar and content. Neither is positioned, so a screen's modal
   (position: absolute) covers the whole window, as the app's covers its own. ── */
.ar-body { display: flex; flex: 1; min-height: 0; overflow: clip; }
.ar-main { flex: 1; min-width: 0; min-height: 0; overflow-y: auto; padding-bottom: 5.5625rem; }
@container ar (min-width: 768px) { .ar-main { padding-bottom: 0; } }
.pw-window.is-inline .ar-main,
.pw-window.is-inline .ar-sb-nav,
.pw-window.is-inline .ar-sb-graph,
.pw-window.is-inline .ar-omni-list { overflow: clip; overscroll-behavior: auto; }

/* ── Sidebar ── */
.ar-sb {
  display: none; flex: none; flex-direction: column; width: 15rem; height: 100%; overflow: clip;
  border-right: 1px solid var(--app-border); background: var(--app-background);
  transition: width 320ms cubic-bezier(0.22, 1, 0.36, 1);
}
@container ar (min-width: 768px) { .ar-sb { display: flex; } }
.is-collapsed .ar-sb { width: 4rem; }
.ar-sb-nav { display: flex; flex: 1; flex-direction: column; gap: 0.125rem; padding: 0.75rem 0.5rem; overflow-x: hidden; overflow-y: auto; }
.ar-sb-group { display: flex; flex-direction: column; gap: 0.0625rem; }
.ar-sb-separator { height: 1px; margin: 0.5rem 0; background: var(--app-border); opacity: 0.5; }
.ar-sb-item {
  position: relative; isolation: isolate; display: flex; align-items: center; gap: 0.75rem; width: 100%; padding: 0.5rem 0.75rem;
  border-radius: 0.625rem; color: var(--app-muted-foreground); font-size: 0.875rem; font-weight: 500; line-height: 1;
  transition: scale 120ms cubic-bezier(0.22, 1, 0.36, 1), color 120ms, background-color 120ms;
}
.ar-sb-item > * { pointer-events: none; }
.ar-sb-item:hover { background: var(--app-muted); color: var(--app-foreground); }
.ar-sb-item:active { scale: 0.97; }
/* The app's shared selection indicator: a tint that settles in behind the current item. */
.ar-sb-item::before {
  content: ''; position: absolute; z-index: -1; inset: 0; border-radius: inherit; pointer-events: none;
  background: color-mix(in srgb, var(--app-muted) 80%, transparent); opacity: 0; scale: 0.92;
  transition: opacity 200ms cubic-bezier(0.22, 1, 0.36, 1), scale 200ms cubic-bezier(0.22, 1, 0.36, 1);
}
.ar-sb-item[aria-current='page'] { color: var(--app-foreground); font-weight: 600; }
.ar-sb-item[aria-current='page']::before { opacity: 1; scale: 1; }
.ar-sb-icon { width: 1.25rem; height: 1.25rem; flex-shrink: 0; }
.ar-sb-label { white-space: nowrap; transition: opacity 320ms cubic-bezier(0.22, 1, 0.36, 1), width 320ms cubic-bezier(0.22, 1, 0.36, 1); }
.is-collapsed .ar-sb-label { width: 0; overflow: hidden; opacity: 0; }

.ar-sb-section-header { display: flex; align-items: center; padding: 0.375rem 0.75rem 0.25rem; }
.ar-sb-section-title {
  flex: 1; color: var(--app-muted-foreground); opacity: 0.7;
  font-size: 0.6875rem; font-weight: 600; line-height: 1.6; letter-spacing: 0.04em; text-transform: uppercase;
}
.ar-sb-section-title:hover { opacity: 1; }
.ar-sb-section-chevron { display: flex; align-items: center; justify-content: center; padding: 0.125rem; border-radius: 0.25rem; color: var(--app-muted-foreground); opacity: 0.5; }
.ar-sb-section-chevron:hover { background: var(--app-muted); opacity: 0.8; }
.ar-sb-section-chevron svg { width: 0.875rem; height: 0.875rem; transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1); }
.ar-sb-section-chevron svg.is-closed { transform: rotate(-90deg); }
.ar-sb-preview-list { display: flex; flex-direction: column; gap: 0.125rem; padding: 0.125rem 0.375rem 0.375rem; overflow: clip; }
.ar-sec-enter-active { transition: max-height 200ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms cubic-bezier(0.22, 1, 0.36, 1); }
.ar-sec-leave-active { transition: max-height 120ms ease-in, opacity 120ms ease-in; }
.ar-sec-enter-from, .ar-sec-leave-to { max-height: 0; opacity: 0; }
.ar-sec-enter-to, .ar-sec-leave-from { max-height: 24rem; opacity: 1; }
.ar-sb-preview-card {
  display: flex; align-items: center; gap: 0.5rem; width: 100%; padding: 0.375rem 0.5rem; border-radius: 0.5rem;
  transition: scale 120ms cubic-bezier(0.22, 1, 0.36, 1), background-color 120ms;
}
.ar-sb-preview-card:hover { background: color-mix(in srgb, var(--app-muted) 50%, transparent); }
.ar-sb-preview-card:active { scale: 0.97; }
.ar-sb-avatar {
  display: flex; flex-shrink: 0; align-items: center; justify-content: center; width: 1.5rem; height: 1.5rem; border-radius: 50%;
  background: linear-gradient(135deg, var(--app-primary), var(--app-accent)); color: #fff; font-size: 0.5rem; font-weight: 700;
}
.ar-sb-avatar.is-classroom { border-radius: 0.375rem; background: linear-gradient(135deg, var(--app-accent), var(--app-primary)); }
.ar-sb-preview-text { display: flex; flex: 1; flex-direction: column; min-width: 0; overflow: hidden; }
.ar-sb-preview-title {
  display: block; overflow: hidden; color: var(--app-foreground); font-size: 0.875rem; font-weight: 500; line-height: 1.3;
  white-space: nowrap; text-overflow: ellipsis;
}
.ar-sb-preview-card:hover .ar-sb-preview-title { color: var(--app-primary); }
.ar-sb-preview-meta { color: var(--app-muted-foreground); font-size: 0.6875rem; line-height: 1.2; }
.ar-sb-status { display: flex; flex-shrink: 0; align-items: center; justify-content: center; width: 1rem; height: 1rem; }
.ar-sb-status svg { width: 0.75rem; height: 0.75rem; }
.ar-sb-status.is-ended { color: var(--app-muted-foreground); opacity: 0.4; }
.ar-sb-live-dot { position: relative; width: 0.375rem; height: 0.375rem; border-radius: 50%; background: #22c55e; }
.ar-sb-live-dot::before { content: ''; position: absolute; inset: 0; border-radius: 50%; background: inherit; animation: ar-ping 650ms cubic-bezier(0, 0, 0.2, 1) both; }
@keyframes ar-ping { 75%, 100% { transform: scale(2.5); opacity: 0; } }
.ar-sb-view-all {
  display: flex; align-items: center; gap: 0.25rem; margin-top: 0.125rem; padding: 0.25rem 0.5rem;
  color: var(--app-primary); opacity: 0.7; font-size: 0.75rem; font-weight: 500; line-height: 1rem;
  transition: gap 120ms, opacity 120ms;
}
.ar-sb-view-all:hover { gap: 0.4rem; opacity: 1; }
.ar-sb-view-all svg { width: 0.75rem; height: 0.75rem; }
.ar-sb-graph { flex: none; max-height: min(27rem, 60%); padding: 0.5rem; overflow-x: hidden; overflow-y: auto; border-top: 1px solid var(--app-border); }
.ar-sb-graph-collapsed { padding: 0.25rem 0.5rem; overflow: clip; border-top: 1px solid var(--app-border); }

/* ── Bottom bar ── */
.ar-bottom-bar {
  display: none; flex-shrink: 0; align-items: center; justify-content: flex-start; gap: 1rem; height: 1.75rem; padding: 0 0.5rem;
  border-top: 1px solid var(--app-border); background: color-mix(in srgb, var(--app-muted) 78%, var(--app-background));
  color: var(--app-muted-foreground); font-size: 0.75rem; line-height: 1rem;
}
@container ar (min-width: 768px) { .ar-bottom-bar { display: flex; } }
.ar-bottom-left { display: flex; align-items: center; gap: 0.5rem; min-width: 0; color: var(--app-foreground); }
.ar-bottom-globe { width: 0.875rem; height: 0.875rem; color: var(--app-success); }
.ar-bottom-center { min-width: 0; max-width: 50%; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.ar-bottom-right { flex-shrink: 0; margin-inline-start: auto; white-space: nowrap; }
.ar-heart { color: #e11d48; font-size: 0.8em; }
.ar-bottom-link { color: var(--app-primary); font-weight: 500; text-decoration: none; transition: opacity 120ms; }
.ar-bottom-link:hover { opacity: 0.8; text-decoration: underline; }

/* ── Phone: tab bar and chat button ── */
.ar-tabs { display: flex; flex-shrink: 0; align-items: stretch; border-top: 1px solid var(--app-border); background: var(--app-card); }
.ar-tab {
  position: relative; isolation: isolate; display: flex; flex: 1; flex-direction: column; align-items: center; justify-content: center;
  gap: 0.125rem; padding: 0.5rem 0 0.25rem; color: var(--app-muted-foreground);
  transition: scale 120ms cubic-bezier(0.22, 1, 0.36, 1), color 120ms;
}
.ar-tab:active { scale: 0.97; }
.ar-tab.is-on { color: var(--app-primary); }
.ar-tab svg { width: 1.25rem; height: 1.25rem; }
.ar-tab span { font-size: 0.6rem; font-weight: 500; line-height: 1.25; }
.ar-tab::before {
  content: ''; position: absolute; z-index: -1; inset: 0.25rem auto auto 50%; width: 3.5rem; height: 1.75rem; translate: -50% 0;
  border-radius: 9999px; background: color-mix(in srgb, var(--app-primary) 12%, transparent); opacity: 0; scale: 0.92;
  transition: opacity 200ms cubic-bezier(0.22, 1, 0.36, 1), scale 200ms cubic-bezier(0.22, 1, 0.36, 1); pointer-events: none;
}
.ar-tab.is-on::before { opacity: 1; scale: 1; }
.ar-chat-fab {
  position: absolute; z-index: 40; inset-inline-end: 1rem; bottom: 4.25rem; display: grid; place-items: center;
  width: 3rem; height: 3rem; border-radius: 9999px; background: var(--app-primary); color: var(--app-primary-foreground); box-shadow: var(--shadow-lg);
}
.ar-chat-fab svg { width: 1.25rem; height: 1.25rem; }
@container ar (min-width: 768px) { .ar-tabs, .ar-chat-fab { display: none; } }

/* ── Omni search ── */
.ar-omni {
  position: absolute; z-index: 60; inset: 0; display: flex; flex-direction: column; align-items: center; padding: 0 1rem;
  background: rgb(0 0 0 / 0.4); -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px);
}
.ar-omni::before { content: ''; flex: none; height: 6%; }
@container ar (min-width: 640px) { .ar-omni::before { height: 15%; } }
.ar-omni-card {
  display: flex; flex-direction: column; width: 100%; max-width: 40rem; max-height: 75%; overflow: hidden;
  border: 1px solid var(--app-border); border-radius: var(--radius-lg); background: var(--app-card); box-shadow: var(--shadow-lg);
  -webkit-user-select: text; user-select: text;
}
.ar-omni-input-row { display: flex; flex: none; align-items: center; gap: 0.75rem; height: 3rem; padding: 0 1rem; border-bottom: 1px solid var(--app-border); }
.ar-omni-input-row > svg { width: 1rem; height: 1rem; flex-shrink: 0; color: var(--app-muted-foreground); }
.ar-omni-input-row input {
  flex: 1; min-width: 0; padding: 0; border: 0; outline: none; background: transparent; color: var(--app-foreground);
  font: inherit; font-size: 0.875rem; line-height: 1.25rem;
}
.ar-omni-input-row input:focus-visible { outline: 2px solid var(--app-ring); outline-offset: 3px; }
.ar-omni-input-row input::placeholder { color: var(--app-muted-foreground); }
.ar-omni-input-row kbd, .ar-omni-hints kbd {
  display: inline-flex; align-items: center; border: 1px solid var(--app-border); border-radius: 0.25rem;
  background: color-mix(in srgb, var(--app-muted) 50%, transparent); color: var(--app-muted-foreground); font-family: var(--font-app-mono);
}
.ar-omni-input-row kbd { display: none; gap: 0.125rem; height: 1.25rem; padding: 0 0.375rem; font-size: 10px; }
@container ar (min-width: 640px) { .ar-omni-input-row kbd { display: inline-flex; } }
.ar-omni-empty { padding: 2rem 1rem; text-align: center; }
.ar-omni-empty p { color: var(--app-muted-foreground); font-size: 0.875rem; line-height: 1.25rem; }
.ar-omni-empty .ar-omni-try { margin-top: 0.5rem; color: color-mix(in srgb, var(--app-muted-foreground) 70%, transparent); font-size: 0.75rem; line-height: 1rem; }
.ar-omni-try span { font-family: var(--font-app-mono); }
.ar-omni-list { flex: 1 1 auto; min-height: 0; padding: 0.5rem 0; overflow-y: auto; }
.ar-omni-section { margin-bottom: 0.25rem; }
.ar-omni-group {
  padding: 0.25rem 1rem 0.5rem; color: var(--app-muted-foreground);
  font-size: 10px; font-weight: 600; line-height: 1.6; letter-spacing: 0.05em; text-transform: uppercase;
}
.ar-omni-group.is-labeled { padding: 0.5rem 1rem 0.25rem; }
.ar-omni-row { display: flex; align-items: center; gap: 0.75rem; width: 100%; padding: 0.5rem 1rem; color: var(--app-foreground); transition: scale 120ms, background-color 120ms; }
.ar-omni-row > * { pointer-events: none; }
.ar-omni-row:hover { background: color-mix(in srgb, var(--app-muted) 40%, transparent); }
.ar-omni-row.is-on { background: color-mix(in srgb, var(--app-primary) 10%, transparent); }
.ar-omni-icon { width: 1rem; height: 1rem; flex-shrink: 0; color: var(--app-muted-foreground); }
.ar-omni-icon svg { display: block; width: 100%; height: 100%; }
.ar-omni-text { flex: 1; min-width: 0; }
.ar-omni-title, .ar-omni-subtitle { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.ar-omni-title { font-size: 0.875rem; line-height: 1.25rem; }
.ar-omni-subtitle { color: var(--app-muted-foreground); font-size: 0.75rem; line-height: 1rem; }
.ar-omni-foot {
  display: flex; flex: none; align-items: center; justify-content: space-between; height: 2.25rem; padding: 0 1rem;
  border-top: 1px solid var(--app-border); color: var(--app-muted-foreground); font-size: 11px;
}
.ar-omni-hints { display: flex; align-items: center; gap: 0.75rem; }
.ar-omni-hints span { display: flex; align-items: center; gap: 0.25rem; }
.ar-omni-hints kbd { height: 1rem; padding: 0 0.25rem; font-size: 10px; }
.ar-fade-enter-active { transition: opacity 200ms cubic-bezier(0.22, 1, 0.36, 1); }
.ar-fade-leave-active { transition: opacity 120ms cubic-bezier(0.22, 1, 0.36, 1); pointer-events: none; }
.ar-fade-enter-from, .ar-fade-leave-to { opacity: 0; }
.ar-fade-enter-active .ar-omni-card { transition: opacity 200ms cubic-bezier(0.22, 1, 0.36, 1), translate 200ms cubic-bezier(0.22, 1, 0.36, 1), scale 200ms cubic-bezier(0.22, 1, 0.36, 1); }
.ar-fade-enter-from .ar-omni-card { opacity: 0; translate: 0 -6px; scale: 0.98; }

/* ── Notice: the app's floating tooltip look, since it has no toast ── */
.ar-toast {
  position: absolute; z-index: 70; left: 50%; bottom: 2.75rem; max-width: min(24rem, calc(100% - 2rem)); translate: -50% 0;
  padding: 0.5rem 0.75rem; border: 1px solid var(--app-border); border-radius: 0.5rem; background: var(--app-card);
  color: var(--app-foreground); box-shadow: 0 8px 24px #0003; font-size: 0.75rem; line-height: 1.5; text-align: center;
}
@container ar (max-width: 767px) { .ar-toast { bottom: 8rem; } }
.ar-toast-enter-active, .ar-toast-leave-active { transition: opacity 200ms ease, transform 200ms ease; }
.ar-toast-enter-from, .ar-toast-leave-to { opacity: 0; transform: translateY(8px); }

@media (prefers-reduced-motion: reduce) {
  .ar-nm-enter-active, .ar-nm-leave-active, .ar-menu-enter-active, .ar-menu-leave-active,
  .ar-sec-enter-active, .ar-sec-leave-active, .ar-toast-enter-active, .ar-toast-leave-active { transition: none; }
  .ar-nm-enter-from, .ar-nm-leave-to, .ar-menu-enter-from, .ar-menu-leave-to, .ar-toast-enter-from, .ar-toast-leave-to { transform: none; }
  .ar-sb-live-dot::before { animation: none; }
}
</style>
