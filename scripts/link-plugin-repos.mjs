#!/usr/bin/env node
/**
 * Link every plugin repository to this index, so a release reaches DSH's
 * Discover tab by itself.
 *
 *   node scripts/link-plugin-repos.mjs           report only: which repos are linked
 *   node scripts/link-plugin-repos.mjs --apply   install or refresh the link in each repo
 *
 * "Linked" means two things in a plugin repository:
 *   1. it has .github/workflows/notify-index.yml (copied from templates/), which
 *      tells this repository "my main changed" on every push to main;
 *   2. it has the secret INDEX_DISPATCH_TOKEN that the workflow needs to do so.
 *
 * With --apply the script commits the workflow file to each repository's main
 * through the GitHub API (no clone needed) when it is missing or out of date.
 * It sets the secret only when INDEX_DISPATCH_TOKEN is in the environment:
 *
 *   read -rs INDEX_DISPATCH_TOKEN && export INDEX_DISPATCH_TOKEN
 *   node scripts/link-plugin-repos.mjs --apply
 *
 * The token is passed to `gh` on stdin and never printed. Run this again after
 * adding a plugin to plugins.json, or after editing templates/notify-index.yml.
 * Needs the GitHub CLI (`gh`), logged in with the `repo` and `workflow` scopes.
 */

import { execFileSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const APPLY = process.argv.includes('--apply')
const TOKEN = process.env.INDEX_DISPATCH_TOKEN?.trim() || ''
const WORKFLOW_PATH = '.github/workflows/notify-index.yml'
const SECRET = 'INDEX_DISPATCH_TOKEN'

function gh(args, input) {
  return execFileSync('gh', args, { encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'pipe'] })
}

function remoteFile(repo) {
  try {
    const file = JSON.parse(gh(['api', `repos/${repo}/contents/${WORKFLOW_PATH}?ref=main`]))
    return { sha: file.sha, text: Buffer.from(file.content, 'base64').toString('utf8') }
  } catch (error) {
    if (String(error.stderr).includes('404')) return undefined
    throw error
  }
}

function hasSecret(repo) {
  return gh(['secret', 'list', '-R', repo, '--json', 'name', '-q', '.[].name']).split('\n').includes(SECRET)
}

const template = await readFile(path.join(ROOT, 'templates/notify-index.yml'), 'utf8')
const { plugins } = JSON.parse(await readFile(path.join(ROOT, 'plugins.json'), 'utf8'))
const repos = [...new Set(plugins.map((p) => new URL(p.repo).pathname.slice(1).replace(/\.git$/, '')))]

let problems = 0
for (const repo of repos) {
  const notes = []
  try {
    const file = remoteFile(repo)
    if (file?.text === template) {
      notes.push('workflow ok')
    } else if (APPLY) {
      const body = {
        message: file ? 'ci: refresh the B-dsh-plugins index notification' : 'ci: tell B-dsh-plugins when main changes',
        content: Buffer.from(template).toString('base64'),
        branch: 'main',
        ...(file ? { sha: file.sha } : {}),
      }
      gh(['api', '-X', 'PUT', `repos/${repo}/contents/${WORKFLOW_PATH}`, '--input', '-'], JSON.stringify(body))
      notes.push(file ? 'workflow UPDATED' : 'workflow ADDED')
    } else {
      notes.push(file ? 'workflow out of date' : 'workflow missing')
      problems++
    }

    if (APPLY && TOKEN) {
      gh(['secret', 'set', SECRET, '-R', repo], TOKEN)
      notes.push('secret SET')
    } else if (hasSecret(repo)) {
      notes.push('secret ok')
    } else {
      notes.push('secret missing')
      problems++
    }
  } catch (error) {
    notes.push(`FAILED: ${String(error.stderr || error.message).trim().split('\n')[0]}`)
    problems++
  }
  console.log(`${repo.padEnd(38)} ${notes.join(', ')}`)
}

if (problems && !APPLY) console.log('\nNot fully linked. Run with --apply (and INDEX_DISPATCH_TOKEN set) to fix.')
else if (problems) console.log('\nSome repositories are not fully linked; see above.')
else console.log('\nAll plugin repositories are linked to the index.')
process.exitCode = problems && APPLY ? 1 : 0
