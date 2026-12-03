/**
 * The verifier file you keep, as a plain Vue app: the verifier site's frame
 * around the verify page, the same components the site renders. Built by
 * vite.config.ts and folded into one file by scripts/kept-file.mjs.
 *
 * Components the templates use without importing (Nuxt registers them) are
 * registered here by the names Nuxt gives them.
 */
import { createApp, h } from 'vue'
import '../../assets/css/main.css'
import MeshGradient from '../../components/MeshGradient.vue'
import StatusChip from '../../components/StatusChip.vue'
import VerdictBlock from '../../components/VerdictBlock.vue'
import VerdictDetails from '../../components/VerdictDetails.vue'
import VerifierUnavailable from '../../components/VerifierUnavailable.vue'
import UiThemeToggle from '../../components/ui/ThemeToggle.vue'
import VerifyPage from '../../pages/verify.vue'
import Layout from '../layout.vue'
import { NuxtLink } from './nuxt-shims.ts'

const app = createApp({ render: () => h(Layout, null, { default: () => h(VerifyPage) }) })
for (const [name, component] of Object.entries({ MeshGradient, StatusChip, VerdictBlock, VerdictDetails, VerifierUnavailable, UiThemeToggle, NuxtLink })) {
  app.component(name, component)
}
app.mount('#__nuxt')
