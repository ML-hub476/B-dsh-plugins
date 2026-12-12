#!/usr/bin/env node
/**
 * Build index.json — this repository's DSH plugin-market index (format 1).
 *
 *   node scripts/build-index.mjs           rebuild index.json
 *   node scripts/build-index.mjs --check   build in memory, print a summary, write nothing
 *
 * For every source below, the script asks GitHub which commit `main` points at,
 * reads that commit's package.json and locale files, and pins the commit in the
 * index. A pinned commit is what makes an install reproducible: DSH installs the
 * exact code the index names, not whatever `main` holds later.
 *
 * When a plugin's version moved, the script also updates `plugins.json` and the
 * README table so the three lists never drift apart (check.mjs enforces that).
 *
 * Needs network. Set GITHUB_TOKEN (the CI workflow does) to authenticate the
 * api.github.com requests; unauthenticated they are limited to 60/hour per IP,
 * which shared CI runners can exhaust.
 */

import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT = path.join(ROOT, 'index.json')
const CHECK_ONLY = process.argv.includes('--check')
const OWNER = 'ML-hub476'

/**
 * One row per published bundle, in the order DSH lists them.
 * `dir` is the package directory inside the repository ('' = repository root).
 * `category` and `labels` must be declared in INDEX.metadata below.
 * Agents: the category (group) of a NEW plugin is Bing's decision — ask him, never guess.
 */
const SOURCES = [
  { repo: 'dsh-b-skills-browser', dir: '', category: 'ui' },
  { repo: 'dsh-b-ai-model-connection', dir: 'packages/b-dsh-local-and-online-model-connection', category: 'model' },
  { repo: 'dsh-b-agent-manager', dir: '', category: 'ui', labels: ['draft'] },
  { repo: 'dsh-b-model-viewer', dir: '', category: 'ui' },
  { repo: 'dsh-b-workspace-organizer', dir: '', category: 'ui' },
]

const INDEX = {
  format: 1,
  title: { en: 'b-plugins', zh: 'b-plugins' },
  description: {
    en: "Bing's published DeepSeek Harness plugins: the Skills browser, the local/online model connection, the agent manager, the model viewer, and the workspace organizer.",
    zh: 'Bing 已发布的 DeepSeek Harness 插件：技能浏览器、本地与在线模型连接、智能体管理、模型对比、工作区整理。',
  },
  metadata: {
    categories: {
      ui: { title: { en: 'Interface', zh: '界面' } },
      model: { title: { en: 'Models & accounts', zh: '模型与账号' } },
    },
    labels: {
      draft: { title: { en: 'Draft', zh: '草稿' } },
    },
  },
}

async function github(pathname) {
  const url = `https://api.github.com/${pathname}`
  const headers = { accept: 'application/vnd.github+json' }
  if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`
  const response = await fetch(url, { headers })
  if (!response.ok) throw new Error(`${url} -> ${response.status}`)
  return response.json()
}

async function rawFile(repo, commit, file) {
  const url = `https://raw.githubusercontent.com/${repo}/${commit}/${file}`
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url} -> ${response.status}`)
  return response.text()
}

async function locale(repo, commit, dir, language) {
  try {
    const text = await rawFile(repo, commit, `${dir ? `${dir}/` : ''}locale/${language}.json`)
    return JSON.parse(text).meta ?? {}
  } catch {
    return {}
  }
}

function authorName(author) {
  if (typeof author === 'string') return author
  if (author && typeof author.name === 'string') return author.name
  return undefined
}

function iconUrl(repo, commit, dir) {
  return `https://raw.githubusercontent.com/${repo}/${commit}/${dir ? `${dir}/` : ''}icon.svg`
}

async function buildPlugin(source) {
  const { repo, dir = '', category, labels = [] } = source
  const { sha, date } = await github(`repos/${OWNER}/${repo}/commits/main`).then((commit) => ({
    sha: commit.sha,
    date: commit.commit.committer.date,
  }))
  const pkg = JSON.parse(await rawFile(`${OWNER}/${repo}`, sha, `${dir ? `${dir}/` : ''}package.json`))

  if (!pkg.dsh?.bundle?.patch) throw new Error(`${pkg.name}: package.json has no dsh.bundle.patch`)
  if (pkg.private === true) throw new Error(`${pkg.name}: package.json is private and cannot be installed`)

  const en = await locale(`${OWNER}/${repo}`, sha, dir, 'en')
  const zh = await locale(`${OWNER}/${repo}`, sha, dir, 'zh')
  const title = en.title ?? pkg.description
  if (!title) throw new Error(`${pkg.name}: no title in locale/en.json or package.json`)

  const repositoryUrl = `https://github.com/${OWNER}/${repo}`
  return {
    name: pkg.name,
    title: { en: title, zh: zh.title ?? title },
    description: { en: en.description ?? pkg.description, zh: zh.description ?? en.description ?? pkg.description },
    icon: iconUrl(`${OWNER}/${repo}`, sha, dir),
    author: authorName(pkg.author),
    homepage: dir ? `${repositoryUrl}/tree/main/${dir}` : repositoryUrl,
    repository: { url: repositoryUrl, ...(dir ? { directory: dir } : {}) },
    metadata: { category, keywords: pkg.keywords ?? [], labels },
    versions: [
      {
        version: pkg.version,
        publishTimestamp: Math.floor(Date.parse(date) / 1000),
        source: {
          type: 'git',
          url: repositoryUrl,
          commit: sha,
          ...(dir ? { path: dir } : {}),
        },
        engines: pkg.engines?.dsh ? { dsh: pkg.engines.dsh } : {},
      },
    ],
  }
}

const plugins = []
for (const source of SOURCES) {
  const plugin = await buildPlugin(source)
  plugins.push(plugin)
  console.log(`  ${plugin.name} ${plugin.versions[0].version}  ${plugin.versions[0].source.commit.slice(0, 7)}`)
}

const index = { ...INDEX, plugins }
const text = `${JSON.stringify(index, null, 2)}\n`

for (const plugin of plugins) {
  const ids = [plugin.metadata.category, ...plugin.metadata.labels].filter(Boolean)
  for (const id of ids) {
    const declared = plugin.metadata.labels.includes(id) ? INDEX.metadata.labels : INDEX.metadata.categories
    if (!declared[id]) throw new Error(`${plugin.name}: "${id}" is not declared in INDEX.metadata`)
  }
}

if (CHECK_ONLY) {
  console.log(`\n${plugins.length} plugins would be indexed.`)
} else {
  await writeFile(OUT, text)
  console.log(`\nWrote ${path.relative(ROOT, OUT)} — ${plugins.length} plugins.`)

  // Keep the human-readable copies in step: plugins.json and the README table
  // repeat each version. Rewrite them only when a version moved, so the daily
  // rebuild leaves the repository untouched when nothing was released.
  const listPath = path.join(ROOT, 'plugins.json')
  const readmePath = path.join(ROOT, 'README.md')
  const list = JSON.parse(await readFile(listPath, 'utf8'))
  const byPackage = new Map(plugins.map((p) => [p.name, p.versions[0].version]))
  const moved = (list.plugins ?? []).filter((row) => {
    const version = byPackage.get(row.package)
    return version !== undefined && version !== row.version
  })
  if (moved.length) {
    let readme = await readFile(readmePath, 'utf8')
    for (const row of moved) {
      const version = byPackage.get(row.package)
      const repo = row.repo.split('/').pop()
      readme = readme.replace(`| ${row.version} | [${repo}]`, `| ${version} | [${repo}]`)
      row.version = version
    }
    list.updated = new Date().toISOString().slice(0, 10)
    readme = readme.replace(/^_Last updated: .+\._$/m, `_Last updated: ${readableDate(list.updated)}._`)
    await writeFile(listPath, `${JSON.stringify(list, null, 2)}\n`)
    await writeFile(readmePath, readme)
    console.log(`Synced ${moved.length} version(s) into plugins.json and README (updated ${list.updated}).`)
  }
}

function readableDate(iso) {
  const d = new Date(`${iso}T00:00:00Z`)
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}
