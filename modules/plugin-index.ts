import { readFileSync } from 'node:fs'
import { addTemplate, addTypeTemplate, defineNuxtModule, useLogger } from 'nuxt/kit'
import { resolvePluginIndex } from '../utils/pluginIndex'

/**
 * Resolves the built-in plugin index once per build and hands it to
 * pages/plugins.vue as `#build/plugin-index.mjs`, so the prerendered page and
 * its client bundle carry the same data and nothing is fetched at runtime.
 * See utils/pluginIndex.ts for where the data comes from.
 */
export default defineNuxtModule({
  meta: { name: 'plugin-index' },
  async setup(_options, nuxt) {
    const logger = useLogger('plugin-index')
    const committed: unknown = JSON.parse(readFileSync(new URL('../data/plugin-index.json', import.meta.url), 'utf8'))

    // `nuxt prepare` (postinstall, typecheck) only needs the types, not the network.
    const resolved = nuxt.options._prepare
      ? await resolvePluginIndex(committed, { fetch: () => Promise.reject(new Error('skipped during prepare')) })
      : await resolvePluginIndex(committed)

    if (resolved.source === 'release') {
      logger.info(`Using plugin-index.json from release ${resolved.index.release}`)
    } else if (!nuxt.options._prepare) {
      logger.warn(`Using the committed plugin index (${resolved.index.release}): ${resolved.reason}`)
    }

    addTemplate({
      filename: 'plugin-index.mjs',
      getContents: () => `export default ${JSON.stringify(resolved.index)}\n`,
    })
    addTypeTemplate({
      filename: 'types/plugin-index.d.ts',
      getContents: () => [
        `declare module '#build/plugin-index.mjs' {`,
        `  const index: import('../../utils/pluginIndex').PluginIndex`,
        `  export default index`,
        `}`,
        '',
      ].join('\n'),
    })
  },
})
