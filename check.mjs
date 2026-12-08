#!/usr/bin/env node
// Validate the plugin index.
//
//   node check.mjs            check plugins.json fields only
//   node check.mjs --online   also ping every repository
//
// Exits non-zero when something is wrong, so it can run in CI later.

import { readFile } from 'node:fs/promises'

const REQUIRED = ['id', 'name', 'package', 'version', 'kind', 'repo', 'description']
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
  if (p?.version && !VERSION.test(p.version)) {
    errors.push(`${at}: version "${p.version}" is not x.y.z`)
  }
  if (p?.repo && !REPO_URL.test(p.repo)) {
    errors.push(`${at}: repo must be a GitHub URL`)
  }
}

if (online) {
  console.log('Checking repositories…\n')
  const results = await Promise.all(
    plugins.map(async (p) => {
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

// index.json is the copy DeepSeek Harness reads. It is generated, but a stale or
// hand-edited copy would make the Plugins page disagree with this page, so the
// two lists must name the same packages and versions.
const index = JSON.parse(await readFile(new URL('./index.json', import.meta.url), 'utf8'))
const indexed = index.plugins ?? []
if (index.format !== 1) errors.push('index.json: format must be 1')

for (const [i, plugin] of indexed.entries()) {
  const at = `index.json plugins[${i}] (${plugin?.name})`
  const listed = plugins.find((p) => p.package === plugin?.name)
  if (!listed) {
    errors.push(`${at}: not listed in plugins.json`)
    continue
  }
  const version = plugin.versions?.[0]?.version
  if (version !== listed.version) {
    errors.push(`${at}: index says ${version}, plugins.json says ${listed.version}`)
  }
  const commit = plugin.versions?.[0]?.source?.commit
  if (!/^[0-9a-f]{40}$/u.test(commit ?? '')) {
    errors.push(`${at}: source.commit must be a lowercase 40-hex-digit commit`)
  }
}

for (const plugin of plugins) {
  if (!indexed.some((entry) => entry?.name === plugin.package)) {
    errors.push(`plugins.json (${plugin.id}): missing from index.json — run scripts/build-index.mjs`)
  }
}

console.log(`${plugins.length} public plugins indexed`)
console.log(`${indexed.length} plugins in index.json`)


if (errors.length) {
  console.error('')
  for (const error of errors) console.error(`✗ ${error}`)
  console.error(`\n${errors.length} problem(s).`)
  process.exit(1)
}

console.log('plugins.json and index.json are valid.')
