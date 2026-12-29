/**
 * IDK Glossary - Host half.
 *
 * Owns the persistent terminology library (default: $DSH_HOME/idk or ~/.dsh/idk),
 * exposes it through the `idk_library` agent tool and a read-only, authenticated
 * JSON route consumed by the Web panel in client.js.
 */
import { promises as fs } from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { createHash } from 'node:crypto'

export const name = 'idk-glossary'
export const inject = ['tools', 'webServer']

const TOOL_NAME = 'idk_library'
const ROUTE_PATH = '/idk-glossary/library.json'
const LIBRARY_VERSION = 1

const TERM_TEXT_FIELDS = ['term', 'pos', 'definition', 'explain', 'example', 'exampleResult', 'exampleImage', 'tool']
const TERM_LIST_FIELDS = ['aliases', 'related', 'tags']
const PROFILE_DOMAIN_TEXT_FIELDS = ['level', 'descriptionAbility']
const PROFILE_DOMAIN_LIST_FIELDS = ['evidence', 'misconceptions', 'preferences']
const LEVELS = ['novice', 'basic', 'intermediate', 'advanced']
const ACTIONS = ['overview', 'read', 'search', 'write', 'delete', 'log', 'export']
const KINDS = ['domain', 'term', 'flow', 'tool', 'task', 'profile']

/** Resolve the default store directory from DSH_HOME. */
export function defaultStoreDir() {
  const root = process.env.DSH_HOME && process.env.DSH_HOME.trim()
    ? process.env.DSH_HOME.trim()
    : path.join(os.homedir(), '.dsh')
  return path.join(root, 'idk')
}

function expandHome(p) {
  if (p === '~') return os.homedir()
  if (p.startsWith('~/') || p.startsWith('~\\')) return path.join(os.homedir(), p.slice(2))
  return p
}

const nowIso = () => new Date().toISOString()

function text(v, fallback = '') {
  if (v === undefined || v === null) return fallback
  return typeof v === 'string' ? v.trim() : String(v).trim()
}

function textList(v) {
  if (Array.isArray(v)) return v.map(x => text(x)).filter(Boolean)
  if (typeof v === 'string' && v.trim()) return [v.trim()]
  return []
}

function has(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key)
}

function slugPart(s) {
  return String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
}

function shortHash(s) {
  return createHash('sha1').update(String(s)).digest('hex').slice(0, 8)
}

function makeBase(prefix, value) {
  const part = slugPart(value) || shortHash(value)
  return `${prefix}-${part}`
}

function uniqueId(base, existing) {
  const set = new Set(existing)
  if (!set.has(base)) return base
  let n = 2
  while (set.has(`${base}-${n}`)) n += 1
  return `${base}-${n}`
}

function clone(v) {
  return JSON.parse(JSON.stringify(v))
}

function emptyLibrary() {
  const at = nowIso()
  return {
    version: LIBRARY_VERSION,
    createdAt: at,
    updatedAt: at,
    profile: { summary: '', notes: [], domains: {}, updatedAt: null },
    domains: [],
    sessions: [],
  }
}

function normalizeTerm(raw) {
  const at = nowIso()
  return {
    id: text(raw.id) || makeBase('t', text(raw.term)),
    term: text(raw.term),
    aliases: textList(raw.aliases),
    pos: text(raw.pos),
    definition: text(raw.definition),
    explain: text(raw.explain),
    example: text(raw.example),
    exampleResult: text(raw.exampleResult),
    exampleImage: text(raw.exampleImage),
    related: textList(raw.related),
    tags: textList(raw.tags),
    tool: text(raw.tool),
    createdAt: text(raw.createdAt, at),
    updatedAt: text(raw.updatedAt, at),
  }
}

function normalizeFlow(raw) {
  const at = nowIso()
  const steps = Array.isArray(raw.steps) ? raw.steps : []
  return {
    id: text(raw.id) || makeBase('fl', text(raw.title)),
    title: text(raw.title),
    description: text(raw.description),
    steps: steps.map((s, i) => ({
      id: text(s && s.id) || `s-${i + 1}`,
      title: text(s && s.title),
      detail: text(s && (s.detail || s.description)),
      terms: textList(s && s.terms),
      tools: textList(s && s.tools),
    })),
    createdAt: text(raw.createdAt, at),
    updatedAt: text(raw.updatedAt, at),
  }
}

function normalizeExamples(v) {
  if (!Array.isArray(v)) return []
  return v
    .filter(x => x && typeof x === 'object')
    .map(x => ({ title: text(x.title), description: text(x.description), link: text(x.link) }))
    .filter(x => x.title || x.description || x.link)
}

function normalizeTool(raw) {
  const at = nowIso()
  return {
    id: text(raw.id) || makeBase('tl', text(raw.name)),
    name: text(raw.name),
    installed: raw.installed === null || raw.installed === undefined ? null : Boolean(raw.installed),
    summary: text(raw.summary),
    capabilities: textList(raw.capabilities),
    examples: normalizeExamples(raw.examples),
    links: textList(raw.links),
    terms: textList(raw.terms),
    createdAt: text(raw.createdAt, at),
    updatedAt: text(raw.updatedAt, at),
  }
}

function normalizeTask(raw) {
  const at = nowIso()
  return {
    id: text(raw.id) || makeBase('tk', text(raw.title)),
    title: text(raw.title),
    description: text(raw.description),
    tags: textList(raw.tags),
    createdAt: text(raw.createdAt, at),
    updatedAt: text(raw.updatedAt, at),
  }
}

function normalizeDomain(raw) {
  const at = nowIso()
  return {
    id: text(raw.id) || makeBase('domain', text(raw.title)),
    title: text(raw.title),
    kind: raw.kind === 'cross' ? 'cross' : 'domain',
    level: text(raw.level),
    summary: text(raw.summary),
    terms: Array.isArray(raw.terms) ? raw.terms.map(normalizeTerm) : [],
    flows: Array.isArray(raw.flows) ? raw.flows.map(normalizeFlow) : [],
    tools: Array.isArray(raw.tools) ? raw.tools.map(normalizeTool) : [],
    tasks: Array.isArray(raw.tasks) ? raw.tasks.map(normalizeTask) : [],
    createdAt: text(raw.createdAt, at),
    updatedAt: text(raw.updatedAt, at),
  }
}

function normalizeProfile(raw) {
  const profile = raw && typeof raw === 'object' ? raw : {}
  const domains = {}
  if (profile.domains && typeof profile.domains === 'object' && !Array.isArray(profile.domains)) {
    for (const [id, value] of Object.entries(profile.domains)) {
      if (!value || typeof value !== 'object') continue
      domains[id] = {
        level: text(value.level),
        descriptionAbility: text(value.descriptionAbility),
        evidence: textList(value.evidence),
        misconceptions: textList(value.misconceptions),
        preferences: textList(value.preferences),
        updatedAt: text(value.updatedAt) || null,
      }
    }
  }
  return {
    summary: text(profile.summary),
    notes: textList(profile.notes),
    domains,
    updatedAt: text(profile.updatedAt) || null,
  }
}

/** Accept a parsed library.json object and fill in missing containers. */
function normalizeLibrary(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('library.json 不是有效的对象')
  }
  const lib = raw
  lib.version = Number(lib.version) || LIBRARY_VERSION
  lib.createdAt = text(lib.createdAt) || nowIso()
  lib.updatedAt = text(lib.updatedAt) || lib.createdAt
  lib.domains = Array.isArray(lib.domains) ? lib.domains.map(normalizeDomain) : []
  lib.sessions = Array.isArray(lib.sessions)
    ? lib.sessions.filter(s => s && typeof s === 'object').map(s => ({
        id: text(s.id) || makeBase('log', text(s.task)),
        at: text(s.at) || nowIso(),
        task: text(s.task),
        domainIds: textList(s.domainIds),
        userWording: text(s.userWording),
        ambiguities: textList(s.ambiguities),
        assumptions: textList(s.assumptions),
        assessment: s.assessment && typeof s.assessment === 'object' ? clone(s.assessment) : (text(s.assessment) || null),
        outcome: text(s.outcome),
      }))
    : []
  lib.profile = normalizeProfile(lib.profile)
  return lib
}

const STORE_README = `# IDK 术语库

这个目录由 **idk 技能** 与 **DSH 插件 IDK 术语库（\`dsh-idk-glossary\`）** 共同维护，用来长期保存：

- 面向当前任务的术语集（工具、术语、流程、完整任务描述）。
- 用户在各领域的理解水平与描述能力画像。
- 每次使用 idk 技能的任务、模糊点、假设与结果记录。

## 文件

| 文件 | 说明 |
| --- | --- |
| \`library.json\` | 唯一数据源，供 \`idk_library\` 工具和查看面板读写。请勿在未备份的情况下手工改动。 |
| \`glossary.md\` | 自动导出的可读术语集（全领域）。 |
| \`profile.md\` | 自动导出的用户理解与描述能力画像。 |
| \`sessions.md\` | 自动导出的会话记录。 |

## 查看

- 在 DSH 左侧导航中打开 **IDK 术语库** 面板：按领域浏览术语、流程、工具与任务措辞参考。
- 面板只读；内容通过 Agent 调用 \`idk_library\` 工具或直接修改 \`library.json\` 后刷新。

## 备份与迁移

- 备份：复制整个目录（或至少 \`library.json\`）。
- 迁移到别处：在插件配置里设置 \`storeDir\` 指向新目录。

## 注意

- 知识库只保存在本机；查看接口仅本机可访问并要求已登录的 DSH 页面。
- 删除领域或记录不可恢复，只在用户明确要求时执行。
- 数据格式见插件 README 与 idk 技能的 \`references/library-schema.md\`。
`

function escapeMdParagraph(s) {
  return String(s || '').trim()
}

function fmtTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso)
  return `${d.toISOString().slice(0, 16).replace('T', ' ')} UTC`
}

function renderToolsMd(d, lines) {
  if (!d.tools.length) return
  lines.push('### 工具', '')
  for (const tool of d.tools) {
    lines.push(`#### ${tool.name}${tool.installed === true ? '（当前环境可用）' : tool.installed === false ? '（当前环境未安装）' : '（可用性待核实）'}`, '')
    if (tool.summary) lines.push(escapeMdParagraph(tool.summary), '')
    if (tool.capabilities.length) {
      lines.push('**能做什么**', '')
      for (const c of tool.capabilities) lines.push(`- ${c}`)
      lines.push('')
    }
    if (tool.examples.length) {
      lines.push('**示例**', '')
      for (const ex of tool.examples) {
        const head = [ex.title, ex.description].filter(Boolean).join(' — ')
        lines.push(`- ${head}${ex.link ? `（${ex.link}）` : ''}`)
      }
      lines.push('')
    }
    if (tool.links.length) {
      lines.push(`**链接**：${tool.links.join(' · ')}`, '')
    }
    if (tool.terms.length) {
      lines.push(`**相关术语**：${tool.terms.join('、')}`, '')
    }
  }
}

function renderTermsMd(d, lines) {
  if (!d.terms.length) return
  lines.push('### 术语', '')
  d.terms.forEach((t, i) => {
    const head = [`${i + 1}. **${t.term}**`]
    if (t.pos) head.push(`（${t.pos}）`)
    if (t.aliases.length) head.push(` 别名/原文：${t.aliases.join(' / ')}`)
    lines.push(head.join(''), '')
    if (t.definition) lines.push(`   - **定义**：${t.definition}`)
    if (t.explain) lines.push(`   - **通俗解释**：${t.explain}`)
    if (t.example) lines.push(`   - **例句**：${t.example}`)
    if (t.exampleResult) lines.push(`   - **例句结果**：${t.exampleResult}`)
    if (t.exampleImage) lines.push(`   - **图示**：${t.exampleImage}`)
    if (t.related.length) lines.push(`   - **相关术语**：${t.related.join('、')}`)
    if (t.tool) lines.push(`   - **相关工具**：${t.tool}`)
    if (t.tags.length) lines.push(`   - **标签**：${t.tags.join('、')}`)
    lines.push('')
  })
}

function renderFlowsMd(d, lines) {
  if (!d.flows.length) return
  lines.push('### 流程', '')
  for (const flow of d.flows) {
    lines.push(`#### ${flow.title}`, '')
    if (flow.description) lines.push(escapeMdParagraph(flow.description), '')
    flow.steps.forEach((step, i) => {
      const extra = []
      if (step.terms.length) extra.push(`涉及术语：${step.terms.join('、')}`)
      if (step.tools.length) extra.push(`工具：${step.tools.join('、')}`)
      lines.push(`${i + 1}. **${step.title}**${step.detail ? ` — ${step.detail}` : ''}${extra.length ? `（${extra.join('；')}）` : ''}`)
    })
    lines.push('')
  }
}

function renderTasksMd(d, lines) {
  if (!d.tasks.length) return
  lines.push('### 完整任务描述（措辞参考）', '')
  for (const task of d.tasks) {
    lines.push(`#### ${task.title}`, '')
    lines.push(task.description, '')
    if (task.tags.length) lines.push(`*标签：${task.tags.join('、')}*`, '')
  }
}

function renderGlossary(lib) {
  const lines = ['# IDK 术语库', '']
  lines.push(`> 最后更新：${fmtTime(lib.updatedAt)}。由 idk 技能整理，可在 DSH 的「IDK 术语库」面板中浏览。`, '')
  if (!lib.domains.length) {
    lines.push('_术语库还是空的。_', '')
    return lines.join('\n') + '\n'
  }
  lines.push('## 目录', '')
  for (const d of lib.domains) {
    lines.push(`- ${d.title}${d.kind === 'cross' ? '（跨领域协作）' : ''} — ${d.terms.length} 个术语 / ${d.flows.length} 个流程 / ${d.tools.length} 个工具 / ${d.tasks.length} 条任务措辞`)
  }
  lines.push('')
  for (const d of lib.domains) {
    lines.push('---', '')
    lines.push(`## ${d.title}${d.kind === 'cross' ? '（跨领域协作）' : ''}`, '')
    if (d.summary) lines.push(escapeMdParagraph(d.summary), '')
    if (d.level) lines.push(`> 建议讲解深浅：${d.level}`, '')
    renderFlowsMd(d, lines)
    renderTermsMd(d, lines)
    renderToolsMd(d, lines)
    renderTasksMd(d, lines)
  }
  return lines.join('\n') + '\n'
}

function renderProfile(lib) {
  const lines = ['# 用户理解与描述能力画像', '']
  lines.push('> 仅用于调整讲解深浅与协作方式，不对外展示。最后更新：' + (fmtTime(lib.profile.updatedAt) || '尚未记录') + '。', '')
  lines.push('## 总评', '')
  lines.push(lib.profile.summary || '_尚未记录总评。_', '')
  if (lib.profile.notes.length) {
    lines.push('## 备注', '')
    for (const n of lib.profile.notes) lines.push(`- ${n}`)
    lines.push('')
  }
  lines.push('## 分领域评估', '')
  const entries = Object.entries(lib.profile.domains)
  if (!entries.length) lines.push('_尚未记录分领域评估。_', '')
  for (const [id, a] of entries) {
    const domain = lib.domains.find(d => d.id === id)
    lines.push(`### ${domain ? domain.title : id}${domain ? `（${id}）` : ''}`, '')
    lines.push(`- **当前理解水平**：${a.level || '未评估'}`)
    lines.push(`- **描述能力**：${a.descriptionAbility || '未记录'}`)
    if (a.evidence.length) lines.push(`- **观察依据**：${a.evidence.join('；')}`)
    if (a.misconceptions.length) lines.push(`- **可能的误解 / 待验证**：${a.misconceptions.join('；')}`)
    if (a.preferences.length) lines.push(`- **表达偏好**：${a.preferences.join('；')}`)
    lines.push('')
  }
  return lines.join('\n') + '\n'
}

function renderSessions(lib) {
  const lines = ['# IDK 会话记录', '']
  if (!lib.sessions.length) {
    lines.push('_尚未记录。_', '')
    return lines.join('\n') + '\n'
  }
  for (const s of [...lib.sessions].reverse()) {
    lines.push(`## ${fmtTime(s.at)} — ${s.task || '未命名任务'}`, '')
    if (s.domainIds.length) lines.push(`- **相关领域**：${s.domainIds.join('、')}`)
    if (s.userWording) lines.push(`- **用户原话/措辞**：${s.userWording}`)
    if (s.ambiguities.length) lines.push(`- **当时的模糊点**：${s.ambiguities.join('；')}`)
    if (s.assumptions.length) lines.push(`- **采用的假设**：${s.assumptions.join('；')}`)
    if (s.assessment) lines.push(`- **本轮评估**：${typeof s.assessment === 'string' ? s.assessment : JSON.stringify(s.assessment)}`)
    if (s.outcome) lines.push(`- **结果/后续**：${s.outcome}`)
    lines.push('')
  }
  return lines.join('\n') + '\n'
}

/** Create a store bound to one directory. All mutating operations are serialized. */
export function createStore(storeDir) {
  const dir = path.resolve(storeDir)
  const file = path.join(dir, 'library.json')
  let tail = Promise.resolve()

  function serialize(fn) {
    const run = tail.then(fn, fn)
    tail = run.then(() => undefined, () => undefined)
    return run
  }

  const filePaths = () => ({
    storeDir: dir,
    library: file,
    glossary: path.join(dir, 'glossary.md'),
    profile: path.join(dir, 'profile.md'),
    sessions: path.join(dir, 'sessions.md'),
    readme: path.join(dir, 'README.md'),
  })

  async function writeAt(lib) {
    await fs.mkdir(dir, { recursive: true })
    const tmp = `${file}.${process.pid}.${Date.now()}.tmp`
    await fs.writeFile(tmp, JSON.stringify(lib, null, 2), 'utf8')
    try {
      await fs.rename(tmp, file)
    } catch (err) {
      await fs.rm(tmp, { force: true }).catch(() => {})
      throw new Error(`写入术语库失败：${err.message}（${file}）`)
    }
  }

  async function writeDocs(lib) {
    await fs.mkdir(dir, { recursive: true })
    await fs.writeFile(path.join(dir, 'glossary.md'), renderGlossary(lib), 'utf8')
    await fs.writeFile(path.join(dir, 'profile.md'), renderProfile(lib), 'utf8')
    await fs.writeFile(path.join(dir, 'sessions.md'), renderSessions(lib), 'utf8')
    await fs.writeFile(path.join(dir, 'README.md'), STORE_README, 'utf8')
  }

  async function load() {
    await fs.mkdir(dir, { recursive: true })
    let raw
    try {
      raw = await fs.readFile(file, 'utf8')
    } catch (err) {
      if (err.code !== 'ENOENT') throw err
      const lib = emptyLibrary()
      await writeAt(lib)
      await writeDocs(lib)
      return lib
    }
    if (!raw.trim()) {
      throw new Error(`无法读取术语库：${file} 是空文件。请恢复备份或删除该文件后重试；工具不会覆盖损坏的文件。`)
    }
    let parsed
    try {
      parsed = JSON.parse(raw)
    } catch (err) {
      throw new Error(`无法解析术语库文件 ${file}：${err.message}。请修复或恢复备份后重试；工具不会覆盖损坏的文件。`)
    }
    return normalizeLibrary(parsed)
  }

  function findDomain(lib, ref) {
    const key = text(ref).toLowerCase()
    if (!key) return undefined
    return lib.domains.find(d => d.id.toLowerCase() === key) || lib.domains.find(d => d.title.toLowerCase() === key)
  }

  function ensureDomain(lib, ref, at) {
    if (!text(ref)) throw new Error('这个操作需要 domain（领域 id 或标题）')
    const found = findDomain(lib, ref)
    if (found) return { domain: found, created: false }
    const title = text(ref)
    const id = uniqueId(makeBase('domain', title), lib.domains.map(d => d.id))
    const domain = normalizeDomain({ id, title, createdAt: at, updatedAt: at })
    lib.domains.push(domain)
    return { domain, created: true }
  }

  function upsertDomain(lib, data, ref, at) {
    if (!data || typeof data !== 'object') throw new Error('kind=domain 需要 data 对象')
    const title = text(data.title) || text(ref)
    const wanted = text(data.id) || text(ref) || title
    let domain = findDomain(lib, wanted) || (title && findDomain(lib, title))
    let created = false
    if (!domain) {
      if (!title) throw new Error('新建领域需要 data.title（领域标题）')
      const base = slugPart(text(data.id) || title) || `domain-${shortHash(title)}`
      const id = uniqueId(base, lib.domains.map(d => d.id))
      domain = normalizeDomain({ id, title, createdAt: at, updatedAt: at })
      lib.domains.push(domain)
      created = true
    }
    if (has(data, 'title') && text(data.title)) {
      const next = text(data.title)
      const clash = lib.domains.find(d => d !== domain && d.title.toLowerCase() === next.toLowerCase())
      if (clash) throw new Error(`领域标题「${next}」已被 ${clash.id} 使用`)
      domain.title = next
    }
    if (has(data, 'summary')) domain.summary = text(data.summary)
    if (has(data, 'level')) domain.level = text(data.level)
    if (has(data, 'kind')) {
      if (data.kind !== 'domain' && data.kind !== 'cross') throw new Error('领域 kind 只能是 "domain" 或 "cross"')
      domain.kind = data.kind
    }
    domain.updatedAt = at
    return { domain, created }
  }

  function upsertTerm(domain, data, at) {
    if (!data || typeof data !== 'object') throw new Error('写入术语需要 data 对象')
    const givenTerm = has(data, 'term') ? text(data.term) : ''
    let item
    if (has(data, 'id') && text(data.id)) item = domain.terms.find(t => t.id === text(data.id))
    if (!item && givenTerm) {
      const key = givenTerm.toLowerCase()
      item = domain.terms.find(t => t.term.toLowerCase() === key || t.aliases.some(a => a.toLowerCase() === key))
    }
    let created = false
    if (!item) {
      if (!givenTerm) throw new Error('新建术语需要 data.term')
      if (!text(data.definition) && !text(data.explain)) throw new Error(`新建术语「${givenTerm}」需要 data.definition 或 data.explain`)
      item = normalizeTerm({ id: uniqueId(makeBase('t', givenTerm), domain.terms.map(t => t.id)), term: givenTerm, createdAt: at, updatedAt: at })
      domain.terms.push(item)
      created = true
    }
    for (const k of TERM_TEXT_FIELDS) if (has(data, k)) item[k] = text(data[k])
    for (const k of TERM_LIST_FIELDS) if (has(data, k)) item[k] = textList(data[k])
    if (!item.term) throw new Error('术语的 term 不能为空')
    item.updatedAt = at
    return { item, created }
  }

  function upsertFlow(domain, data, at) {
    if (!data || typeof data !== 'object') throw new Error('写入流程需要 data 对象')
    const givenTitle = has(data, 'title') ? text(data.title) : ''
    let item
    if (has(data, 'id') && text(data.id)) item = domain.flows.find(f => f.id === text(data.id))
    if (!item && givenTitle) item = domain.flows.find(f => f.title.toLowerCase() === givenTitle.toLowerCase())
    let created = false
    if (!item) {
      if (!givenTitle) throw new Error('新建流程需要 data.title')
      item = normalizeFlow({ id: uniqueId(makeBase('fl', givenTitle), domain.flows.map(f => f.id)), title: givenTitle, createdAt: at, updatedAt: at })
      domain.flows.push(item)
      created = true
    }
    if (has(data, 'title')) {
      if (!text(data.title)) throw new Error('流程的 title 不能为空')
      item.title = text(data.title)
    }
    if (has(data, 'description')) item.description = text(data.description)
    if (has(data, 'steps')) {
      if (!Array.isArray(data.steps)) throw new Error('流程的 data.steps 必须是步骤数组')
      const ids = new Set()
      item.steps = data.steps.map((step, i) => {
        if (!step || typeof step !== 'object') throw new Error(`流程第 ${i + 1} 步必须是对象`)
        const stepTitle = text(step.title)
        if (!stepTitle) throw new Error(`流程第 ${i + 1} 步缺少 title`)
        let id = text(step.id) || (item.steps[i] && item.steps[i].id) || `s-${i + 1}`
        while (ids.has(id)) id = `${id}-${i + 1}`
        ids.add(id)
        return {
          id,
          title: stepTitle,
          detail: text(step.detail || step.description),
          terms: textList(step.terms),
          tools: textList(step.tools),
        }
      })
    }
    item.updatedAt = at
    return { item, created }
  }

  function upsertTool(domain, data, at) {
    if (!data || typeof data !== 'object') throw new Error('写入工具需要 data 对象')
    const givenName = has(data, 'name') ? text(data.name) : ''
    let item
    if (has(data, 'id') && text(data.id)) item = domain.tools.find(t => t.id === text(data.id))
    if (!item && givenName) item = domain.tools.find(t => t.name.toLowerCase() === givenName.toLowerCase())
    let created = false
    if (!item) {
      if (!givenName) throw new Error('新建工具需要 data.name')
      item = normalizeTool({ id: uniqueId(makeBase('tl', givenName), domain.tools.map(t => t.id)), name: givenName, createdAt: at, updatedAt: at })
      domain.tools.push(item)
      created = true
    }
    if (has(data, 'name')) {
      if (!text(data.name)) throw new Error('工具的 name 不能为空')
      item.name = text(data.name)
    }
    if (has(data, 'installed')) {
      if (data.installed === null) item.installed = null
      else if (typeof data.installed === 'boolean') item.installed = data.installed
      else throw new Error('installed 只能是 true、false 或 null（待核实）')
    }
    if (has(data, 'summary')) item.summary = text(data.summary)
    if (has(data, 'capabilities')) item.capabilities = textList(data.capabilities)
    if (has(data, 'examples')) item.examples = normalizeExamples(data.examples)
    if (has(data, 'links')) item.links = textList(data.links)
    if (has(data, 'terms')) item.terms = textList(data.terms)
    item.updatedAt = at
    return { item, created }
  }

  function upsertTask(domain, data, at) {
    if (!data || typeof data !== 'object') throw new Error('写入任务措辞需要 data 对象')
    const givenTitle = has(data, 'title') ? text(data.title) : ''
    let item
    if (has(data, 'id') && text(data.id)) item = domain.tasks.find(t => t.id === text(data.id))
    if (!item && givenTitle) item = domain.tasks.find(t => t.title.toLowerCase() === givenTitle.toLowerCase())
    let created = false
    if (!item) {
      if (!givenTitle) throw new Error('新建任务措辞需要 data.title')
      if (!text(data.description)) throw new Error(`新建任务措辞「${givenTitle}」需要 data.description（完整描述文本）`)
      item = normalizeTask({ id: uniqueId(makeBase('tk', givenTitle), domain.tasks.map(t => t.id)), title: givenTitle, createdAt: at, updatedAt: at })
      domain.tasks.push(item)
      created = true
    }
    if (has(data, 'title')) {
      if (!text(data.title)) throw new Error('任务措辞的 title 不能为空')
      item.title = text(data.title)
    }
    if (has(data, 'description')) item.description = text(data.description)
    if (has(data, 'tags')) item.tags = textList(data.tags)
    item.updatedAt = at
    return { item, created }
  }

  function upsertProfileDomain(lib, ref, data, at) {
    const domain = findDomain(lib, ref)
    if (!domain) throw new Error(`未找到领域 ${ref}；请先 write kind=domain 创建领域再记录画像`)
    const existed = Boolean(lib.profile.domains[domain.id])
    const existing = lib.profile.domains[domain.id] || { level: '', descriptionAbility: '', evidence: [], misconceptions: [], preferences: [], updatedAt: null }
    for (const k of PROFILE_DOMAIN_TEXT_FIELDS) if (has(data, k)) existing[k] = text(data[k])
    for (const k of PROFILE_DOMAIN_LIST_FIELDS) if (has(data, k)) existing[k] = textList(data[k])
    if (existing.level && !LEVELS.includes(existing.level)) {
      throw new Error(`画像 level 只能是 ${LEVELS.join(' / ')}（或留空）`)
    }
    existing.updatedAt = at
    lib.profile.domains[domain.id] = existing
    lib.profile.updatedAt = at
    return { domainId: domain.id, created: !existed }
  }

  function upsertProfileOverall(lib, data, at) {
    if (has(data, 'summary')) lib.profile.summary = text(data.summary)
    if (has(data, 'notes')) lib.profile.notes = textList(data.notes)
    lib.profile.updatedAt = at
    return { created: false }
  }

  function overview(lib) {
    const counts = { domains: lib.domains.length, terms: 0, flows: 0, tools: 0, tasks: 0, sessions: lib.sessions.length }
    for (const d of lib.domains) {
      counts.terms += d.terms.length
      counts.flows += d.flows.length
      counts.tools += d.tools.length
      counts.tasks += d.tasks.length
    }
    return {
      ok: true,
      summary: `术语库现状：${counts.domains} 个领域 / ${counts.terms} 个术语 / ${counts.flows} 个流程 / ${counts.tools} 个工具 / ${counts.tasks} 条任务措辞 / ${counts.sessions} 条会话记录。`,
      updatedAt: lib.updatedAt,
      counts,
      domains: lib.domains.map(d => ({
        id: d.id,
        title: d.title,
        kind: d.kind,
        level: d.level,
        summary: d.summary,
        counts: { terms: d.terms.length, flows: d.flows.length, tools: d.tools.length, tasks: d.tasks.length },
      })),
      profile: {
        summary: lib.profile.summary,
        notes: lib.profile.notes,
        assessedDomains: Object.keys(lib.profile.domains),
        updatedAt: lib.profile.updatedAt,
      },
      files: filePaths(),
    }
  }

  function search(lib, query) {
    const q = text(query).toLowerCase()
    if (!q) throw new Error('search 需要 query')
    const hits = []
    const push = (domain, kind, id, title, chunks) => {
      const prepared = chunks
        .filter(c => c && typeof c.text === 'string' && c.text.trim() !== '')
        .map(c => ({ label: c.label || '', text: c.text, isTitle: Boolean(c.isTitle) }))
      let matched = null
      for (const chunk of prepared) {
        const at = chunk.text.toLowerCase().indexOf(q)
        if (at >= 0) { matched = { chunk, at }; break }
      }
      if (!matched) return
      let snippet = ''
      if (matched.chunk.isTitle) {
        const other = prepared.find(c => !c.isTitle)
        if (other) {
          const flat = other.text.replace(/\s+/g, ' ')
          snippet = (other.label ? other.label + '：' : '') + flat.slice(0, 110) + (flat.length > 110 ? '…' : '')
        }
      } else {
        const body = matched.chunk.text
        const start = Math.max(0, matched.at - 30)
        const end = Math.min(body.length, matched.at + q.length + 70)
        snippet = (matched.chunk.label ? matched.chunk.label + '：' : '')
          + (start > 0 ? '…' : '') + body.slice(start, end).replace(/\s+/g, ' ') + (end < body.length ? '…' : '')
      }
      hits.push({
        domainId: domain.id,
        domainTitle: domain.title,
        kind,
        id,
        title,
        snippet,
      })
    }
    const titleChunk = title => ({ text: title, isTitle: true })
    for (const d of lib.domains) {
      for (const t of d.terms) {
        push(d, 'term', t.id, t.term, [
          titleChunk(t.term),
          ...t.aliases.map(a => ({ label: '别名', text: a })),
          t.definition ? { label: '定义', text: t.definition } : null,
          t.explain ? { label: '通俗解释', text: t.explain } : null,
          t.example ? { label: '例句', text: t.example } : null,
          t.exampleResult ? { label: '例句结果', text: t.exampleResult } : null,
          ...t.tags.map(tag => ({ label: '标签', text: tag })),
          t.tool ? { label: '工具', text: t.tool } : null,
        ].filter(Boolean))
      }
      for (const f of d.flows) {
        push(d, 'flow', f.id, f.title, [
          titleChunk(f.title),
          f.description ? { text: f.description } : null,
          ...f.steps.map((s, i) => ({ label: `步骤 ${i + 1}`, text: [s.title, s.detail, ...s.terms, ...s.tools].filter(Boolean).join(' · ') })),
        ].filter(Boolean))
      }
      for (const tl of d.tools) {
        push(d, 'tool', tl.id, tl.name, [
          titleChunk(tl.name),
          tl.summary ? { text: tl.summary } : null,
          tl.capabilities.length ? { label: '能力', text: tl.capabilities.join('；') } : null,
          tl.examples.length ? { label: '示例', text: tl.examples.map(e => [e.title, e.description, e.link].filter(Boolean).join(' — ')).join('；') } : null,
          tl.links.length ? { label: '链接', text: tl.links.join(' ') } : null,
          tl.terms.length ? { label: '相关术语', text: tl.terms.join('、') } : null,
        ].filter(Boolean))
      }
      for (const tk of d.tasks) {
        push(d, 'task', tk.id, tk.title, [
          titleChunk(tk.title),
          tk.description ? { text: tk.description } : null,
          tk.tags.length ? { label: '标签', text: tk.tags.map(x => '#' + x).join(' ') } : null,
        ].filter(Boolean))
      }
    }
    const limited = hits.slice(0, 40)
    return {
      ok: true,
      summary: `搜索「${text(query)}」命中 ${hits.length} 条${hits.length > limited.length ? `，仅返回前 ${limited.length} 条` : ''}。`,
      query: text(query),
      total: hits.length,
      truncated: hits.length > limited.length,
      hits: limited,
    }
  }

  function normalizeSessionRecord(data, at) {
    if (!data || typeof data !== 'object') throw new Error('log 需要 data 对象')
    const task = text(data.task)
    if (!task) throw new Error('log 需要 data.task 描述本次任务')
    return {
      id: `log-${Date.now().toString(36)}-${shortHash(JSON.stringify(data) + Math.random())}`,
      at,
      task,
      domainIds: textList(data.domainIds || data.domains),
      userWording: text(data.userWording),
      ambiguities: textList(data.ambiguities),
      assumptions: textList(data.assumptions),
      assessment: data.assessment && typeof data.assessment === 'object' ? clone(data.assessment) : (text(data.assessment) || null),
      outcome: text(data.outcome),
    }
  }

  async function apply(args) {
    if (!args || typeof args !== 'object') throw new Error('参数必须是对象')
    const action = text(args.action)
    if (!ACTIONS.includes(action)) throw new Error(`未知 action「${action}」，可用：${ACTIONS.join(' / ')}`)
    return serialize(async () => {
      const lib = await load()
      const at = nowIso()

      if (action === 'overview') return overview(lib)

      if (action === 'read') {
        const domainRef = text(args.domain)
        if (!domainRef) {
          return {
            ok: true,
            summary: '未指定 domain：返回用户画像与会话记录。要读领域内容请提供 domain。',
            profile: lib.profile,
            sessions: [...lib.sessions].reverse(),
            files: filePaths(),
          }
        }
        const domain = findDomain(lib, domainRef)
        if (!domain) throw new Error(`未找到领域「${domainRef}」。先用 overview 查看已有领域，或 write kind=domain 创建。`)
        const q = text(args.query).toLowerCase()
        const match = (...parts) => !q || parts.join(' ').toLowerCase().includes(q)
        const out = clone(domain)
        if (q) {
          out.terms = out.terms.filter(t => match(t.term, ...t.aliases, t.definition, t.explain, t.example, t.exampleResult, ...t.tags, t.tool))
          out.flows = out.flows.filter(f => match(f.title, f.description, ...f.steps.flatMap(s => [s.title, s.detail, ...s.terms, ...s.tools])))
          out.tools = out.tools.filter(tl => match(tl.name, tl.summary, ...tl.capabilities, ...tl.examples.flatMap(e => [e.title, e.description]), ...tl.terms))
          out.tasks = out.tasks.filter(tk => match(tk.title, tk.description, ...tk.tags))
        }
        return {
          ok: true,
          summary: `领域「${domain.title}」：${out.terms.length} 个术语 / ${out.flows.length} 个流程 / ${out.tools.length} 个工具 / ${out.tasks.length} 条任务措辞。`,
          domain: out,
          profile: lib.profile.domains[domain.id] || null,
        }
      }

      if (action === 'search') return search(lib, args.query)

      if (action === 'export') {
        await writeDocs(lib)
        return { ok: true, summary: '已重新导出 glossary.md、profile.md、sessions.md。', files: filePaths() }
      }

      if (action === 'log') {
        const record = normalizeSessionRecord(args.data, at)
        lib.sessions.push(record)
        lib.updatedAt = at
        await writeAt(lib)
        await writeDocs(lib)
        return { ok: true, summary: `已记录本次会话评估（共 ${lib.sessions.length} 条）。`, session: record, files: filePaths() }
      }

      if (action === 'delete') {
        const kind = text(args.kind)
        if (!KINDS.includes(kind) || kind === 'profile') throw new Error('delete 的 kind 必须是 domain / term / flow / tool / task')
        const domainRef = text(args.domain)
        const targetId = text(args.id)
        if (kind === 'domain') {
          const domain = findDomain(lib, targetId || domainRef)
          if (!domain) throw new Error(`未找到领域「${targetId || domainRef}」`)
          lib.domains = lib.domains.filter(d => d !== domain)
          delete lib.profile.domains[domain.id]
          lib.updatedAt = at
          await writeAt(lib)
          await writeDocs(lib)
          return { ok: true, summary: `已删除领域「${domain.title}」（${domain.id}）及其画像记录。`, removed: { kind, id: domain.id, title: domain.title } }
        }
        if (!domainRef) throw new Error(`删除 ${kind} 需要 domain`)
        if (!targetId) throw new Error(`删除 ${kind} 需要 id`)
        const domain = findDomain(lib, domainRef)
        if (!domain) throw new Error(`未找到领域「${domainRef}」`)
        const bucket = { term: 'terms', flow: 'flows', tool: 'tools', task: 'tasks' }[kind]
        const item = domain[bucket].find(x => x.id === targetId)
        if (!item) throw new Error(`领域「${domain.title}」中没有 ${kind} id=${targetId}`)
        domain[bucket] = domain[bucket].filter(x => x !== item)
        domain.updatedAt = at
        lib.updatedAt = at
        await writeAt(lib)
        await writeDocs(lib)
        return { ok: true, summary: `已从领域「${domain.title}」删除 ${kind}：${item.term || item.title || item.name || item.id}。`, removed: { kind, id: item.id, domainId: domain.id } }
      }

      if (action === 'write') {
        const kind = text(args.kind)
        if (!KINDS.includes(kind)) throw new Error(`write 需要 kind：${KINDS.join(' / ')}`)
        const domainRef = text(args.domain)
        const items = Array.isArray(args.items) && args.items.length
          ? args.items
          : (args.data && typeof args.data === 'object' && !Array.isArray(args.data) ? [args.data] : [])
        if (!items.length) throw new Error('write 需要 data（对象）或 items（对象数组）')
        const results = []
        let autoCreatedDomain = null
        let ensured = null
        if (kind === 'domain') {
          for (const data of items) {
            const { domain, created } = upsertDomain(lib, data, domainRef, at)
            results.push({ kind: 'domain', id: domain.id, title: domain.title, created })
          }
        } else if (kind === 'profile') {
          for (const data of items) {
            if (!data || typeof data !== 'object') throw new Error('kind=profile 的 data 必须是对象')
            if (domainRef) {
              const domain = findDomain(lib, domainRef)
              if (!domain) throw new Error(`未找到领域「${domainRef}」；请先创建领域再记录画像`)
              upsertProfileDomain(lib, domainRef, data, at)
              results.push({ kind: 'profile', domainId: domain.id, id: domain.id, created: false })
            } else {
              upsertProfileOverall(lib, data, at)
              results.push({ kind: 'profile', scope: 'overall', created: false })
            }
          }
        } else {
          if (!domainRef) throw new Error(`write kind=${kind} 需要 domain（领域 id 或标题；缺失领域会自动创建）`)
          ensured = ensureDomain(lib, domainRef, at)
          if (ensured.created) autoCreatedDomain = { id: ensured.domain.id, title: ensured.domain.title }
          for (const data of items) {
            let out
            if (kind === 'term') out = upsertTerm(ensured.domain, data, at)
            else if (kind === 'flow') out = upsertFlow(ensured.domain, data, at)
            else if (kind === 'tool') out = upsertTool(ensured.domain, data, at)
            else out = upsertTask(ensured.domain, data, at)
            results.push({ kind, id: out.item.id, created: out.created, domainId: ensured.domain.id })
          }
          ensured.domain.updatedAt = at
        }
        lib.updatedAt = at
        await writeAt(lib)
        await writeDocs(lib)
        return {
          ok: true,
          summary: `已保存 ${results.length} 条 ${kind} 记录。` + (autoCreatedDomain ? `（自动创建领域 ${autoCreatedDomain.id}）` : ''),
          results,
          ...(autoCreatedDomain ? { autoCreatedDomain } : {}),
          files: filePaths(),
        }
      }

      throw new Error(`未处理的 action：${action}`)
    })
  }

  return {
    dir,
    files: filePaths,
    /** Create the store directory, library.json and Markdown exports when missing. */
    init() {
      return serialize(async () => {
        const lib = await load()
        await writeDocs(lib)
        return overview(lib)
      })
    },
    apply,
    /** Full snapshot for the read-only Web panel. */
    snapshot() {
      return serialize(async () => {
        const lib = await load()
        return { ok: true, storeDir: dir, generatedAt: nowIso(), library: lib }
      })
    },
  }
}

function buildTool(store) {
  const parameters = {
    type: 'object',
    additionalProperties: false,
    required: ['action'],
    properties: {
      action: {
        type: 'string',
        enum: ACTIONS,
        description: 'overview 看现状；read 读一个领域（可加 query 过滤，省略 domain 则读画像与会话）；search 全局搜索；write 写入或更新；delete 按 id 删除；log 追加会话记录与评估；export 重新导出 Markdown。',
      },
      domain: {
        type: 'string',
        description: '领域 id 或标题。write kind=term/flow/tool/task 时需要，缺失的领域会被自动创建；write kind=profile 且带 domain 时更新该领域画像，不带则更新总评/备注；delete domain 时可代替 id。',
      },
      kind: {
        type: 'string',
        enum: KINDS,
        description: 'write/delete 的记录类型。term/flow/tool/task 按 id 或名称匹配则更新，否则新建。',
      },
      data: {
        type: 'object',
        description: 'write 的字段对象，或 log 的记录对象。字段：domain{id,title,summary,level,kind}；term{id,term,aliases,pos,definition,explain,example,exampleResult,exampleImage,related,tags,tool}；flow{id,title,description,steps[{id,title,detail,terms,tools}]}；tool{id,name,installed,summary,capabilities,examples[{title,description,link}],links,terms}；task{id,title,description,tags}；profile 带 domain 时{level,descriptionAbility,evidence,misconceptions,preferences}，不带 domain 时{summary,notes}；log 至少{task}，可选 domainIds、userWording、ambiguities、assumptions、assessment、outcome。',
      },
      items: {
        type: 'array',
        items: { type: 'object' },
        description: 'write 的批量写入（每项规则同 data）；与 data 二选一，整批要么全部生效要么全部不生效。',
      },
      query: {
        type: 'string',
        description: 'search 的搜索词（必填）；read 时可选，用于过滤该领域的记录。',
      },
      id: {
        type: 'string',
        description: 'delete 的记录 id（domain/term/flow/tool/task）；delete 必填之一。',
      },
    },
  }
  return {
    name: TOOL_NAME,
    host: 'independent',
    description: 'IDK 术语库（本机 ~/.dsh/idk 或 $DSH_HOME/idk）：读写领域术语、流程、工具、任务措辞参考、用户画像和会话评估，并导出 Markdown。先用 overview / search 了解现状，再 read 具体领域；write 需要 kind，并按 id 或名称更新已有项、否则新建；items 可批量写同类项。write、delete、log、export 会重写 glossary.md、profile.md、sessions.md。delete 不可恢复，只在用户明确要求时使用；不要编造术语或工具链接，未核实的工具用 installed:null 标注。',
    parameters,
    output: {
      schema: { type: 'object' },
      render(_args, value) {
        return [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }]
      },
    },
    async execute(args) {
      return store.apply(args)
    },
    presentCall(args) {
      const action = args && typeof args === 'object' ? text(args.action) : ''
      const read = action === 'overview' || action === 'read' || action === 'search' || action === 'export'
      return {
        card: 'generic',
        title: `IDK 术语库 · ${action || '操作'}`,
        kind: read ? 'read' : 'edit',
        rawInput: args,
      }
    },
  }
}

/** Cordis plugin entry. */
export async function apply(ctx, config = {}) {
  const configured = config && typeof config === 'object' ? text(config.storeDir) : ''
  const store = createStore(configured ? path.resolve(expandHome(configured)) : defaultStoreDir())
  await store.init()

  const registeredTool = ctx.effect(() => ctx.tools.register(buildTool(store)), 'idk-glossary: tool')
  const registeredRoute = ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE_PATH,
    auth: 'required',
    async resource() {
      try {
        const snapshot = await store.snapshot()
        return new Response(JSON.stringify(snapshot), {
          status: 200,
          headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
        })
      } catch (err) {
        const message = err && err.message ? err.message : String(err)
        return new Response(JSON.stringify({ ok: false, error: message }), {
          status: 500,
          headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
        })
      }
    },
  }), 'idk-glossary: route')

  return () => {
    if (typeof registeredTool === 'function') registeredTool()
    if (typeof registeredRoute === 'function') registeredRoute()
  }
}

/** Exported for tests and tooling. */
export const internals = { buildTool, renderGlossary, renderProfile, renderSessions, normalizeLibrary, ROUTE_PATH, TOOL_NAME }
