# Bing's DSH plugins

One index of the [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH)
plugins I have published. Every entry links to the repository that holds its source. This page
is what I check when I want to know what exists, where it lives, and what version is current.

_Last updated: 17 December 2026._

## Plugins

| Plugin | Package | What it does | Version | Repository |
| --- | --- | --- | --- | --- |
| **B-dsh Skills Browser** | `@ml-hub476/b-dsh-skills-browser` | A **Skills** page in the DSH sidebar: every skill the app can load, with its description, source, file path, and an editor for personal skills. | 0.1.0 | [dsh-b-skills-browser](https://github.com/ML-hub476/dsh-b-skills-browser) |
| **B-dsh LocalAndOnline model connection** | `@ml-hub476/b-dsh-local-and-online-model-connection` | One install for local GGUF models (download, run, OpenAI-compatible endpoint) and Claude / ChatGPT account sign-in on the Models page. | 0.1.0 | [dsh-b-ai-model-connection](https://github.com/ML-hub476/dsh-b-ai-model-connection) |
| **B-dsh Agent Manager** | `@ml-hub476/b-dsh-agent-manager` | The **Agents** list in the sidebar, the conversation's top View bar, and the right sidebar: every agent preset, which one new tasks use, what each agent is made of, and the MCP servers they can reach. Draft. | 0.3.0 | [dsh-b-agent-manager](https://github.com/ML-hub476/dsh-b-agent-manager) |
| **B-dsh Model Viewer** | `@ml-hub476/b-dsh-model-viewer` | A **Models** page in the DSH sidebar: foldable bar charts per benchmark, API prices, context sizes, and a cost calculator. | 0.1.0 | [dsh-b-model-viewer](https://github.com/ML-hub476/dsh-b-model-viewer) |
| **B-dsh Workspace Enhancer** | `@ml-hub476/b-dsh-workspace-enhancer` | Adds git to DSH's Workspaces list (status chip, Update / Commit / Push, a Git changes page comparing this computer with GitHub's main), shows what needs a look at every sidebar level, orders folders and Workspaces by Last updated or by hand, and adds an Updates tab to the Plugins page with Update buttons. | 0.10.0 | [dsh-b-workspace-enhancer](https://github.com/ML-hub476/dsh-b-workspace-enhancer) |

## Add this index to DSH

[`index.json`](index.json) is the same list in the **plugin market format 1** that DeepSeek
Harness reads, so the Plugins page can show and install these by itself:

```
https://raw.githubusercontent.com/ML-hub476/B-dsh-plugins/main/index.json
```

Settings → Plugins → **Custom plugin indexes** → paste that URL. Each entry then appears in
**Discover** with its title, description, icon and version, and installs from the exact commit
the index names.

`index.json` is generated — do not edit it by hand. See [Keeping this list current](#keeping-this-list-current).

## How one of these is installed

They are all **DSH bundles**: a package with a `cordis.patch.yml` that inserts its rows into a
profile. The quickest route is the index above. Without it, install from a clone — none is on
the npm registry yet:

```bash
git clone https://github.com/ML-hub476/dsh-b-skills-browser.git ~/dsh-b-skills-browser
dsh plugin --profile desktop add link:$HOME/dsh-b-skills-browser
```

Then the package name goes into the profile's `dsh.profile.bundles` (the **Plugins** page does
that for you when it installs a bundle). Reload the app so the browser half is picked up.

Each repository's README carries the exact steps and any prerequisites. `--profile desktop` is
my profile; use your own name if it differs.

## Keeping this list current

The index is a **snapshot**: DSH's format needs the exact version and commit of every plugin,
so it cannot follow a plugin's `main` by itself. A GitHub Action (`.github/workflows/index.yml`)
re-takes the snapshot, and every plugin repository is **linked** to it, so a release needs no
hand steps here:

1. Release the plugin in its own repository first (bump its `version`, commit, push).
   **New plugin? Ask Bing which group (category) it belongs to before adding it** — never guess.
   The groups are declared in `scripts/build-index.mjs` (`INDEX.metadata.categories`).
2. The push starts the plugin repository's `notify-index.yml` workflow, which tells this
   repository "my main changed". The rebuild runs at once, pins the new commit in
   [`index.json`](index.json), updates [`plugins.json`](plugins.json) and the table above when a
   version moved, validates everything with `check.mjs`, and commits the result. Discover
   shows **Update** about a minute after the release (press its refresh button; DSH otherwise
   keeps an index for 10 minutes).
3. Safety net: the rebuild also runs on every push here and every 6 hours. To force it now:
   Actions → rebuild-plugin-index → Run workflow, or `gh workflow run index.yml -R ML-hub476/B-dsh-plugins`.

### Linking a plugin repository

`node scripts/link-plugin-repos.mjs` reports which repositories are linked;
`--apply` links the rest. It copies [`templates/notify-index.yml`](templates/notify-index.yml)
into each repository listed in `plugins.json` and stores the secret `INDEX_DISPATCH_TOKEN` there.
**Run it again whenever a plugin is added.**

The secret is a fine-grained GitHub token that can only poke this repository: GitHub →
Settings → Developer settings → Fine-grained tokens → repository access *Only*
`ML-hub476/B-dsh-plugins`, permission **Contents: Read and write**. Then:

```bash
read -rs INDEX_DISPATCH_TOKEN && export INDEX_DISPATCH_TOKEN   # paste the token, press Enter
node scripts/link-plugin-repos.mjs --apply
```

When the token expires, make a new one and run the same two lines. Until then, and for any
repository without the secret, the 6-hourly run still catches every release.

For a local run, `node scripts/build-index.mjs` rebuilds the index and syncs the other two
lists; `node check.mjs --online` validates them.

Only published plugins get a row: a plugin joins this page when its repository exists, so there
is never a link to nothing.

## Conventions I follow

- **Standing rule: every public plugin I create gets an entry here**, so I can find them all in one place.
- Package names are scoped `@ml-hub476/b-dsh-<name>`; repository names are `dsh-b-<name>`.
- Each published plugin is an MIT-licensed DSH bundle and has its own README with install steps.
- A plugin is added here at the same time as its repository, so the two never drift apart.

## Layout

```
README.md               this page
index.json              the DSH plugin-market index, generated
scripts/build-index.mjs rebuilds index.json from the plugin repositories
scripts/link-plugin-repos.mjs  links each plugin repository to this index
templates/notify-index.yml     the workflow that script installs in each plugin repository
plugins.json            the same list as a short human table (ids, names, versions)
check.mjs               validates plugins.json and, with --online, the repository links
```
