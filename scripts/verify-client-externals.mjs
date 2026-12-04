/** Fail the client build when its bundle requires anything the shell's module loader does not supply. */
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const ALLOWED_EXTERNALS = new Set([
  'react',
  'react/jsx-runtime',
  '@deepseek-ai/dsh-client-ui-primitives',
])

const bundle = readFileSync(resolve(packageRoot, 'lib', 'client.js'), 'utf8')
const unexpected = [...new Set([...bundle.matchAll(/\brequire\((['"])([^'"]+)\1\)/gu)].map(match => match[2]))]
  .filter(spec => !ALLOWED_EXTERNALS.has(spec))
if (unexpected.length > 0) {
  console.error(`dsh-organize: client bundle requires undeclared externals: ${unexpected.join(', ')}`)
  process.exitCode = 1
} else {
  console.log(`dsh-organize: client externals are all declared (${ALLOWED_EXTERNALS.size} allowed).`)
}
