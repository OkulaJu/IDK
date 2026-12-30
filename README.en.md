# IDK

**English** | [简体中文](README.md)

> Say what you mean, then get it done — or explore first and understand the concepts along the way.

> ⚠️ **Experimental feature warning:** IDK is still experimental and being refined. Features, data structures (for example, the schema has already moved from v1 to v2), the interface, and interactions may change at any time, including in incompatible ways. Back up your glossary (`~/.dsh/idk`) before trying it, and judge for yourself whether it is suitable for important data.

**IDK** is a skill-and-plugin bundle for DeepSeek Harness (DSH), with two parts:

- **The `idk` skill**: use it when you say "idk", say you do not understand something, or do not know how to describe what you need. It first decides whether you are trying to get something done or just trying to understand a question:
  - **Task mode**: do one brief round of wording calibration, then organize terms, flows, tool notes, and first-person task phrasing at a level that matches your understanding.
  - **Explore mode**: when you ask "What is this?", "What can it do?", or "How would I achieve X?", exploration is the main job. Answer directly and keep improving the glossary along the way.
- **The IDK glossary plugin (`dsh-idk-glossary`)**: adds a sidebar panel called **IDK glossary**, where entries can be starred, and gives agents the `idk_library` tool to continuously read and write one normalized local glossary.

> This is an unofficial community project and is not affiliated with DeepSeek. Current version: **1.1.0** (Git tag `v1.1.0`).

> **Language scope:** this README and the English sample library are provided in English; the plugin interface also ships with English strings. The skill instruction files under `skill/` remain in Chinese for now.

## Demo

The screenshots below come from the running DSH panel using the Chinese sample library (`examples/sample-library/`); they show the Chinese UI. The panel follows the DSH language setting and also has an English interface.

### Browsing terms

Browse terms by foundational domain. Entries use dictionary style: a definition first, then a plain-language explanation and an independent example. Examples can be expanded when needed, and each card can be starred from its top-right corner.

![IDK glossary: browsing terms, definitions, and plain-language explanations by foundational domain](docs/demo/01-terms.png)

### Flows and linked terms

Flows are shown as numbered steps. Terms referenced by a step are clickable and jump to the corresponding entry with a highlight. A flow can be linked to several foundational domains.

![IDK glossary: flow steps and clickable terms](docs/demo/02-flow.png)

### Tool notes

Records a tool's local availability, capabilities, examples, links, and related terms.

![IDK glossary: tool capabilities and availability](docs/demo/03-tools.png)

### Task phrasing reference

Each foundational domain provides several complete first-person task descriptions that can be said to an agent as-is.

![IDK glossary: complete task phrasing examples](docs/demo/04-tasks.png)

### Learner profile

Records understanding level, description ability, evidence, and wording preferences per foundational domain, and uses them to tune explanations.

![IDK glossary: understanding and description-ability profile](docs/demo/05-profile.png)

### Global search

Searches terms, aliases, definitions, examples, flow steps, tools, and task phrasing. Results are field-level snippets; click one to go straight to the entry.

![IDK glossary: field-level results for the search term "branch"](docs/demo/06-search.png)

### Favorites

Starring an item writes the favorite to the local glossary. The **Favorites** page collects favorite terms, flows, tools, and task phrasing for quick review or removal.

![IDK glossary: Favorites view](docs/demo/07-favorites.png)

### Tidy up

Clicking **Tidy up** first explains that it will call an agent and consume model quota. Only after you confirm does it start a cleanup in a new session: merge duplicates, fix errors, improve foundational-domain classification, trim redundancy, and complete unclear expressions.

![IDK glossary: quota-consumption confirmation before Tidy up](docs/demo/08-organize-confirm.png)

## Features

### The `idk` skill

- First decide whether the request is in **task mode** or **explore mode**:
  - Task mode: restate your understanding, then use at most 3 multiple-choice-style questions to calibrate the request and avoid heading in the wrong direction.
  - Explore mode: when you directly ask "What is this / What can it do / How do I achieve X", exploration is the main job. Answer the question first, and write new concepts, tools, flows, and task phrasing into the glossary along the way.
- **Foundational-domain split**: domains contain only foundational subjects or general areas (music theory, music file editing, audio processing, visual production, version control, requirements analysis, and so on). Do not create a domain dedicated to one concrete task or project. When a task or flow spans several foundational domains, link them with `domainIds`.
- Organize terms, flows, tool notes, and first-person task phrasing by foundational domain.
- Term entries use **dictionary style**: objective, concise, and term-centered; give a definition first, then a plain-language explanation, an independent example, and a short example result. Do not write chatty paragraphs, tutorial-length prose, or stories.
- Entry text and examples use **time-neutral wording**: avoid relative time words such as "today", "this time", or "recently". When a time point is needed, use an absolute date or an explicit version number.
- Record the user's understanding level, wording preferences, ambiguities, and assumptions for each foundational domain so later sessions can reuse the same glossary.
- **Implicit collection**: in ordinary conversations that do not explicitly ask for idk, once enabled the plugin injects a turn-scoped collection guide each round, so the agent can tidy the glossary while wrapping up. Only a one-line status is appended. There is a switch at the top of the panel.
- **Tidy up**: start it from the panel with one click (it calls an agent only after you confirm the model-quota cost), or ask for it in conversation. It merges duplicates, fixes errors, improves classification, trims verbosity, and fills gaps.
- If the plugin is not installed, the skill can fall back to reading and writing Markdown files directly.

### The `dsh-idk-glossary` plugin

- **Normalized v2 data schema**: `domains`, `terms`, `tools`, `flows`, and `tasks` are top-level id-keyed maps; entries refer to one another by id. Flows and tasks link to several foundational domains. Older v1 data is migrated automatically on first read, and a backup is kept.
- **Sidebar panel "IDK glossary"**: browse terms, flows, tools, task phrasing, the learner profile, session notes, and favorites by domain.
- **Favorites**: star buttons on term, flow, tool, and task cards. Favorites are stored in `library.json` under `favorites` and collected on the Favorites page.
- **Tidy up button**: shows a model-quota warning and, after confirmation, creates a new session and sends a cleanup prompt. The agent uses `idk_library` actions such as `merge`, `write`, and `delete`.
- **Implicit collection switch (on by default)**: the switch at the top of the panel saves its choice to `library.json` under `settings.implicitCollection` and takes effect on the next ordinary conversation turn. When enabled, the Host injects a turn-scoped implicit guide at step 1 of each ordinary user turn; it skips subagents, side chats, and turns that explicitly invoke idk. The plugin config `implicitCollection` provides the default until a panel choice is saved.
- **Global search**: search by term, alias, definition, tool name, flow step, or task description.
- **Agent tool `idk_library`**: supports `overview / read / search / write / merge / delete / favorite / unfavorite / log / export`. `write` accepts a mixed batch via `items:[{kind,data}]`; `merge` repairs references and favorites automatically.
- **Automatic export**: every write, merge, or delete rewrites `glossary.md`, `profile.md`, and `sessions.md`, ready to read or share.
- Data stays local. The panel can write favorites (`favorites`) and the implicit-collection switch (`settings.implicitCollection`); all other glossary content is read-only in the UI.

## Repository layout

```text
IDK/
├── README.md                      Chinese overview, demo, and installation guide
├── README.en.md                   English overview, demo, and installation guide (this file)
├── LICENSE                        MIT License
├── package.json                   DSH plugin package manifest (the repository root is the plugin package)
├── cordis.patch.yml               Plugin registration patch
├── index.js                       Plugin Host side: idk_library tool, v2 data reads/writes, favorites/settings routes, implicit-collection injection
├── client.js                      Plugin UI side: IDK glossary panel, favorites, implicit-collection switch, and Tidy up confirmation
├── icon.svg                       Panel icon
├── locale/                        Chinese and English UI titles and descriptions
├── docs/
│   └── demo/                      Runtime screenshots: terms, flows, tools, tasks, profile, search, favorites, Tidy up
├── skill/                         idk skill source files
│   ├── SKILL.md
│   └── references/
│       ├── library-schema.md
│       ├── glossary-template.md
│       └── implicit-collection.md    Per-turn implicit-collection guide
└── examples/
    ├── sample-library/            Sample glossary (v2): Git version control and collaboration (Chinese)
    │   ├── library.json
    │   └── README.md
    └── sample-library-en/         English sample glossary (v2): Git version control and collaboration
        ├── library.json
        └── README.md
```

## Installation

**Requirements**

- DeepSeek Harness (DSH). This version has been verified on DSH `0.4.0-rc.2`; the plugin package declares `engines.dsh: ^0.4.0-rc.2`.
- Installing the plugin from GitHub requires Git (the DSH plugin manager uses it to fetch the repository).
- You do not need to publish or install an npm package; the project is currently distributed through GitHub only.
- The plugin has no third-party dependencies and no build scripts.

> The repository root is the DSH plugin package; `skill/` holds the separate skill source files. Installing the plugin does not automatically copy the skill into your skill directory. Follow the two steps below.

### Step 1: Install the `idk` skill

Copy the contents of `skill/` into your DSH user skill directory:

- Default: `~/.dsh/skills/idk` (on Windows: `C:\Users\<your name>\.dsh\skills\idk`).
- If `DSH_HOME` is set, the location is `$DSH_HOME/skills/idk`.

First, get the repository (skip this if you already have a copy):

```powershell
git clone https://github.com/OkulaJu/IDK.git
Set-Location IDK
```

**Windows PowerShell:**

```powershell
New-Item -ItemType Directory -Force "$HOME\.dsh\skills\idk" | Out-Null
Copy-Item -Recurse -Force ".\skill\*" "$HOME\.dsh\skills\idk\"
```

**macOS / Linux:**

```bash
mkdir -p ~/.dsh/skills/idk
cp -R ./skill/. ~/.dsh/skills/idk/
```

If you use a custom `DSH_HOME`, replace `$HOME\.dsh` / `~/.dsh` in the commands with the appropriate `$DSH_HOME` path. After installation, start a new session and the `idk` skill will be recognized.

### Step 2: Install the `dsh-idk-glossary` plugin

**Option A: install from the DSH UI (recommended)**

1. Open the **Plugins** page in the left sidebar of DSH.
2. Choose the installation entry for a GitHub / Git address.
3. Enter the installation target:

   ```text
   github:OkulaJu/IDK
   ```

4. Install and enable it. On success, **IDK glossary** appears in the left navigation, and agents can use the `idk_library` tool. If it does not appear immediately, restart DSH or refresh the page.

**Option B: use the DSH command line (if the `dsh` command is installed)**

```powershell
dsh plugin --profile desktop add github:OkulaJu/IDK
```

For the Web version or another profile, replace `desktop` with the actual profile name (for example, `web`).

**Local development:** if you have cloned the repository locally, you can also enter the absolute path of the repository (for example, `D:\path\to\IDK`) as the installation target in the DSH plugin page to install the local directory directly.

After installation, you can use it like this:

1. Say `idk I want to ...` in a conversation, ask directly `idk, what is this / what can it do / how would I ...`, or explicitly ask to use the `idk` skill.
2. In task mode, the agent first does a short calibration round, then writes the organized terms, flows, tool notes, and task phrasing into the local glossary. In explore mode, the agent answers first and writes or updates related terms, flows, tool notes, and task phrasing while answering.
3. Click **IDK glossary** in the left navigation to browse, search, and favorite items, and use the **Implicit collection** switch at the top to control automatic collection during ordinary conversations. After data changes, use the refresh button in the top-right corner, or switch back to the window to reload automatically.
4. To tidy up the glossary, click **Tidy up** in the top-right corner of the panel. Read the quota-consumption notice first; after you confirm, DSH creates a new session and lets an agent perform the cleanup.
5. You can favorite items and toggle implicit collection from the panel. The term content itself is read-only; make other changes through the agent's `idk_library` tool or by editing `library.json` directly (back it up first).

## Glossary data location

Default directory: `$DSH_HOME/idk`, or `~/.dsh/idk` if `DSH_HOME` is not set (on Windows: `C:\Users\<your name>\.dsh\idk`).

| File | Description |
| --- | --- |
| `library.json` | Single source of truth (schema v2): foundational domains, terms, tools, flows, tasks, profile, favorites, sessions, settings |
| `glossary.md` | Auto-exported complete glossary (grouped by foundational domain) |
| `profile.md` | Auto-exported learner understanding and description-ability profile |
| `sessions.md` | Auto-exported session assessment records |
| `README.md` | Notes about the glossary directory |
| `library.v1.bak*.json` | Backups left when older data is migrated |

You can set `storeDir` (an absolute path or a path starting with `~`) in the plugin configuration to change the storage location. `implicitCollection` in the plugin configuration is the default for implicit collection; a user choice saved by the **Implicit collection** switch at the top of the panel overrides it and takes effect from the next turn. For example:

```yaml
- id: idk-glossary
  name: 'dsh-idk-glossary'
  config:
    storeDir: 'D:\my-notes\idk'
    implicitCollection: true   # default true; a saved panel choice takes precedence
```

## Implicit collection (experimental)

Implicit collection is on by default and can be turned on or off at any time with the **Implicit collection** switch at the top of the IDK glossary panel. The panel choice is stored in `library.json` under `settings.implicitCollection` and takes effect from the next ordinary conversation turn. Until a panel choice is saved, the plugin configuration value of `implicitCollection` (default `true`) acts as the default. When enabled, for each new ordinary user turn (excluding subagents, side chats, and turns that explicitly use idk), the Host injects the contents of `skill/references/implicit-collection.md` once at step 1 of that turn and marks it as the `idk-implicit` skill context:

- The guide is valid only for the turn in which it is injected. Later turns get a fresh injection if the feature is still enabled. When the switch is off, no new injection occurs.
- The agent first completes the user's main task, then decides before the final reply whether the turn contains valuable long-term information (verified terms, tool capabilities, flows, task phrasing, and so on). If valuable, it tidies the glossary with `idk_library`; if not, it leaves the glossary unchanged.
- Only a single short status line is appended to the end of the final answer, for example:
  - `[idk] Updated the glossary: 2 new entries, 1 updated`
  - `[idk] No information worth storing was found this turn; the glossary was not changed`
- Implicit collection never records secrets, credentials, personal information, or entire conversations, and it does not favorite entries without being asked. Each injection costs a small number of extra tokens and may trigger glossary tool calls.

## Sample data

[`examples/sample-library-en/`](examples/sample-library-en/README.md) is an English-language schema v2 sample glossary on Git version control and collaboration. It demonstrates foundational domains, dictionary-style terms, tools, flows, task phrasing, the learner profile, and session records. A Chinese version is available at [`examples/sample-library/`](examples/sample-library/README.md); the screenshots above were generated from that Chinese sample.

To preview a sample, copy [`examples/sample-library-en/library.json`](examples/sample-library-en/library.json) into a separate directory — do not overwrite your own `~/.dsh/idk/library.json` — and point the plugin's `storeDir` at that directory.

## Data and storage

- The glossary is stored only on this machine. The panel reads it through a local endpoint that requires a DSH login and does not send it to any external service.
- During use, the `idk` skill records your understanding level, wording preferences, ambiguities, assumptions, and session outcomes in the local glossary. Back it up or clean it up as needed.
- Disabling or uninstalling the plugin does not delete glossary files.
- The panel can write favorites (`favorites`) and the implicit-collection switch (`settings.implicitCollection`); glossary content itself is read-only in the UI and cannot be edited directly there. The `idk_library` delete action is irreversible, and `merge` deletes the source entries being merged.

## Version

- Current version: `1.1.0`; Git tag and GitHub Release: [`v1.1.0`](https://github.com/OkulaJu/IDK/releases/tag/v1.1.0).
- Compatibility: verified on DSH `0.4.0-rc.2` (desktop profile) for plugin loading, panel rendering, local data reads, favorites and implicit-collection switch, host tests, and glossary reads/writes; `engines.dsh` is `^0.4.0-rc.2`, supporting `0.4.0-rc.2` and compatible `0.4.x` releases.

## License

This project is licensed under the [MIT License](LICENSE).
