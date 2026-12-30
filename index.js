/**
 * IDK Glossary - Host half (schema v2).
 *
 * Storage is one normalized library.json:
 *   domains / terms / tools / flows / tasks are top-level maps keyed by id;
 *   records reference each other by id (or by name on write, resolved to ids);
 *   flows and tasks link to several foundational domains through domainIds;
 *   favorites are {kind, id} pairs; profile and sessions stay attached to the library.
 *
 * The plugin exposes:
 *   - the `idk_library` agent tool (idk_library),
 *   - a read-only snapshot route for the Web panel,
 *   - a POST route for favorite toggles,
 *   - a per-turn implicit "idk collection" skill injection, controlled by the panel's
 *     persistent switch (config implicitCollection supplies the default).
 */
import { promises as fs } from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { createHash, randomUUID } from 'node:crypto'

export const name = 'idk-glossary'
export const inject = ['tools', 'webServer']

const TOOL_NAME = 'idk_library'
const ROUTE_PATH = '/idk-glossary/library.json'
const FAVORITE_PATH = '/idk-glossary/favorite'
const SETTINGS_PATH = '/idk-glossary/settings'
const SCHEMA_VERSION = 2
const LEVELS = ['novice', 'basic', 'intermediate', 'advanced']
const ACTIONS = ['overview', 'read', 'search', 'write', 'delete', 'merge', 'favorite', 'unfavorite', 'log', 'export']
const KINDS = ['domain', 'term', 'tool', 'flow', 'task', 'profile']
const FAVORITE_KINDS = ['term', 'tool', 'flow', 'task']
const TERM_TEXT_FIELDS = ['term', 'pos', 'definition', 'explain', 'example', 'exampleResult', 'exampleImage']
const TERM_LIST_FIELDS = ['aliases', 'tags']
const PROFILE_TEXT_FIELDS = ['level', 'descriptionAbility']
const PROFILE_LIST_FIELDS = ['evidence', 'misconceptions', 'preferences']

// ---------------------------------------------------------------------------
// small utilities
// ---------------------------------------------------------------------------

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

function unique(list) {
  return [...new Set(list)]
}

function has(obj, key) {
  return Object.prototype.hasOwnProperty.call(obj, key)
}

function isObj(v) {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v)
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
  const set = existing instanceof Set ? existing : new Set(existing)
  if (!set.has(base)) return base
  let n = 2
  while (set.has(`${base}-${n}`)) n += 1
  return `${base}-${n}`
}

function clone(v) {
  return JSON.parse(JSON.stringify(v))
}

function createInjectedMessage(textValue) {
  return Object.freeze({
    id: `idk-implicit-${randomUUID()}`,
    role: 'user',
    content: Object.freeze([Object.freeze({ type: 'text', text: textValue })]),
    source: Object.freeze({ kind: 'skill-invocation', name: 'idk-implicit', form: 'instructions' }),
  })
}

function normalizeSettings(raw) {
  const source = isObj(raw) ? raw : {}
  return {
    implicitCollection: typeof source.implicitCollection === 'boolean' ? source.implicitCollection : null,
  }
}

/** A saved panel choice wins; the config value is only a fallback until the user makes one. */
function resolveImplicitCollection(lib, fallbackEnabled = true) {
  const stored = lib && isObj(lib.settings) && typeof lib.settings.implicitCollection === 'boolean'
    ? lib.settings.implicitCollection
    : null
  return stored === null ? fallbackEnabled === true : stored
}

// ---------------------------------------------------------------------------
// schema v2 records
// ---------------------------------------------------------------------------

function emptyLibrary() {
  const at = nowIso()
  return {
    version: SCHEMA_VERSION,
    createdAt: at,
    updatedAt: at,
    domains: {},
    terms: {},
    tools: {},
    flows: {},
    tasks: {},
    profile: { summary: '', notes: [], domains: {}, updatedAt: null },
    favorites: [],
    sessions: [],
    settings: { implicitCollection: null },
  }
}

function normalizeDomainRecord(raw, id) {
  const at = nowIso()
  return {
    title: text(raw.title) || id,
    aliases: textList(raw.aliases),
    summary: text(raw.summary),
    level: text(raw.level),
    createdAt: text(raw.createdAt) || at,
    updatedAt: text(raw.updatedAt) || text(raw.createdAt) || at,
  }
}

function normalizeTermRecord(raw) {
  const at = nowIso()
  return {
    term: text(raw.term),
    aliases: textList(raw.aliases),
    pos: text(raw.pos),
    definition: text(raw.definition),
    explain: text(raw.explain),
    example: text(raw.example),
    exampleResult: text(raw.exampleResult),
    exampleImage: text(raw.exampleImage),
    domainId: text(raw.domainId),
    relatedIds: unique(textList(raw.relatedIds)),
    toolIds: unique(textList(raw.toolIds)),
    tags: textList(raw.tags),
    createdAt: text(raw.createdAt) || at,
    updatedAt: text(raw.updatedAt) || text(raw.createdAt) || at,
  }
}

function normalizeExamples(v) {
  if (!Array.isArray(v)) return []
  return v
    .filter(isObj)
    .map(x => ({ title: text(x.title), description: text(x.description), link: text(x.link) }))
    .filter(x => x.title || x.description || x.link)
}

function normalizeToolRecord(raw) {
  const at = nowIso()
  return {
    name: text(raw.name),
    aliases: textList(raw.aliases),
    domainIds: unique(textList(raw.domainIds)),
    installed: raw.installed === null || raw.installed === undefined ? null : Boolean(raw.installed),
    summary: text(raw.summary),
    capabilities: textList(raw.capabilities),
    examples: normalizeExamples(raw.examples),
    links: textList(raw.links),
    createdAt: text(raw.createdAt) || at,
    updatedAt: text(raw.updatedAt) || text(raw.createdAt) || at,
  }
}

function normalizeFlowRecord(raw) {
  const at = nowIso()
  const steps = Array.isArray(raw.steps) ? raw.steps.filter(isObj).map((s, i) => ({
    id: text(s.id) || `s-${i + 1}`,
    title: text(s.title),
    detail: text(s.detail || s.description),
    termIds: unique(textList(s.termIds)),
    toolIds: unique(textList(s.toolIds)),
  })).filter(s => s.title) : []
  return {
    title: text(raw.title),
    description: text(raw.description),
    domainIds: unique(textList(raw.domainIds)),
    steps,
    createdAt: text(raw.createdAt) || at,
    updatedAt: text(raw.updatedAt) || text(raw.createdAt) || at,
  }
}

function normalizeTaskRecord(raw) {
  const at = nowIso()
  return {
    title: text(raw.title),
    description: text(raw.description),
    domainIds: unique(textList(raw.domainIds)),
    tags: textList(raw.tags),
    createdAt: text(raw.createdAt) || at,
    updatedAt: text(raw.updatedAt) || text(raw.createdAt) || at,
  }
}

function normalizeAbilityRecord(raw) {
  const at = nowIso()
  return {
    level: text(raw.level),
    descriptionAbility: text(raw.descriptionAbility),
    evidence: textList(raw.evidence),
    misconceptions: textList(raw.misconceptions),
    preferences: textList(raw.preferences),
    updatedAt: text(raw.updatedAt) || at,
  }
}

function normalizeProfile(raw) {
  const at = nowIso()
  const profile = { summary: '', notes: [], domains: {}, updatedAt: null }
  if (!isObj(raw)) return profile
  profile.summary = text(raw.summary)
  profile.notes = textList(raw.notes)
  profile.updatedAt = text(raw.updatedAt) || null
  if (isObj(raw.domains)) {
    for (const [id, value] of Object.entries(raw.domains)) {
      if (!isObj(value)) continue
      profile.domains[text(id)] = normalizeAbilityRecord(value)
    }
  }
  return profile
}

function normalizeSessions(raw) {
  return Array.isArray(raw) ? raw.filter(isObj).map(s => ({
    id: text(s.id) || makeBase('log', text(s.task)),
    at: text(s.at) || nowIso(),
    task: text(s.task),
    domainIds: textList(s.domainIds),
    userWording: text(s.userWording),
    ambiguities: textList(s.ambiguities),
    assumptions: textList(s.assumptions),
    assessment: isObj(s.assessment) ? clone(s.assessment) : (text(s.assessment) || null),
    outcome: text(s.outcome),
  })) : []
}

// ---------------------------------------------------------------------------
// lookup / reference helpers on a v2 library object
// ---------------------------------------------------------------------------

function findEntryById(lib, kind, id) {
  const map = lib[`${kind}s`]
  return map && typeof map === 'object' && has(map, id) ? id : undefined
}

/** Find ids matching a reference by id, primary name, or alias (case-insensitive). */
function findMatches(lib, kind, ref, domainId) {
  const map = lib[`${kind}s`]
  const key = text(ref).toLowerCase()
  if (!map || typeof map !== 'object' || !key) return []
  const keys = Object.keys(map)
  const idKey = keys.find(k => k.toLowerCase() === key)
  if (idKey) return [idKey]
  const out = []
  for (const id of keys) {
    const rec = map[id]
    if (!rec || typeof rec !== 'object') continue
    const primary = kind === 'term' ? rec.term : kind === 'tool' ? rec.name : rec.title
    const names = [primary, ...(Array.isArray(rec.aliases) ? rec.aliases : [])]
    if (names.some(n => String(n || '').toLowerCase() === key)) out.push(id)
  }
  if (out.length > 1 && domainId) {
    const scoped = out.filter(id => kind === 'term'
      ? map[id].domainId === domainId
      : Array.isArray(map[id].domainIds) && map[id].domainIds.includes(domainId))
    if (scoped.length) return scoped
  }
  return out
}

function resolveOne(lib, kind, ref, opts = {}) {
  const ids = findMatches(lib, kind, ref, opts.domainId)
  if (ids.length === 0) return null
  if (ids.length > 1) {
    throw new Error(`${opts.what || kind} 引用“${text(ref)}”匹配到多个条目：${ids.join(', ')}；请改用精确 id`)
  }
  return ids[0]
}

function resolveDomains(lib, refs) {
  const values = Array.isArray(refs) ? refs : (text(refs) ? [refs] : [])
  const out = []
  const unresolved = []
  for (const value of values) {
    if (!text(value)) continue
    const ids = findMatches(lib, 'domain', value)
    if (ids.length === 0) unresolved.push(text(value))
    else if (ids.length > 1) throw new Error(`领域引用“${text(value)}”匹配到多个条目：${ids.join(', ')}；请改用精确 id`)
    else out.push(ids[0])
  }
  if (unresolved.length) throw new Error(`未找到领域：${unresolved.join('、')}；请先用 write kind="domain" 创建基础领域`)
  return unique(out)
}

function resolveRefList(lib, kind, refs, what) {
  const values = Array.isArray(refs) ? refs : (text(refs) ? [refs] : [])
  const out = []
  const unresolved = []
  for (const value of values) {
    if (!text(value)) continue
    const ids = findMatches(lib, kind, value)
    if (ids.length === 0) unresolved.push(text(value))
    else if (ids.length > 1) throw new Error(`${what}引用“${text(value)}”匹配到多个条目：${ids.join(', ')}；请改用精确 id`)
    else out.push(ids[0])
  }
  if (unresolved.length) throw new Error(`未找到${what}：${unresolved.join('、')}；请先创建对应的 ${kind} 条目`)
  return unique(out)
}

function pruneReferences(lib) {
  const domainIds = new Set(Object.keys(lib.domains))
  const termIds = new Set(Object.keys(lib.terms))
  const toolIds = new Set(Object.keys(lib.tools))
  for (const [id, term] of Object.entries(lib.terms)) {
    if (!domainIds.has(term.domainId)) term.domainId = ''
    term.relatedIds = unique(term.relatedIds).filter(x => termIds.has(x) && x !== id)
    term.toolIds = unique(term.toolIds).filter(x => toolIds.has(x))
  }
  for (const tool of Object.values(lib.tools)) {
    tool.domainIds = unique(tool.domainIds || []).filter(x => domainIds.has(x))
  }
  for (const flow of Object.values(lib.flows)) {
    flow.domainIds = unique(flow.domainIds).filter(x => domainIds.has(x))
    const seen = new Set()
    for (const step of flow.steps) {
      step.termIds = unique(step.termIds).filter(x => termIds.has(x))
      step.toolIds = unique(step.toolIds).filter(x => toolIds.has(x))
      while (seen.has(step.id)) step.id = `${step.id}-x`
      seen.add(step.id)
    }
  }
  for (const task of Object.values(lib.tasks)) {
    task.domainIds = unique(task.domainIds).filter(x => domainIds.has(x))
  }
  for (const id of Object.keys(lib.profile.domains)) {
    if (!domainIds.has(id)) delete lib.profile.domains[id]
  }
  const seenFavorites = new Set()
  const favoritesSource = Array.isArray(lib.favorites) ? lib.favorites : []
  lib.favorites = []
  for (const fav of favoritesSource) {
    if (!isObj(fav)) continue
    const kind = text(fav.kind)
    const id = text(fav.id)
    if (!FAVORITE_KINDS.includes(kind) || !id) continue
    const actual = findEntryById(lib, kind, id)
    if (!actual) continue
    const key = `${kind}:${actual}`
    if (seenFavorites.has(key)) continue
    seenFavorites.add(key)
    lib.favorites.push({ kind, id: actual })
  }
  return lib
}

function normalizeV2(raw) {
  const at = nowIso()
  const lib = emptyLibrary()
  lib.createdAt = text(raw.createdAt) || at
  lib.updatedAt = text(raw.updatedAt) || lib.createdAt
  for (const [key, value] of Object.entries(isObj(raw.domains) ? raw.domains : {})) {
    if (isObj(value)) lib.domains[text(key)] = normalizeDomainRecord(value, text(key))
  }
  for (const [key, value] of Object.entries(isObj(raw.terms) ? raw.terms : {})) {
    if (isObj(value)) lib.terms[text(key)] = normalizeTermRecord(value)
  }
  for (const [key, value] of Object.entries(isObj(raw.tools) ? raw.tools : {})) {
    if (isObj(value)) lib.tools[text(key)] = normalizeToolRecord(value)
  }
  for (const [key, value] of Object.entries(isObj(raw.flows) ? raw.flows : {})) {
    if (isObj(value)) lib.flows[text(key)] = normalizeFlowRecord(value)
  }
  for (const [key, value] of Object.entries(isObj(raw.tasks) ? raw.tasks : {})) {
    if (isObj(value)) lib.tasks[text(key)] = normalizeTaskRecord(value)
  }
  lib.profile = normalizeProfile(raw.profile)
  lib.favorites = Array.isArray(raw.favorites) ? raw.favorites : []
  lib.sessions = normalizeSessions(raw.sessions)
  lib.settings = normalizeSettings(raw.settings)
  // resolve v2 domainId/title references that may have been written by hand
  for (const term of Object.values(lib.terms)) {
    if (term.domainId && !lib.domains[term.domainId]) {
      const ids = findMatches(lib, 'domain', term.domainId)
      term.domainId = ids.length === 1 ? ids[0] : ''
    }
  }
  for (const flow of Object.values(lib.flows)) {
    flow.domainIds = flow.domainIds.map(d => {
      if (lib.domains[d]) return d
      const ids = findMatches(lib, 'domain', d)
      return ids.length === 1 ? ids[0] : d
    })
  }
  for (const task of Object.values(lib.tasks)) {
    task.domainIds = task.domainIds.map(d => {
      if (lib.domains[d]) return d
      const ids = findMatches(lib, 'domain', d)
      return ids.length === 1 ? ids[0] : d
    })
  }
  return pruneReferences(lib)
}

// ---------------------------------------------------------------------------
// v1 -> v2 migration
// ---------------------------------------------------------------------------

function migrateV1ToV2(raw) {
  const at = nowIso()
  const lib = emptyLibrary()
  lib.createdAt = text(raw.createdAt) || at
  lib.updatedAt = text(raw.updatedAt) || lib.createdAt
  const domains = Array.isArray(raw.domains) ? raw.domains.filter(isObj) : []
  const domainKeyByOld = new Map()
  for (const d of domains) {
    const oldId = text(d.id) || makeBase('domain', text(d.title) || 'domain')
    const id = uniqueId(slugPart(oldId) || oldId, new Set(Object.keys(lib.domains)))
    domainKeyByOld.set(oldId, id)
    lib.domains[id] = normalizeDomainRecord(d, id)
  }

  const toolNameIndex = new Map()
  const indexTool = (id, rec) => {
    for (const value of [id, rec.name, ...rec.aliases]) {
      const key = String(value || '').trim().toLowerCase()
      if (key && !toolNameIndex.has(key)) toolNameIndex.set(key, id)
    }
  }
  const resolveToolName = value => {
    const key = text(value).toLowerCase()
    if (!key) return null
    const direct = Object.keys(lib.tools).find(id => id.toLowerCase() === key)
    return direct || toolNameIndex.get(key) || null
  }
  const createTool = (rawTool, idHint) => {
    const name = text(rawTool.name) || '未命名工具'
    const base = idHint || makeBase('tl', name)
    const id = uniqueId(base, new Set(Object.keys(lib.tools)))
    const rec = normalizeToolRecord({ ...rawTool, name })
    lib.tools[id] = rec
    indexTool(id, rec)
    return id
  }
  for (const d of domains) {
    for (const tool of Array.isArray(d.tools) ? d.tools : []) {
      if (!isObj(tool)) continue
      if (resolveToolName(tool.name)) continue
      const id = createTool(tool, slugPart(text(tool.id)) || undefined)
      lib.tools[id].domainIds = unique([...lib.tools[id].domainIds, domainKeyByOld.get(text(d.id))].filter(Boolean))
    }
  }
  const ensureToolStub = (name, domainId) => {
    const found = resolveToolName(name)
    if (found) {
      if (domainId && lib.tools[found]) lib.tools[found].domainIds = unique([...lib.tools[found].domainIds, domainId])
      return found
    }
    const id = createTool({ name: text(name), installed: null, summary: '', capabilities: [], examples: [], links: [] })
    if (domainId && lib.tools[id]) lib.tools[id].domainIds = [domainId]
    return id
  }

  // terms first (names/index for related references), then their refs
  const termEntries = []
  const termIds = new Set()
  for (const d of domains) {
    const oldId = text(d.id)
    const domainId = domainKeyByOld.get(oldId)
    for (const term of Array.isArray(d.terms) ? d.terms : []) {
      if (!isObj(term)) continue
      const base = slugPart(text(term.id)) || makeBase('t', text(term.term) || 'term')
      const id = uniqueId(base, termIds)
      termIds.add(id)
      termEntries.push({ id, domainId, raw: term })
      lib.terms[id] = normalizeTermRecord({ ...term, domainId, relatedIds: [], toolIds: [] })
    }
  }
  const termNameIndex = new Map()
  const indexTerm = (id, rec) => {
    for (const value of [id, rec.term, ...rec.aliases]) {
      const key = String(value || '').trim().toLowerCase()
      if (key && !termNameIndex.has(key)) termNameIndex.set(key, id)
    }
  }
  for (const [id, rec] of Object.entries(lib.terms)) indexTerm(id, rec)
  const resolveTermName = value => {
    const key = text(value).toLowerCase()
    if (!key) return null
    const direct = Object.keys(lib.terms).find(id => id.toLowerCase() === key)
    return direct || termNameIndex.get(key) || null
  }
  for (const entry of termEntries) {
    const rec = lib.terms[entry.id]
    const rawTerm = entry.raw
    if (text(rawTerm.tool)) rec.toolIds = [ensureToolStub(rawTerm.tool, entry.domainId)]
    rec.relatedIds = unique(textList(rawTerm.related).map(r => resolveTermName(r)).filter(Boolean)).filter(x => x !== entry.id)
  }

  // flows
  for (const d of domains) {
    const domainId = domainKeyByOld.get(text(d.id))
    for (const flow of Array.isArray(d.flows) ? d.flows : []) {
      if (!isObj(flow)) continue
      const base = slugPart(text(flow.id)) || makeBase('fl', text(flow.title) || 'flow')
      const id = uniqueId(base, new Set(Object.keys(lib.flows)))
      const steps = (Array.isArray(flow.steps) ? flow.steps : []).filter(isObj).map((step, i) => {
        const termIdsForStep = unique(textList(step.terms).map(r => resolveTermName(r)).filter(Boolean))
        const toolIdsForStep = unique(textList(step.tools).map(t => ensureToolStub(t, domainId)).filter(Boolean))
        return {
          id: text(step.id) || `s-${i + 1}`,
          title: text(step.title),
          detail: text(step.detail || step.description),
          termIds: termIdsForStep,
          toolIds: toolIdsForStep,
        }
      }).filter(s => s.title)
      lib.flows[id] = normalizeFlowRecord({ ...flow, domainIds: [domainId], steps })
    }
  }

  // tasks
  for (const d of domains) {
    const domainId = domainKeyByOld.get(text(d.id))
    for (const task of Array.isArray(d.tasks) ? d.tasks : []) {
      if (!isObj(task)) continue
      const base = slugPart(text(task.id)) || makeBase('tk', text(task.title) || 'task')
      const id = uniqueId(base, new Set(Object.keys(lib.tasks)))
      lib.tasks[id] = normalizeTaskRecord({ ...task, domainIds: [domainId] })
    }
  }

  // profile
  if (isObj(raw.profile)) {
    lib.profile = normalizeProfile(raw.profile)
    const remapped = {}
    for (const [oldId, ability] of Object.entries(lib.profile.domains)) {
      const mapped = domainKeyByOld.get(oldId) || oldId
      if (lib.domains[mapped]) remapped[mapped] = ability
    }
    lib.profile.domains = remapped
  }

  // sessions (remap domain ids)
  const sessions = normalizeSessions(raw.sessions)
  for (const s of sessions) {
    s.domainIds = unique(s.domainIds.map(id => domainKeyByOld.get(id) || id).filter(id => lib.domains[id]))
  }
  lib.sessions = sessions
  return pruneReferences(lib)
}

function normalizeLibrary(raw) {
  if (!isObj(raw)) throw new Error('library.json 不是有效的对象')
  if (raw.version === 1 || Array.isArray(raw.domains)) return migrateV1ToV2(raw)
  return normalizeV2(raw)
}

// ---------------------------------------------------------------------------
// markdown exports / store README
// ---------------------------------------------------------------------------

const STORE_README = `# IDK 术语库

这个目录由 **idk 技能** 与 **DSH 插件 IDK 术语库（\`dsh-idk-glossary\`）** 共同维护，用来长期保存可复用的知识：
基础领域、术语词典、工具说明、流程、任务措辞参考、用户理解画像和会话记录。

## 数据结构（version 2）

\`library.json\` 是唯一数据源，采用归一化结构：

| 键 | 结构 | 说明 |
| --- | --- | --- |
| \`domains\` | \`{ id: 领域 }\` | 基础学科/通用领域（title、aliases、summary、level） |
| \`terms\` | \`{ id: 术语 }\` | 全局术语词典：term、aliases、pos、definition、explain、example、exampleResult、domainId、relatedIds、toolIds |
| \`tools\` | \`{ id: 工具 }\` | 全局工具说明（name、aliases、domainIds、installed、summary、capabilities、examples、links） |
| \`flows\` | \`{ id: 流程 }\` | 流程通过 domainIds 关联多个基础领域；步骤用 termIds/toolIds 引用 |
| \`tasks\` | \`{ id: 任务 }\` | 用户口吻的任务措辞参考，通过 domainIds 关联相关基础领域 |
| \`favorites\` | \`[{kind,id}]\` | 收藏的术语/工具/流程/任务 |
| \`profile\` | 对象 | 总评与各基础领域的理解画像 |
| \`sessions\` | 数组 | 会话评估记录 |

时间由 createdAt / updatedAt / at 字段承载；条目正文保持词典体且时间中性。

## 文件

| 文件 | 说明 |
| --- | --- |
| \`library.json\` | 唯一数据源，供 \`idk_library\` 工具和查看面板读写。请勿在未备份的情况下手工改动。 |
| \`glossary.md\` | 自动导出的可读术语集（按基础领域分节）。 |
| \`profile.md\` | 自动导出的用户理解与描述能力画像。 |
| \`sessions.md\` | 自动导出的会话记录。 |

## 查看

- 在 DSH 左侧导航中打开 **IDK 术语库** 面板：按领域浏览术语、流程、工具与任务措辞参考，可收藏条目。
- 面板的收藏按钮会直接写入 favorites；其余内容通过 Agent 调用 \`idk_library\` 工具或直接修改 \`library.json\` 后刷新。

## 备份与迁移

- 备份：复制整个目录（或至少 \`library.json\`）。
- 迁移到别处：在插件配置里设置 \`storeDir\` 指向新目录。
- 旧版（version 1）数据在首次读取时会自动迁移到 version 2，并在同目录留下 \`library.v1.bak*.json\` 备份。

## 注意

- 知识库只保存在本机；查看接口仅本机可访问并要求已登录的 DSH 页面。
- 删除领域或记录不可恢复，只在用户明确要求时执行。
- 数据格式见插件 README 与 idk 技能的 \`references/library-schema.md\`。
`

function fmtTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso)
  return `${d.toISOString().slice(0, 16).replace('T', ' ')} UTC`
}

function domainTitleOf(lib, id) {
  return lib.domains[id] ? lib.domains[id].title : id
}

function termNameOf(lib, id) {
  return lib.terms[id] ? lib.terms[id].term : id
}

function toolNameOf(lib, id) {
  return lib.tools[id] ? lib.tools[id].name : id
}

function associatedToolIds(lib, domainId) {
  const set = new Set()
  for (const [id, tool] of Object.entries(lib.tools)) {
    if (unique(listFrom(tool.domainIds)).includes(domainId)) set.add(id)
  }
  for (const term of Object.values(lib.terms)) {
    if (term.domainId === domainId) for (const id of term.toolIds) if (lib.tools[id]) set.add(id)
  }
  for (const flow of Object.values(lib.flows)) {
    if (!flow.domainIds.includes(domainId)) continue
    for (const step of flow.steps) for (const id of step.toolIds) if (lib.tools[id]) set.add(id)
  }
  return set
}

function listFrom(v) {
  return Array.isArray(v) ? v : []
}

function renderFlowSteps(lib, flow, lines) {
  flow.steps.forEach((step, i) => {
    const extra = []
    if (step.termIds.length) extra.push(`涉及术语：${step.termIds.map(id => termNameOf(lib, id)).join('、')}`)
    if (step.toolIds.length) extra.push(`工具：${step.toolIds.map(id => toolNameOf(lib, id)).join('、')}`)
    lines.push(`${i + 1}. **${step.title}**${step.detail ? ` — ${step.detail}` : ''}${extra.length ? `（${extra.join('；')}）` : ''}`)
  })
}

function renderGlossary(lib) {
  const lines = ['# IDK 术语库', '']
  lines.push(`> 最后更新：${fmtTime(lib.updatedAt)}。由 idk 技能整理，可在 DSH 的「IDK 术语库」面板中浏览。`, '')
  const domains = Object.entries(lib.domains)
  if (!domains.length) {
    lines.push('_术语库还是空的。_', '')
    return lines.join('\n') + '\n'
  }
  lines.push('## 目录', '')
  for (const [id, domain] of domains) {
    const termCount = Object.values(lib.terms).filter(t => t.domainId === id).length
    const flowCount = Object.values(lib.flows).filter(f => f.domainIds.includes(id)).length
    const taskCount = Object.values(lib.tasks).filter(t => t.domainIds.includes(id)).length
    lines.push(`- ${domain.title} — ${termCount} 个术语 / ${flowCount} 个流程 / ${taskCount} 条任务措辞`)
  }
  lines.push('')
  for (const [id, domain] of domains) {
    lines.push('---', '', `## ${domain.title}`, '')
    if (domain.summary) lines.push(domain.summary, '')
    if (domain.level) lines.push(`> 建议讲解深浅：${domain.level}`, '')
    const terms = Object.entries(lib.terms).filter(([, t]) => t.domainId === id)
    const flows = Object.entries(lib.flows).filter(([, f]) => f.domainIds.includes(id))
    const tasks = Object.entries(lib.tasks).filter(([, t]) => t.domainIds.includes(id))
    const toolIds = associatedToolIds(lib, id)

    if (flows.length) {
      lines.push('### 流程', '')
      for (const [flowId, flow] of flows) {
        lines.push(`#### ${flow.title}`, '')
        if (flow.description) lines.push(flow.description, '')
        renderFlowSteps(lib, flow, lines)
        const related = flow.domainIds.filter(x => x !== id).map(x => domainTitleOf(lib, x))
        if (related.length) lines.push(`关联基础领域：${related.join('、')}`, '')
      }
    }
    if (terms.length) {
      lines.push('### 术语', '')
      terms.forEach(([termId, term], i) => {
        const head = [`${i + 1}. **${term.term}**`]
        if (term.pos) head.push(`（${term.pos}）`)
        if (term.aliases.length) head.push(` 别名/原文：${term.aliases.join(' / ')}`)
        lines.push(head.join(''), '')
        if (term.definition) lines.push(`   - **定义**：${term.definition}`)
        if (term.explain) lines.push(`   - **通俗解释**：${term.explain}`)
        if (term.example) lines.push(`   - **例句**：${term.example}`)
        if (term.exampleResult) lines.push(`   - **例句结果**：${term.exampleResult}`)
        if (term.exampleImage) lines.push(`   - **图示**：${term.exampleImage}`)
        if (term.relatedIds.length) lines.push(`   - **相关术语**：${term.relatedIds.map(x => termNameOf(lib, x)).join('、')}`)
        if (term.toolIds.length) lines.push(`   - **相关工具**：${term.toolIds.map(x => toolNameOf(lib, x)).join('、')}`)
        if (term.tags.length) lines.push(`   - **标签**：${term.tags.join('、')}`)
        lines.push('')
      })
    }
    if (toolIds.size) {
      lines.push('### 工具', '')
      for (const toolId of toolIds) {
        const tool = lib.tools[toolId]
        if (!tool) continue
        lines.push(`#### ${tool.name}${tool.installed === true ? '（当前环境可用）' : tool.installed === false ? '（当前环境未安装）' : '（可用性待核实）'}`, '')
        if (tool.summary) lines.push(tool.summary, '')
        if (tool.capabilities.length) {
          lines.push('**能做什么**', '')
          for (const cap of tool.capabilities) lines.push(`- ${cap}`)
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
        if (tool.links.length) lines.push(`**链接**：${tool.links.join(' · ')}`, '')
      }
    }
    if (tasks.length) {
      lines.push('### 完整任务描述（措辞参考）', '')
      for (const [, task] of tasks) {
        lines.push(`#### ${task.title}`, '')
        lines.push(task.description, '')
        if (task.tags.length) lines.push(`*标签：${task.tags.join('、')}*`, '')
        const related = task.domainIds.filter(x => x !== id).map(x => domainTitleOf(lib, x))
        if (related.length) lines.push(`*关联基础领域：${related.join('、')}*`, '')
      }
    }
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
    lines.push(`### ${domainTitleOf(lib, id)}（${id}）`, '')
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
    if (s.domainIds.length) lines.push(`- **相关领域**：${s.domainIds.map(id => domainTitleOf(lib, id)).join('、')}`)
    if (s.userWording) lines.push(`- **用户原话/措辞**：${s.userWording}`)
    if (s.ambiguities.length) lines.push(`- **当时的模糊点**：${s.ambiguities.join('；')}`)
    if (s.assumptions.length) lines.push(`- **采用的假设**：${s.assumptions.join('；')}`)
    if (s.assessment) lines.push(`- **本轮评估**：${typeof s.assessment === 'string' ? s.assessment : JSON.stringify(s.assessment)}`)
    if (s.outcome) lines.push(`- **结果/后续**：${s.outcome}`)
    lines.push('')
  }
  return lines.join('\n') + '\n'
}

// ---------------------------------------------------------------------------
// store
// ---------------------------------------------------------------------------

function jsonResponse(res, status, value, extraHeaders = {}) {
  const body = JSON.stringify(value)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  })
  res.end(body)
}

function readJsonBody(req, limit = 32 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    let done = false
    const fail = err => { if (done) return; done = true; reject(err) }
    req.on('data', chunk => {
      if (done) return
      size += chunk.length
      if (size > limit) { fail(new Error('请求体过大')); req.destroy(); return }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (done) return
      done = true
      try {
        const raw = Buffer.concat(chunks).toString('utf8')
        resolve(raw.trim() ? JSON.parse(raw) : {})
      } catch (err) {
        reject(new Error(`JSON 解析失败：${err.message}`))
      }
    })
    req.on('error', err => fail(err))
  })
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

  async function backupRaw(raw, label) {
    let name = path.join(dir, `${label}.bak.json`)
    try {
      await fs.writeFile(name, raw, { encoding: 'utf8', flag: 'wx' })
    } catch (err) {
      if (err.code !== 'EEXIST') throw err
      name = path.join(dir, `${label}.bak.${Date.now()}.json`)
      await fs.writeFile(name, raw, 'utf8')
    }
    return name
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
    if (parsed && parsed.version === 1) {
      const lib = migrateV1ToV2(parsed)
      await backupRaw(raw, 'library.v1')
      await writeAt(lib)
      await writeDocs(lib)
      return lib
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error(`无法读取术语库文件 ${file}：顶层不是对象`)
    }
    const lib = normalizeV2(parsed)
    return lib
  }

  // ---- upsert helpers ------------------------------------------------------

  function existingId(lib, kind, data) {
    const map = lib[`${kind}s`]
    const idValue = text(data.id)
    if (idValue) {
      const direct = Object.keys(map).find(k => k.toLowerCase() === idValue.toLowerCase())
      if (direct) return direct
    }
    const primary = kind === 'domain' || kind === 'flow' || kind === 'task'
      ? text(data.title)
      : kind === 'term' ? (text(data.term) || text(data.name)) : text(data.name)
    if (!primary) return null
    const ids = findMatches(lib, kind, primary)
    if (ids.length > 1) throw new Error(`${kind} “${primary}”匹配到多个条目：${ids.join(', ')}；请用 id 指定要更新的条目`)
    return ids[0] || null
  }

  function upsertDomain(lib, data, at) {
    let id = existingId(lib, 'domain', data)
    let created = false
    if (!id) {
      const title = text(data.title)
      if (!title) throw new Error('新建领域需要 data.title（基础领域标题）')
      const base = slugPart(text(data.id)) || slugPart(title) || `domain-${shortHash(title)}`
      id = uniqueId(base, new Set(Object.keys(lib.domains)))
      lib.domains[id] = normalizeDomainRecord({ title, createdAt: at, updatedAt: at }, id)
      created = true
    }
    const rec = lib.domains[id]
    if (has(data, 'title')) {
      const next = text(data.title)
      if (!next) throw new Error('领域标题不能为空')
      const clash = Object.entries(lib.domains).find(([otherId, other]) => otherId !== id && other.title.toLowerCase() === next.toLowerCase())
      if (clash) throw new Error(`领域标题“${next}”已被 ${clash[0]} 使用，请改用现有领域或换个标题`)
      rec.title = next
    }
    if (has(data, 'aliases')) rec.aliases = textList(data.aliases)
    if (has(data, 'summary')) rec.summary = text(data.summary)
    if (has(data, 'level')) rec.level = text(data.level)
    rec.updatedAt = at
    return { id, created, title: rec.title }
  }

  function upsertTool(lib, data, at) {
    let id = existingId(lib, 'tool', data)
    let created = false
    if (!id) {
      const name = text(data.name)
      if (!name) throw new Error('新建工具需要 data.name')
      const base = slugPart(text(data.id)) || makeBase('tl', name)
      id = uniqueId(base, new Set(Object.keys(lib.tools)))
      lib.tools[id] = normalizeToolRecord({ name, createdAt: at, updatedAt: at })
      created = true
    }
    const rec = lib.tools[id]
    if (has(data, 'name')) {
      const next = text(data.name)
      if (!next) throw new Error('工具名称不能为空')
      rec.name = next
    }
    if (has(data, 'aliases')) rec.aliases = textList(data.aliases)
    const toolDomainField = has(data, 'domains') ? data.domains : has(data, 'domainIds') ? data.domainIds : null
    if (toolDomainField !== null && toolDomainField !== undefined) rec.domainIds = resolveDomains(lib, toolDomainField)
    if (has(data, 'installed')) {
      if (data.installed === null) rec.installed = null
      else if (typeof data.installed === 'boolean') rec.installed = data.installed
      else throw new Error('installed 只能是 true、false 或 null（待核实）')
    }
    if (has(data, 'summary')) rec.summary = text(data.summary)
    if (has(data, 'capabilities')) rec.capabilities = textList(data.capabilities)
    if (has(data, 'examples')) rec.examples = normalizeExamples(data.examples)
    if (has(data, 'links')) rec.links = textList(data.links)
    rec.updatedAt = at
    return { id, created, title: rec.name }
  }

  function upsertTerm(lib, data, at, fallbackDomainRef) {
    let id = null
    if (text(data.id) && findEntryById(lib, 'term', text(data.id))) id = text(data.id).toLowerCase()
    const domainRef = text(data.domain ?? data.domainId ?? fallbackDomainRef)
    let domainId = null
    if (domainRef) {
      domainId = resolveOne(lib, 'domain', domainRef, { what: '领域' })
      if (!domainId) throw new Error(`未找到领域“${domainRef}”。请先用 write kind="domain" 创建基础领域，再写术语`)
    }
    if (!id) {
      const nameRef = text(data.term) || text(data.name)
      if (nameRef) {
        const ids = findMatches(lib, 'term', nameRef, domainId)
        if (ids.length > 1) throw new Error(`术语“${nameRef}”匹配到多个条目：${ids.join(', ')}；请用 id 指定要更新的条目`)
        id = ids[0] || null
      }
    }
    let created = false
    if (!id) {
      const name = text(data.term) || text(data.name)
      if (!name) throw new Error('新建术语需要 data.term')
      if (!domainId) throw new Error('新建术语需要 domain（基础领域 id 或标题）')
      if (!text(data.definition) && !text(data.explain)) throw new Error(`新建术语“${name}”需要 data.definition 或 data.explain`)
      const base = slugPart(text(data.id)) || makeBase('t', name)
      id = uniqueId(base, new Set(Object.keys(lib.terms)))
      lib.terms[id] = normalizeTermRecord({ term: name, domainId, createdAt: at, updatedAt: at })
      created = true
    }
    const rec = lib.terms[id]
    for (const field of TERM_TEXT_FIELDS) if (has(data, field)) rec[field] = text(data[field])
    for (const field of TERM_LIST_FIELDS) if (has(data, field)) rec[field] = textList(data[field])
    if (!rec.term) throw new Error('术语的 term 不能为空')
    if (domainId) rec.domainId = domainId
    if (has(data, 'related') || has(data, 'relatedIds')) {
      const refs = has(data, 'relatedIds') ? data.relatedIds : data.related
      rec.relatedIds = resolveRefList(lib, 'term', refs, '相关术语').filter(x => x !== id)
    }
    if (has(data, 'tools') || has(data, 'toolIds') || has(data, 'tool')) {
      const refs = has(data, 'toolIds') ? data.toolIds : has(data, 'tools') ? data.tools : (text(data.tool) ? [data.tool] : [])
      rec.toolIds = resolveRefList(lib, 'tool', refs, '工具')
    }
    rec.updatedAt = at
    return { id, created, title: rec.term }
  }

  function upsertFlow(lib, data, at, fallbackDomainRef) {
    let id = null
    if (text(data.id) && findEntryById(lib, 'flow', text(data.id))) id = text(data.id).toLowerCase()
    if (!id) {
      const title = text(data.title)
      if (title) {
        const ids = findMatches(lib, 'flow', title)
        if (ids.length > 1) throw new Error(`流程“${title}”匹配到多个条目；请用 id 指定要更新的条目`)
        id = ids[0] || null
      }
    }
    let created = false
    if (!id) {
      const title = text(data.title)
      if (!title) throw new Error('新建流程需要 data.title')
      const base = slugPart(text(data.id)) || makeBase('fl', title)
      id = uniqueId(base, new Set(Object.keys(lib.flows)))
      lib.flows[id] = normalizeFlowRecord({ title, createdAt: at, updatedAt: at })
      created = true
    }
    const rec = lib.flows[id]
    if (has(data, 'title')) {
      if (!text(data.title)) throw new Error('流程 title 不能为空')
      rec.title = text(data.title)
    }
    if (has(data, 'description')) rec.description = text(data.description)
    const domainField = has(data, 'domains') ? data.domains : has(data, 'domainIds') ? data.domainIds : (created ? (fallbackDomainRef ?? null) : null)
    if (domainField !== null && domainField !== undefined) {
      const ids = resolveDomains(lib, domainField)
      if (!ids.length) throw new Error('流程需要至少一个基础领域（domains 或 domainIds）')
      rec.domainIds = ids
    }
    if (created && !rec.domainIds.length) throw new Error('新建流程需要至少一个基础领域（domains 或 domainIds）')
    if (has(data, 'steps')) {
      if (!Array.isArray(data.steps)) throw new Error('流程的 data.steps 必须是步骤数组')
      const used = new Set()
      rec.steps = data.steps.filter(isObj).map((step, i) => {
        const title = text(step.title)
        if (!title) throw new Error(`流程第 ${i + 1} 步缺少 title`)
        let stepId = text(step.id) || (rec.steps[i] && rec.steps[i].id) || `s-${i + 1}`
        while (used.has(stepId)) stepId = `${stepId}-${i + 1}`
        used.add(stepId)
        const termRefs = has(step, 'termIds') ? step.termIds : (has(step, 'terms') ? step.terms : [])
        const toolRefs = has(step, 'toolIds') ? step.toolIds : (has(step, 'tools') ? step.tools : [])
        return {
          id: stepId,
          title,
          detail: text(step.detail ?? step.description),
          termIds: resolveRefList(lib, 'term', termRefs, '步骤术语'),
          toolIds: resolveRefList(lib, 'tool', toolRefs, '步骤工具'),
        }
      })
    }
    rec.updatedAt = at
    return { id, created, title: rec.title }
  }

  function upsertTask(lib, data, at, fallbackDomainRef) {
    let id = null
    if (text(data.id) && findEntryById(lib, 'task', text(data.id))) id = text(data.id).toLowerCase()
    if (!id) {
      const title = text(data.title)
      if (title) {
        const ids = findMatches(lib, 'task', title)
        if (ids.length > 1) throw new Error(`任务“${title}”匹配到多个条目；请用 id 指定要更新的条目`)
        id = ids[0] || null
      }
    }
    let created = false
    if (!id) {
      const title = text(data.title)
      if (!title) throw new Error('新建任务措辞需要 data.title')
      if (!text(data.description)) throw new Error(`新建任务措辞“${title}”需要 data.description`)
      const base = slugPart(text(data.id)) || makeBase('tk', title)
      id = uniqueId(base, new Set(Object.keys(lib.tasks)))
      lib.tasks[id] = normalizeTaskRecord({ title, createdAt: at, updatedAt: at })
      created = true
    }
    const rec = lib.tasks[id]
    if (has(data, 'title')) {
      if (!text(data.title)) throw new Error('任务 title 不能为空')
      rec.title = text(data.title)
    }
    if (has(data, 'description')) rec.description = text(data.description)
    const domainField = has(data, 'domains') ? data.domains : has(data, 'domainIds') ? data.domainIds : (created ? (fallbackDomainRef ?? null) : null)
    if (domainField !== null && domainField !== undefined) {
      const ids = resolveDomains(lib, domainField)
      if (!ids.length) throw new Error('任务措辞需要至少一个基础领域（domains 或 domainIds）')
      rec.domainIds = ids
    }
    if (created && !rec.domainIds.length) throw new Error('新建任务措辞需要至少一个基础领域（domains 或 domainIds）')
    if (has(data, 'tags')) rec.tags = textList(data.tags)
    rec.updatedAt = at
    return { id, created, title: rec.title }
  }

  function upsertProfile(lib, data, domainRef, at) {
    if (!isObj(data)) throw new Error('kind=profile 的 data 必须是对象')
    if (domainRef) {
      const domainId = resolveOne(lib, 'domain', domainRef, { what: '领域' })
      if (!domainId) throw new Error(`未找到领域“${domainRef}”；请先创建基础领域再记录画像`)
      const existed = Boolean(lib.profile.domains[domainId])
      const rec = lib.profile.domains[domainId] || normalizeAbilityRecord({ updatedAt: at })
      for (const field of PROFILE_TEXT_FIELDS) if (has(data, field)) rec[field] = text(data[field])
      for (const field of PROFILE_LIST_FIELDS) if (has(data, field)) rec[field] = textList(data[field])
      if (rec.level && !LEVELS.includes(rec.level)) throw new Error(`画像 level 只能是 ${LEVELS.join(' / ')}（或留空）`)
      rec.updatedAt = at
      lib.profile.domains[domainId] = rec
      lib.profile.updatedAt = at
      return { kind: 'profile', id: domainId, domainId, created: !existed }
    }
    if (has(data, 'summary')) lib.profile.summary = text(data.summary)
    if (has(data, 'notes')) lib.profile.notes = textList(data.notes)
    lib.profile.updatedAt = at
    return { kind: 'profile', scope: 'overall', created: false }
  }

  function writeBatch(lib, args, at) {
    const items = []
    if (Array.isArray(args.items) && args.items.length) {
      for (const rawItem of args.items) {
        if (!isObj(rawItem)) throw new Error('write 的 items 每项必须是对象')
        if (rawItem.kind) {
          const kind = text(rawItem.kind)
          const data = isObj(rawItem.data) ? rawItem.data : Object.fromEntries(Object.entries(rawItem).filter(([k]) => k !== 'kind'))
          items.push({ kind, data })
        } else if (args.kind) {
          items.push({ kind: text(args.kind), data: rawItem })
        } else {
          throw new Error('批量 items 的每一项需要 {kind, data}（或在外层指定 kind）')
        }
      }
    } else if (isObj(args.data)) {
      if (!args.kind) throw new Error('write 需要 kind（或在 items 中每项带 kind）')
      items.push({ kind: text(args.kind), data: args.data })
    } else {
      throw new Error('write 需要 data（对象）或 items（对象数组）')
    }
    const results = []
    for (const { kind, data } of items) {
      if (!KINDS.includes(kind)) throw new Error(`未知 kind“${kind}”，可用：${KINDS.join(' / ')}`)
      if (!isObj(data)) throw new Error(`kind=${kind} 需要 data 对象`)
      if (kind === 'domain') results.push({ kind, ...upsertDomain(lib, data, at) })
      else if (kind === 'tool') results.push({ kind, ...upsertTool(lib, data, at) })
      else if (kind === 'term') results.push({ kind, ...upsertTerm(lib, data, at, args.domain) })
      else if (kind === 'flow') results.push({ kind, ...upsertFlow(lib, data, at, args.domain) })
      else if (kind === 'task') results.push({ kind, ...upsertTask(lib, data, at, args.domain) })
      else if (kind === 'profile') results.push(upsertProfile(lib, data, text(data.domain ?? data.domainId ?? args.domain), at))
    }
    return results
  }

  // ---- merge / delete / favorites -----------------------------------------

  function mergeEntities(lib, args, at) {
    const kind = text(args.kind)
    if (!['domain', 'term', 'tool'].includes(kind)) throw new Error('merge 的 kind 只能是 domain / term / tool')
    const sourceId = resolveOne(lib, kind, args.source, { what: kind })
    const targetId = resolveOne(lib, kind, args.target, { what: kind })
    if (!sourceId) throw new Error(`未找到要合并的 ${kind}：${text(args.source)}`)
    if (!targetId) throw new Error(`未找到合并目标 ${kind}：${text(args.target)}`)
    if (sourceId === targetId) throw new Error('合并的 source 与 target 不能是同一条记录')
    const src = lib[`${kind}s`][sourceId]
    const dst = lib[`${kind}s`][targetId]
    const stats = { updatedTerms: 0, updatedFlows: 0, updatedTasks: 0, favorites: 0 }
    if (kind === 'term') {
      const seen = new Set([dst.term.toLowerCase(), ...dst.aliases.map(a => a.toLowerCase())])
      for (const candidate of [src.term, ...src.aliases]) {
        const clean = text(candidate)
        if (clean && !seen.has(clean.toLowerCase())) { dst.aliases.push(clean); seen.add(clean.toLowerCase()) }
      }
      for (const field of TERM_TEXT_FIELDS) if (!text(dst[field]) && text(src[field])) dst[field] = src[field]
      dst.tags = unique([...dst.tags, ...src.tags])
      dst.toolIds = unique([...dst.toolIds, ...src.toolIds]).filter(x => lib.tools[x])
      dst.relatedIds = unique([...dst.relatedIds, ...src.relatedIds]).filter(x => lib.terms[x] && x !== targetId && x !== sourceId)
      src.relatedIds = src.relatedIds.filter(x => x !== sourceId && x !== targetId)
      for (const [id, term] of Object.entries(lib.terms)) {
        if (id === sourceId) continue
        const next = unique(term.relatedIds.map(x => x === sourceId ? targetId : x)).filter(x => x !== id)
        if (next.length !== term.relatedIds.length || next.some((x, i) => x !== term.relatedIds[i])) {
          term.relatedIds = next
          term.updatedAt = at
          stats.updatedTerms++
        }
      }
      for (const flow of Object.values(lib.flows)) {
        let changed = false
        for (const step of flow.steps) {
          const next = unique(step.termIds.map(x => x === sourceId ? targetId : x))
          if (next.length !== step.termIds.length || next.some((x, i) => x !== step.termIds[i])) { step.termIds = next; changed = true }
        }
        if (changed) { flow.updatedAt = at; stats.updatedFlows++ }
      }
      const before = lib.favorites.length
      lib.favorites = lib.favorites.map(f => f.kind === 'term' && f.id === sourceId ? { ...f, id: targetId } : f)
      stats.favorites = lib.favorites.length === before ? 0 : 1
      delete lib.terms[sourceId]
      dst.updatedAt = at
      return { ok: true, summary: `已把术语“${src.term}”合并进“${dst.term}”（${sourceId} → ${targetId}）。`, kind, sourceId, targetId, targetTitle: dst.term, stats }
    }
    if (kind === 'tool') {
      const seen = new Set([dst.name.toLowerCase(), ...dst.aliases.map(a => a.toLowerCase())])
      for (const candidate of [src.name, ...src.aliases]) {
        const clean = text(candidate)
        if (clean && !seen.has(clean.toLowerCase())) { dst.aliases.push(clean); seen.add(clean.toLowerCase()) }
      }
      if (!dst.summary && src.summary) dst.summary = src.summary
      if (dst.installed === null && src.installed !== null) dst.installed = src.installed
      dst.domainIds = unique([...(dst.domainIds || []), ...(src.domainIds || [])])
      dst.capabilities = unique([...dst.capabilities, ...src.capabilities])
      dst.links = unique([...dst.links, ...src.links])
      for (const example of src.examples) {
        if (!dst.examples.some(e => e.title === example.title && e.description === example.description && e.link === example.link)) dst.examples.push(example)
      }
      for (const [id, term] of Object.entries(lib.terms)) {
        const next = unique(term.toolIds.map(x => x === sourceId ? targetId : x))
        if (next.length !== term.toolIds.length || next.some((x, i) => x !== term.toolIds[i])) {
          term.toolIds = next; term.updatedAt = at; stats.updatedTerms++
        }
      }
      for (const flow of Object.values(lib.flows)) {
        let changed = false
        for (const step of flow.steps) {
          const next = unique(step.toolIds.map(x => x === sourceId ? targetId : x))
          if (next.length !== step.toolIds.length || next.some((x, i) => x !== step.toolIds[i])) { step.toolIds = next; changed = true }
        }
        if (changed) { flow.updatedAt = at; stats.updatedFlows++ }
      }
      const before = lib.favorites.length
      lib.favorites = lib.favorites.map(f => f.kind === 'tool' && f.id === sourceId ? { ...f, id: targetId } : f)
      stats.favorites = lib.favorites.length === before ? 0 : 1
      delete lib.tools[sourceId]
      dst.updatedAt = at
      return { ok: true, summary: `已把工具“${src.name}”合并进“${dst.name}”（${sourceId} → ${targetId}）。`, kind, sourceId, targetId, targetTitle: dst.name, stats }
    }
    // domain merge
    const seenAliases = new Set([dst.title.toLowerCase(), ...dst.aliases.map(a => a.toLowerCase())])
    for (const candidate of [src.title, ...src.aliases]) {
      const clean = text(candidate)
      if (clean && !seenAliases.has(clean.toLowerCase())) { dst.aliases.push(clean); seenAliases.add(clean.toLowerCase()) }
    }
    if (!dst.summary && src.summary) dst.summary = src.summary
    if (!dst.level && src.level) dst.level = src.level
    for (const term of Object.values(lib.terms)) {
      if (term.domainId === sourceId) { term.domainId = targetId; term.updatedAt = at; stats.updatedTerms++ }
    }
    for (const flow of Object.values(lib.flows)) {
      const next = unique(flow.domainIds.map(x => x === sourceId ? targetId : x))
      if (next.length !== flow.domainIds.length || next.some((x, i) => x !== flow.domainIds[i])) { flow.domainIds = next; flow.updatedAt = at; stats.updatedFlows++ }
    }
    for (const task of Object.values(lib.tasks)) {
      const next = unique(task.domainIds.map(x => x === sourceId ? targetId : x))
      if (next.length !== task.domainIds.length || next.some((x, i) => x !== task.domainIds[i])) { task.domainIds = next; task.updatedAt = at; stats.updatedTasks++ }
    }
    const srcAbility = lib.profile.domains[sourceId]
    if (srcAbility) {
      const dstAbility = lib.profile.domains[targetId]
      if (!dstAbility) lib.profile.domains[targetId] = srcAbility
      else {
        if (!dstAbility.level && srcAbility.level) dstAbility.level = srcAbility.level
        if (!dstAbility.descriptionAbility && srcAbility.descriptionAbility) dstAbility.descriptionAbility = srcAbility.descriptionAbility
        dstAbility.evidence = unique([...dstAbility.evidence, ...srcAbility.evidence])
        dstAbility.misconceptions = unique([...dstAbility.misconceptions, ...srcAbility.misconceptions])
        dstAbility.preferences = unique([...dstAbility.preferences, ...srcAbility.preferences])
        dstAbility.updatedAt = at
      }
      delete lib.profile.domains[sourceId]
    }
    for (const session of lib.sessions) {
      session.domainIds = unique(session.domainIds.map(x => x === sourceId ? targetId : x))
      if (isObj(session.assessment)) {
        const a = session.assessment
        if (Array.isArray(a.domainIds)) a.domainIds = unique(a.domainIds.map(x => x === sourceId ? targetId : x))
        if (isObj(a.levels) && has(a.levels, sourceId)) {
          if (!has(a.levels, targetId)) a.levels[targetId] = a.levels[sourceId]
          delete a.levels[sourceId]
        }
        if (has(a, sourceId)) {
          if (!has(a, targetId)) a[targetId] = a[sourceId]
          delete a[sourceId]
        }
      }
    }
    delete lib.domains[sourceId]
    dst.updatedAt = at
    return { ok: true, summary: `已把领域“${src.title}”合并进“${dst.title}”（${sourceId} → ${targetId}）。`, kind, sourceId, targetId, targetTitle: dst.title, stats }
  }

  function deleteEntity(lib, args, at) {
    const kind = text(args.kind)
    if (!['domain', 'term', 'tool', 'flow', 'task'].includes(kind)) throw new Error('delete 的 kind 必须是 domain / term / tool / flow / task')
    const ref = text(args.id) || text(args[`${kind}`])
    const id = resolveOne(lib, kind, ref, { what: kind })
    if (!id) throw new Error(`未找到 ${kind}：${text(ref)}`)
    const rec = lib[`${kind}s`][id]
    if (kind === 'domain') {
      const termUses = Object.values(lib.terms).filter(t => t.domainId === id).length
      const flowUses = Object.values(lib.flows).filter(f => f.domainIds.includes(id)).length
      const taskUses = Object.values(lib.tasks).filter(t => t.domainIds.includes(id)).length
      if (termUses || flowUses || taskUses) {
        throw new Error(`领域“${rec.title}”仍被引用（${termUses} 个术语、${flowUses} 个流程、${taskUses} 条任务措辞）。请先把这些条目迁移到其他基础领域，或改用 merge 合并领域`)
      }
      delete lib.domains[id]
      for (const tool of Object.values(lib.tools)) tool.domainIds = (tool.domainIds || []).filter(x => x !== id)
      delete lib.profile.domains[id]
      for (const session of lib.sessions) {
        session.domainIds = session.domainIds.filter(x => x !== id)
        if (isObj(session.assessment)) {
          if (isObj(session.assessment.levels)) delete session.assessment.levels[id]
          delete session.assessment[id]
        }
      }
      return { removed: { kind, id, title: rec.title }, summary: `已删除领域“${rec.title}”（${id}）。` }
    }
    if (kind === 'term') {
      delete lib.terms[id]
      for (const term of Object.values(lib.terms)) {
        const next = term.relatedIds.filter(x => x !== id)
        if (next.length !== term.relatedIds.length) { term.relatedIds = next; term.updatedAt = at }
      }
      for (const flow of Object.values(lib.flows)) {
        let changed = false
        for (const step of flow.steps) {
          const next = step.termIds.filter(x => x !== id)
          if (next.length !== step.termIds.length) { step.termIds = next; changed = true }
        }
        if (changed) flow.updatedAt = at
      }
      lib.favorites = lib.favorites.filter(f => !(f.kind === 'term' && f.id === id))
      return { removed: { kind, id, title: rec.term }, summary: `已删除术语“${rec.term}”。` }
    }
    if (kind === 'tool') {
      delete lib.tools[id]
      for (const term of Object.values(lib.terms)) {
        const next = term.toolIds.filter(x => x !== id)
        if (next.length !== term.toolIds.length) { term.toolIds = next; term.updatedAt = at }
      }
      for (const flow of Object.values(lib.flows)) {
        let changed = false
        for (const step of flow.steps) {
          const next = step.toolIds.filter(x => x !== id)
          if (next.length !== step.toolIds.length) { step.toolIds = next; changed = true }
        }
        if (changed) flow.updatedAt = at
      }
      lib.favorites = lib.favorites.filter(f => !(f.kind === 'tool' && f.id === id))
      return { removed: { kind, id, title: rec.name }, summary: `已删除工具“${rec.name}”。` }
    }
    delete lib[`${kind}s`][id]
    lib.favorites = lib.favorites.filter(f => !(f.kind === kind && f.id === id))
    return { removed: { kind, id, title: rec.title }, summary: `已删除 ${kind}“${rec.title}”。` }
  }

  function changeFavorite(lib, kind, ref, favorite) {
    if (!FAVORITE_KINDS.includes(kind)) throw new Error(`favorite 的 kind 必须是 ${FAVORITE_KINDS.join(' / ')}`)
    const id = resolveOne(lib, kind, ref, { what: kind })
    if (!id) throw new Error(`未找到 ${kind}：${text(ref)}`)
    lib.favorites = lib.favorites.filter(f => !(f.kind === kind && f.id === id))
    if (favorite) lib.favorites.push({ kind, id })
    lib.favorites = pruneReferences(lib).favorites
    return { ok: true, favorite: Boolean(favorite), kind, id, count: lib.favorites.length }
  }

  // ---- read / search / overview -------------------------------------------

  function overview(lib) {
    const counts = {
      domains: Object.keys(lib.domains).length,
      terms: Object.keys(lib.terms).length,
      tools: Object.keys(lib.tools).length,
      flows: Object.keys(lib.flows).length,
      tasks: Object.keys(lib.tasks).length,
      favorites: lib.favorites.length,
      sessions: lib.sessions.length,
    }
    return {
      ok: true,
      schemaVersion: SCHEMA_VERSION,
      summary: `术语库 v2：${counts.domains} 个基础领域 / ${counts.terms} 个术语 / ${counts.tools} 个工具 / ${counts.flows} 个流程 / ${counts.tasks} 条任务措辞 / ${counts.favorites} 个收藏 / ${counts.sessions} 条会话记录。`,
      updatedAt: lib.updatedAt,
      counts,
      domains: Object.entries(lib.domains).map(([id, d]) => ({
        id,
        title: d.title,
        summary: d.summary,
        level: d.level,
        counts: {
          terms: Object.values(lib.terms).filter(t => t.domainId === id).length,
          flows: Object.values(lib.flows).filter(f => f.domainIds.includes(id)).length,
          tasks: Object.values(lib.tasks).filter(t => t.domainIds.includes(id)).length,
          tools: associatedToolIds(lib, id).size,
        },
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
    const push = (kind, id, title, chunks, domainIds) => {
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
        kind,
        id,
        title,
        snippet,
        domainIds: [...domainIds],
        domainTitles: domainIds.map(x => domainTitleOf(lib, x)),
      })
    }
    const titleChunk = title => ({ text: title, isTitle: true })
    for (const [id, term] of Object.entries(lib.terms)) {
      const toolNames = term.toolIds.map(x => toolNameOf(lib, x))
      push('term', id, term.term, [
        titleChunk(term.term),
        ...term.aliases.map(a => ({ label: '别名', text: a })),
        ...toolNames.map(n => ({ label: '工具', text: n })),
        term.definition ? { label: '定义', text: term.definition } : null,
        term.explain ? { label: '通俗解释', text: term.explain } : null,
        term.example ? { label: '例句', text: term.example } : null,
        term.exampleResult ? { label: '例句结果', text: term.exampleResult } : null,
        ...term.tags.map(tag => ({ label: '标签', text: tag })),
      ].filter(Boolean), term.domainId ? [term.domainId] : [])
    }
    for (const [id, tool] of Object.entries(lib.tools)) {
      const usedIn = Object.entries(lib.terms).filter(([, t]) => t.toolIds.includes(id)).map(([, t]) => t.domainId)
        .concat(Object.values(lib.flows).filter(f => f.steps.some(s => s.toolIds.includes(id))).flatMap(f => f.domainIds))
      push('tool', id, tool.name, [
        titleChunk(tool.name),
        ...tool.aliases.map(a => ({ label: '别名', text: a })),
        tool.summary ? { text: tool.summary } : null,
        tool.capabilities.length ? { label: '能力', text: tool.capabilities.join('；') } : null,
        tool.examples.length ? { label: '示例', text: tool.examples.map(e => [e.title, e.description, e.link].filter(Boolean).join(' — ')).join('；') } : null,
        tool.links.length ? { label: '链接', text: tool.links.join(' ') } : null,
      ].filter(Boolean), unique(usedIn.filter(Boolean)))
    }
    for (const [id, flow] of Object.entries(lib.flows)) {
      push('flow', id, flow.title, [
        titleChunk(flow.title),
        flow.description ? { text: flow.description } : null,
        ...flow.steps.map((s, i) => ({
          label: `步骤 ${i + 1}`,
          text: [s.title, s.detail, ...s.termIds.map(t => termNameOf(lib, t)), ...s.toolIds.map(t => toolNameOf(lib, t))].filter(Boolean).join(' · '),
        })),
      ].filter(Boolean), flow.domainIds)
    }
    for (const [id, task] of Object.entries(lib.tasks)) {
      push('task', id, task.title, [
        titleChunk(task.title),
        task.description ? { text: task.description } : null,
        task.tags.length ? { label: '标签', text: task.tags.map(x => '#' + x).join(' ') } : null,
      ].filter(Boolean), task.domainIds)
    }
    const limited = hits.slice(0, 40)
    return {
      ok: true,
      summary: `搜索“${text(query)}”命中 ${hits.length} 条${hits.length > limited.length ? `，仅返回前 ${limited.length} 条` : ''}。`,
      query: text(query),
      total: hits.length,
      truncated: hits.length > limited.length,
      hits: limited,
    }
  }

  function readDomain(lib, domainId, query) {
    const q = text(query).toLowerCase()
    const match = (...parts) => !q || parts.filter(Boolean).join(' ').toLowerCase().includes(q)
    const domain = { id: domainId, ...lib.domains[domainId] }
    const terms = {}
    for (const [id, term] of Object.entries(lib.terms)) {
      if (term.domainId !== domainId) continue
      if (!match(term.term, ...term.aliases, term.definition, term.explain, term.example, term.exampleResult, ...term.tags)) continue
      terms[id] = term
    }
    const flows = {}
    for (const [id, flow] of Object.entries(lib.flows)) {
      if (!flow.domainIds.includes(domainId)) continue
      if (!match(flow.title, flow.description, ...flow.steps.flatMap(s => [s.title, s.detail, ...s.termIds.map(t => termNameOf(lib, t)), ...s.toolIds.map(t => toolNameOf(lib, t))]))) continue
      flows[id] = flow
    }
    const tasks = {}
    for (const [id, task] of Object.entries(lib.tasks)) {
      if (!task.domainIds.includes(domainId)) continue
      if (!match(task.title, task.description, ...task.tags)) continue
      tasks[id] = task
    }
    const tools = {}
    for (const id of associatedToolIds(lib, domainId)) {
      const tool = lib.tools[id]
      if (!match(tool.name, ...tool.aliases, tool.summary, ...tool.capabilities, ...tool.examples.flatMap(e => [e.title, e.description]), ...tool.links)) continue
      tools[id] = tool
    }
    return {
      ok: true,
      summary: `基础领域“${domain.title}”：${Object.keys(terms).length} 个术语 / ${Object.keys(flows).length} 个流程 / ${Object.keys(tools).length} 个工具 / ${Object.keys(tasks).length} 条任务措辞。`,
      domain,
      terms,
      flows,
      tools,
      tasks,
      profile: lib.profile.domains[domainId] || null,
    }
  }

  // ---- actions -------------------------------------------------------------

  async function apply(args) {
    if (!args || typeof args !== 'object') throw new Error('参数必须是对象')
    const action = text(args.action)
    if (!ACTIONS.includes(action)) throw new Error(`未知 action“${action}”，可用：${ACTIONS.join(' / ')}`)
    return serialize(async () => {
      const lib = await load()
      const at = nowIso()

      if (action === 'overview') return overview(lib)
      if (action === 'read') {
        if (args.all === true) {
          return {
            ok: true,
            summary: `已返回完整术语库：${Object.keys(lib.domains).length} 个基础领域 / ${Object.keys(lib.terms).length} 个术语 / ${Object.keys(lib.tools).length} 个工具 / ${Object.keys(lib.flows).length} 个流程 / ${Object.keys(lib.tasks).length} 条任务措辞。`,
            library: clone(lib),
            files: filePaths(),
          }
        }
        const domainRef = text(args.domain)
        if (domainRef) {
          const domainId = resolveOne(lib, 'domain', domainRef, { what: '领域' })
          if (!domainId) throw new Error(`未找到领域“${domainRef}”。先用 overview 查看已有基础领域，或 write kind="domain" 创建。`)
          return readDomain(lib, domainId, args.query)
        }
        const kind = text(args.kind)
        if (kind) {
          if (!['domain', 'term', 'tool', 'flow', 'task'].includes(kind)) throw new Error('read 的 kind 必须是 domain / term / tool / flow / task')
          const id = resolveOne(lib, kind, text(args.id), { what: kind })
          if (!id) throw new Error(`未找到 ${kind}：${text(args.id)}`)
          return { ok: true, kind, item: { id, ...lib[`${kind}s`][id] } }
        }
        return {
          ok: true,
          summary: '未指定 domain / kind：返回用户画像、会话记录与收藏。读完整库请用 all:true；读基础领域视图请提供 domain。',
          profile: clone(lib.profile),
          sessions: [...lib.sessions].reverse(),
          favorites: clone(lib.favorites),
          files: filePaths(),
        }
      }
      if (action === 'search') return search(lib, args.query)
      if (action === 'export') {
        await writeDocs(lib)
        return { ok: true, summary: '已重新导出 glossary.md、profile.md、sessions.md。', files: filePaths() }
      }
      if (action === 'favorite' || action === 'unfavorite') {
        const kind = text(args.kind)
        const result = changeFavorite(lib, kind, text(args.id) || text(args[`${kind}`]), action === 'favorite')
        await writeAt(lib)
        return { ...result, summary: action === 'favorite' ? `已收藏 ${kind} ${result.id}（共 ${result.count} 个收藏）。` : `已取消收藏 ${kind} ${result.id}（剩余 ${result.count} 个收藏）。` }
      }
      if (action === 'log') {
        const data = args.data
        if (!isObj(data)) throw new Error('log 需要 data 对象')
        const task = text(data.task)
        if (!task) throw new Error('log 需要 data.task 描述本次任务')
        const record = {
          id: `log-${Date.now().toString(36)}-${shortHash(JSON.stringify(data) + Math.random())}`,
          at,
          task,
          domainIds: textList(data.domainIds || data.domains),
          userWording: text(data.userWording),
          ambiguities: textList(data.ambiguities),
          assumptions: textList(data.assumptions),
          assessment: isObj(data.assessment) ? clone(data.assessment) : (text(data.assessment) || null),
          outcome: text(data.outcome),
        }
        lib.sessions.push(record)
        lib.updatedAt = at
        await writeAt(lib)
        await writeDocs(lib)
        return { ok: true, summary: `已记录本次会话评估（共 ${lib.sessions.length} 条）。`, session: record, files: filePaths() }
      }
      if (action === 'delete') {
        const outcome = deleteEntity(lib, args, at)
        pruneReferences(lib)
        lib.updatedAt = at
        await writeAt(lib)
        await writeDocs(lib)
        return { ok: true, ...outcome, files: filePaths() }
      }
      if (action === 'merge') {
        const outcome = mergeEntities(lib, args, at)
        pruneReferences(lib)
        lib.updatedAt = at
        await writeAt(lib)
        await writeDocs(lib)
        return { ...outcome, files: filePaths() }
      }
      if (action === 'write') {
        const results = writeBatch(lib, args, at)
        pruneReferences(lib)
        lib.updatedAt = at
        await writeAt(lib)
        await writeDocs(lib)
        return { ok: true, summary: `已保存 ${results.length} 条记录（schema v2）。`, results, files: filePaths() }
      }
      throw new Error(`未处理的 action：${action}`)
    })
  }

  return {
    dir,
    files: filePaths,
    /** Create the store directory, library.json and exports; migrates v1 when needed. */
    init() {
      return serialize(async () => {
        const lib = await load()
        await writeDocs(lib)
        return overview(lib)
      })
    },
    apply,
    /** Full snapshot for the Web panel, including the effective implicit-collection state. */
    snapshot(fallbackImplicitCollection = true) {
      return serialize(async () => {
        const lib = await load()
        return {
          ok: true,
          storeDir: dir,
          generatedAt: nowIso(),
          implicitCollection: resolveImplicitCollection(lib, fallbackImplicitCollection),
          library: lib,
        }
      })
    },
    /** Effective implicit-collection state for the next ordinary user turn. */
    implicitCollectionEnabled(fallbackImplicitCollection = true) {
      return serialize(async () => resolveImplicitCollection(await load(), fallbackImplicitCollection))
    },
    /** Persist the panel's implicit-collection switch in library.json (does not rewrite Markdown exports). */
    setImplicitCollection(enabled) {
      if (typeof enabled !== 'boolean') throw new Error('implicitCollection 必须是 true 或 false')
      return serialize(async () => {
        const lib = await load()
        lib.settings = normalizeSettings(lib.settings)
        lib.settings.implicitCollection = enabled
        await writeAt(lib)
        return { ok: true, implicitCollection: enabled }
      })
    },
    /** Toggle one favorite from the panel (does not rewrite Markdown exports). */
    setFavorite(kind, id, favorite) {
      return serialize(async () => {
        const lib = await load()
        const result = changeFavorite(lib, text(kind), text(id), favorite === true)
        await writeAt(lib)
        return result
      })
    },
  }
}

// ---------------------------------------------------------------------------
// tool definition
// ---------------------------------------------------------------------------

function buildTool(store) {
  const parameters = {
    type: 'object',
    additionalProperties: false,
    required: ['action'],
    properties: {
      action: {
        type: 'string',
        enum: ACTIONS,
        description: 'overview 看现状；read 读领域视图/单条/全库（all:true）；search 全局搜索；write 写入或更新；delete 按 id 或名称删除并清理引用；merge 合并重复的 domain/term/tool 并自动修复引用；favorite / unfavorite 收藏或取消收藏 term/tool/flow/task；log 追加会话记录；export 重导 Markdown。',
      },
      kind: {
        type: 'string',
        enum: KINDS,
        description: 'write 的记录类型（domain/term/tool/flow/task/profile）；也用于 read 单条、delete、merge（仅 domain/term/tool）与 favorite（term/tool/flow/task）。',
      },
      data: {
        type: 'object',
        description: 'write 的字段对象。domain {id?,title,aliases?,summary?,level?}；tool {id?,name,aliases?,domains?|domainIds?,installed?,summary?,capabilities?,examples?,links?}；term {id?,term,aliases?,pos?,definition,explain?,example?,exampleResult?,exampleImage?,domain|domainId,related?|relatedIds?,tools?|toolIds?,tags?}；flow {id?,title,description?,domains|domainIds,steps:[{id?,title,detail?,terms?|termIds?,tools?|toolIds?}]}；task {id?,title,description,domains|domainIds,tags?}；profile 带 domain 时 {level?,descriptionAbility?,evidence?,misconceptions?,preferences?}，不带 domain 时 {summary?,notes?}。related/tools/term refs 可填 id 或名称/别名；新建术语、流程或任务前，其基础领域与相关工具必须已存在。',
      },
      items: {
        type: 'array',
        items: { type: 'object' },
        description: 'write 的批量写入。每项 {kind, data}；若顶层已有 kind，也可直接放 data 对象。按数组顺序写入，任一项失败则整批不落盘。',
      },
      domain: {
        type: 'string',
        description: '领域 id 或标题。read 时读取该基础领域视图；write 时可作为单条数据的默认领域（term/flow/task）或画像领域（profile）。',
      },
      query: {
        type: 'string',
        description: 'search 的搜索词（必填）；read domain 时可选，用于过滤该领域视图中的条目。',
      },
      id: {
        type: 'string',
        description: 'read 单条 / delete / favorite 使用的条目 id（或名称）；merge 用 source/target。',
      },
      all: {
        type: 'boolean',
        description: 'read 时设为 true 返回完整 v2 术语库（用于统一整理或迁移后的全面检查）。',
      },
      source: {
        type: 'string',
        description: 'merge：被合并掉的重复条目（id 或名称/标题/别名）。',
      },
      target: {
        type: 'string',
        description: 'merge：合并后保留的条目（id 或名称/标题/别名）；source 的别名、空字段、标签与引用会尽量并入。',
      },
    },
  }
  return {
    name: TOOL_NAME,
    host: 'independent',
    description: 'IDK 术语库 v2（本机 ~/.dsh/idk）：归一化的知识库，domains / terms / tools / flows / tasks 都是顶层 id 字典，条目用 id 或名称互相引用。领域只能是基础学科或通用领域；任务和流程用 domains/domainIds 关联多个基础领域，不要建立任务专用领域。先用 overview / search，再 read {domain} 或 read {all:true}。write 支持单条或混合批量 items；新建 term/flow/task 前先创建其基础领域与相关工具。merge 合并重复的 domain/term/tool 并自动修复引用与收藏；delete 删除并清理引用；favorite/unfavorite 收藏。词条保持词典体与时间中性，不编造；未核实的工具写 installed:null。',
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

// ---------------------------------------------------------------------------
// implicit per-turn collection
// ---------------------------------------------------------------------------

let implicitTextCache = null

async function loadImplicitSkillText() {
  if (implicitTextCache !== null) return implicitTextCache
  const file = new URL('./skill/references/implicit-collection.md', import.meta.url)
  const body = (await fs.readFile(file, 'utf8')).trim()
  if (!body) throw new Error('implicit-collection.md is empty')
  implicitTextCache = body
  return body
}

function userMessageText(message) {
  return (Array.isArray(message.content) ? message.content : [])
    .filter(block => block && block.type === 'text')
    .map(block => block.text)
    .join('\n')
}

function invokesIdkExplicitly(messages) {
  return messages.some(message => {
    if (!message || message.source?.kind !== 'user') return false
    return /\bidk\b/i.test(userMessageText(message)) || /\/idk\b/i.test(userMessageText(message))
  })
}

/** Cordis plugin entry. */
export async function apply(ctx, config = {}) {
  const configured = isObj(config) ? text(config.storeDir) : ''
  const store = createStore(configured ? path.resolve(expandHome(configured)) : defaultStoreDir())
  await store.init()
  // The config value seeds the switch; a saved panel choice takes precedence afterwards.
  const implicitDefaultEnabled = !isObj(config) || config.implicitCollection !== false

  const registeredTool = ctx.effect(() => ctx.tools.register(buildTool(store)), 'idk-glossary: tool')
  const registeredRoute = ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE_PATH,
    auth: 'required',
    async resource() {
      try {
        const snapshot = await store.snapshot(implicitDefaultEnabled)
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

  const registeredFavorite = ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: FAVORITE_PATH,
    auth: 'required',
    async handler(req, res) {
      if (String(req.method || 'GET').toUpperCase() !== 'POST') {
        jsonResponse(res, 405, { ok: false, error: 'Method Not Allowed' }, { Allow: 'POST' })
        return
      }
      try {
        const body = await readJsonBody(req)
        const kind = text(body.kind)
        const id = text(body.id)
        if (!FAVORITE_KINDS.includes(kind) || !id) throw new Error('需要 kind（term/tool/flow/task）与 id')
        const result = await store.setFavorite(kind, id, body.favorite === true)
        jsonResponse(res, 200, result)
      } catch (err) {
        const message = err && err.message ? err.message : String(err)
        jsonResponse(res, 400, { ok: false, error: message })
      }
    },
  }), 'idk-glossary: favorite route')

  const registeredSettings = ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: SETTINGS_PATH,
    auth: 'required',
    async handler(req, res) {
      if (String(req.method || 'GET').toUpperCase() !== 'POST') {
        jsonResponse(res, 405, { ok: false, error: 'Method Not Allowed' }, { Allow: 'POST' })
        return
      }
      try {
        const body = await readJsonBody(req)
        if (typeof body.implicitCollection !== 'boolean') throw new Error('implicitCollection 必须是 true 或 false')
        const result = await store.setImplicitCollection(body.implicitCollection)
        jsonResponse(res, 200, result)
      } catch (err) {
        const message = err && err.message ? err.message : String(err)
        jsonResponse(res, 400, { ok: false, error: message })
      }
    },
  }), 'idk-glossary: settings route')

  // Per-turn implicit collection: inject the implicit skill once at step 1 of a turn
  // when a human user message does not explicitly invoke idk and the switch is on.
  // The message remains in history for that turn only by its own wording; later turns
  // get a fresh copy. The switch is evaluated for every eligible turn, so changing it
  // from the panel takes effect on the next ordinary user turn without a reload.
  let implicitListener = () => {}
  implicitListener = ctx.on('agent/pre-step', async ({ agent, messages, step, signal }, next) => {
    const decision = await next()
    if (decision.kind === 'reject' || step !== 1 || signal?.aborted) return decision
    if (!Array.isArray(messages) || !messages.some(m => m && m.source?.kind === 'user')) return decision
    if (invokesIdkExplicitly(messages)) return decision
    const origin = agent?.session?.header?.origin
    if (origin === 'subagent' || origin === 'side') return decision
    let enabled = true
    try {
      enabled = await store.implicitCollectionEnabled(implicitDefaultEnabled)
    } catch {
      return decision
    }
    if (!enabled) return decision
    let textValue = ''
    try {
      textValue = await loadImplicitSkillText()
    } catch {
      return decision
    }
    if (!textValue) return decision
    return {
      ...decision,
      messages: [...decision.messages, createInjectedMessage(textValue)],
    }
  })

  return () => {
    if (typeof implicitListener === 'function') implicitListener()
    if (typeof registeredTool === 'function') registeredTool()
    if (typeof registeredRoute === 'function') registeredRoute()
    if (typeof registeredFavorite === 'function') registeredFavorite()
    if (typeof registeredSettings === 'function') registeredSettings()
  }
}

/** Exported for tests and tooling. */
export const internals = {
  buildTool,
  renderGlossary,
  renderProfile,
  renderSessions,
  migrateV1ToV2,
  normalizeV2,
  normalizeLibrary,
  createInjectedMessage,
  invokesIdkExplicitly,
  resolveImplicitCollection,
  ROUTE_PATH,
  FAVORITE_PATH,
  SETTINGS_PATH,
  TOOL_NAME,
  SCHEMA_VERSION,
}
