import path from 'node:path'
import type { Plugin } from 'vite'
import { loadKnowledge, PLACEHOLDERS, repoRoot, TEMPLATE } from './knowledge.ts'
import { formatProblem, validateRepo } from './validate.ts'

const ID = 'virtual:knowledge'
const RESOLVED_ID = `\0${ID}`

/** Provides template/ and placeholders/ to the app as `virtual:knowledge`. A build fails if they are not valid. */
export function knowledgePlugin(root: string = repoRoot): Plugin {
  const watched = [PLACEHOLDERS, TEMPLATE].map((item) => path.join(root, item))
  const isKnowledge = (file: string) => watched.some((item) => path.normalize(file).startsWith(item))

  return {
    name: 'knowledge',
    resolveId(id) {
      return id === ID ? RESOLVED_ID : undefined
    },
    load(id) {
      if (id !== RESOLVED_ID) return
      const problems = validateRepo(root)
      if (problems.length > 0) {
        const report = `The knowledge files have problems:\n${problems.map(formatProblem).join('\n')}`
        // While developing, unfinished files should not stop the page from loading.
        if (this.environment.mode === 'build') this.error(report)
        this.warn(report)
      }
      return `export default ${JSON.stringify(loadKnowledge(root))}`
    },
    configureServer(server) {
      server.watcher.add(watched)
    },
    hotUpdate({ file }) {
      if (!isKnowledge(file) || this.environment.name !== 'client') return
      const module = this.environment.moduleGraph.getModuleById(RESOLVED_ID)
      if (module) this.environment.moduleGraph.invalidateModule(module)
      this.environment.hot.send({ type: 'full-reload' })
      return []
    },
  }
}
