#!/usr/bin/env node
// Validate the plugin index.
//
//   node check.mjs            check plugins.json fields only
//   node check.mjs --online   also ping every public repository
//
// Exits non-zero when something is wrong, so it can run in CI later.

import { readFile } from 'node:fs/promises'

const REQUIRED = ['id', 'name', 'package', 'version', 'kind', 'status', 'description']
const STATUSES = ['public', 'private', 'local']
const VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/
const REPO_URL = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/

const online = process.argv.includes('--online')
const data = JSON.parse(await readFile(new URL('./plugins.json', import.meta.url), 'utf8'))
const plugins = data.plugins ?? []

const errors = []
const seen = new Set()

for (const [i, p] of plugins.entries()) {
  const at = `plugins[${i}]${p?.id ? ` (${p.id})` : ''}`
  for (const field of REQUIRED) if (!p?.[field]) errors.push(`${at}: missing "${field}"`)

  if (p?.id) {
    if (seen.has(p.id)) errors.push(`${at}: duplicate id`)
    seen.add(p.id)
  }
  if (p?.status && !STATUSES.includes(p.status)) {
    errors.push(`${at}: status must be one of ${STATUSES.join(', ')}`)
  }
  if (p?.version && !VERSION.test(p.version)) {
    errors.push(`${at}: version "${p.version}" is not x.y.z`)
  }
  if (p?.status === 'public' && !REPO_URL.test(p?.repo ?? '')) {
    errors.push(`${at}: a public plugin needs a GitHub repo URL`)
  }
  if (p?.status !== 'public' && p?.repo) {
    errors.push(`${at}: only public plugins carry a repo link`)
  }
}

const publicOnes = plugins.filter((p) => p.status === 'public')

if (online) {
  console.log('Checking public repositories…\n')
  const results = await Promise.all(
    publicOnes.map(async (p) => {
      try {
        const res = await fetch(p.repo, { method: 'HEAD', redirect: 'follow' })
        return [p.id, res.status]
      } catch (error) {
        return [p.id, error.message]
      }
    }),
  )
  for (const [id, status] of results) {
    const ok = status === 200
    console.log(`${ok ? '✓' : '✗'} ${id.padEnd(18)} ${status}`)
    if (!ok) errors.push(`${id}: repository not reachable (${status})`)
  }
  console.log('')
}

const counts = plugins.reduce((acc, p) => ({ ...acc, [p.status]: (acc[p.status] ?? 0) + 1 }), {})
console.log(
  `${plugins.length} plugins — ${counts.public ?? 0} public, ${counts.private ?? 0} private, ${counts.local ?? 0} local`,
)

if (errors.length) {
  console.error('')
  for (const error of errors) console.error(`✗ ${error}`)
  console.error(`\n${errors.length} problem(s).`)
  process.exit(1)
}

console.log('plugins.json is valid.')
