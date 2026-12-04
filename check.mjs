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

console.log(`${plugins.length} public plugins indexed`)

if (errors.length) {
  console.error('')
  for (const error of errors) console.error(`✗ ${error}`)
  console.error(`\n${errors.length} problem(s).`)
  process.exit(1)
}

console.log('plugins.json is valid.')
