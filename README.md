# Bing's DSH plugins

One index of the [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH)
plugins I build and publish. Every published plugin links to the repository that holds its
source. This page is what I check when I want to know what exists, what is public, and what
still needs work.

_Last updated: 3 December 2026._

## Public

| Plugin | Package | What it does | Version | Repository |
| --- | --- | --- | --- | --- |
| **B-dsh Skills Browser** | `@ml-hub476/b-dsh-skills-browser` | A **Skills** page in the DSH sidebar: every skill the app can load, with its description, source, file path, and an editor for personal skills. | 0.1.0 | [dsh-b-skills-browser](https://github.com/ML-hub476/dsh-b-skills-browser) |
| **B-dsh LocalAndOnline model connection** | `@ml-hub476/b-dsh-local-and-online-model-connection` | One install for local GGUF models (download, run, OpenAI-compatible endpoint) and Claude / ChatGPT account sign-in on the Models page. | 0.1.0 | [dsh-b-ai-model-connection](https://github.com/ML-hub476/dsh-b-ai-model-connection) |

## Not public yet

Listed so nothing gets forgotten. They move up to **Public** the day they are published.

| Plugin | Package | What it is | Status |
| --- | --- | --- | --- |
| **Workspace guard** | `@local/dsh-workspace-guard` | Canonical workspace path resolution and a startup audit for DSH. | local only |
| **Denobee** | `@ml-hub476/b-dsh-agent-design` | A web UI/UX design agent preset that measures before and after every change. | private repo |

## How one of these is installed

They are all **DSH bundles**: a package with a `cordis.patch.yml` that inserts its rows into
a profile. None is on the npm registry yet, so they are installed from a clone:

```bash
git clone https://github.com/ML-hub476/dsh-b-skills-browser.git ~/dsh-b-skills-browser
dsh plugin --profile desktop add link:$HOME/dsh-b-skills-browser
```

Then the package name goes into the profile's `dsh.profile.bundles` (the **Plugins** page does
that for you when it installs a bundle). Reload the app so the browser half is picked up.

Each repository's README carries the exact steps and any prerequisites. `--profile desktop` is
my profile; use your own name if it differs.

## Keeping this list current

1. Edit [`plugins.json`](plugins.json) — the machine-readable list.
2. Edit the table above to match.
3. Run `node check.mjs` to validate the fields, or `node check.mjs --online` to also ping every
   public repository.
4. Commit and push.

A plugin joins this page only when its repository exists. Give it a row at the same time as the
repo, so there is never a link to nothing.

## Conventions I follow

- Package names are scoped `@ml-hub476/b-dsh-<name>`; repository names are `dsh-b-<name>`.
- Each published plugin is an MIT-licensed DSH bundle and has its own README with install steps.
- A plugin that is not ready to be public stays in the second table, without a link.

## Layout

```
README.md      this page
plugins.json   the list, as data (id, name, package, version, status, repo, description)
check.mjs      validates plugins.json and, with --online, the repository links
```
