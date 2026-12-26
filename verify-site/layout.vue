<script setup lang="ts">
/**
 * The verifier site's frame, used in place of the `landing` layout when
 * ALEXANDRIA_SITE=verifier (nuxt.config.ts). It carries no search, waiting
 * list, structured data or announcement: the verifier host serves the verify
 * page and nothing else, and every other link goes to the main site.
 */
useTheme()

const site = useRuntimeConfig().public.siteOrigin
const to = (path: string) => `${site}${path}`
const year = new Date().getFullYear()
</script>

<template>
  <div class="shell">
    <header class="site-nav">
      <div class="pad nav-in">
        <a :href="to('/')" aria-label="Alexandria home" class="brand">
          <svg width="26" height="26" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <path d="M16 2L4 8v16l12 6 12-6V8L16 2z" stroke="currentColor" stroke-width="2" fill="none" />
            <path d="M16 8v16M8 12l8 4 8-4" stroke="currentColor" stroke-width="2" />
          </svg>
          <span>Alexandria</span>
        </a>
        <UiThemeToggle />
      </div>
    </header>

    <main class="shell-main">
      <slot />
    </main>

    <footer class="site-foot">
      <div class="pad foot-in">
        <nav aria-label="Alexandria">
          <a :href="to('/')">Alexandria</a>
          <a :href="to('/technology')">Technology</a>
          <a :href="to('/trust')">Trust</a>
          <a :href="to('/privacy')">Privacy policy</a>
          <a href="https://github.com/ifftu-dev/alexandria" rel="noopener noreferrer">Source code</a>
        </nav>
        <p>&copy; {{ year }} Alexandria. Credential verification library: MIT OR Apache-2.0.</p>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.shell { display: flex; min-height: 100vh; flex-direction: column; background: rgb(var(--color-background)); }
.shell-main { flex: 1; }
.site-nav {
  position: sticky; top: 0; z-index: 60;
  backdrop-filter: blur(12px);
  background: color-mix(in srgb, rgb(var(--color-background)) 84%, transparent);
  border-bottom: 1px solid rgb(var(--color-border));
}
.nav-in { display: flex; align-items: center; justify-content: space-between; height: 62px; gap: 14px; }
.brand {
  display: flex; align-items: center; gap: 9px; font-weight: 700; font-size: 17px; min-height: 40px;
  letter-spacing: -0.02em; text-decoration: none; color: rgb(var(--color-foreground));
}
.brand svg { color: rgb(var(--color-primary)); }
.site-foot { border-top: 1px solid rgb(var(--color-border)); padding: 28px 0 36px; }
.foot-in { display: flex; flex-direction: column; gap: 14px; font-size: 14px; color: rgb(var(--color-muted-foreground)); }
.foot-in nav { display: flex; flex-wrap: wrap; gap: 6px 18px; }
.foot-in a { color: rgb(var(--color-foreground)); text-decoration: none; min-height: 32px; display: inline-flex; align-items: center; }
.foot-in a:hover { text-decoration: underline; }
.foot-in p { margin: 0; }
</style>
