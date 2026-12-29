# idk 术语库数据与 `idk_library` 工具字段（schema v2）

术语库由 DSH 插件「IDK 术语库」（`dsh-idk-glossary`）提供的数据接口读写；唯一数据源是存储目录下的 `library.json`（version 2）。本文件是 `SKILL.md` 的参考，不必整份读入对话，按需取用。

## 写入前必读

- **基础领域原则**：领域只放基础学科或通用领域（如乐理、音乐文件编辑操作、音频加工、画面制作、版本控制、需求分析、DSH 插件开发），不要建立具体任务/项目专用的领域，也不要把所有内容塞进一个杂项领域。术语归入唯一的基础领域；流程和任务通过多个 `domains` / `domainIds` 关联涉及的基础领域。
- **词典体**：术语条目按词典/手册体撰写——客观、简洁、以词条为中心；先给定义，再给浅白释义和独立例句，不写聊天、教程长段、故事、感叹或广告式评价。
- **时间中性**：`definition`、`explain`、`example`、`exampleResult`、流程步骤、工具说明、任务描述中不使用“今天、昨天、明天、本次、上次、目前、最近、刚才、刚刚、即将”等相对时间词，也不写“目前版本”“最近发布”这类会随时间失效的表述。确需时间点时写绝对日期（如 2026-12-29）或明确的版本号。时间由系统字段 `createdAt` / `updatedAt` / `at` 记录，不写进正文；`userWording` 尽量转述为时间中性的话。
- 写入工具不会替你检查这些规则，写入前按 `SKILL.md` 的「术语集质量规范」自查。

## 存储结构（version 2）

```json
{
  "version": 2,
  "createdAt": "ISO",
  "updatedAt": "ISO",
  "domains": { "<domainId>": { "title": "", "aliases": [], "summary": "", "level": "" } },
  "terms":   { "<termId>": { "term": "", "aliases": [], "pos": "", "definition": "", "explain": "", "example": "", "exampleResult": "", "exampleImage": "", "domainId": "<domainId>", "relatedIds": ["<termId>"], "toolIds": ["<toolId>"], "tags": [] } },
  "tools":   { "<toolId>": { "name": "", "aliases": [], "domainIds": ["<domainId>"], "installed": true, "summary": "", "capabilities": [], "examples": [], "links": [] } },
  "flows":   { "<flowId>": { "title": "", "description": "", "domainIds": ["<domainId>"], "steps": [{ "id": "s-1", "title": "", "detail": "", "termIds": ["<termId>"], "toolIds": ["<toolId>"] }] } },
  "tasks":   { "<taskId>": { "title": "", "description": "", "domainIds": ["<domainId>"], "tags": [] } },
  "favorites": [{ "kind": "term|tool|flow|task", "id": "<entryId>" }],
  "profile": { "summary": "", "notes": [], "domains": { "<domainId>": { "level": "", "descriptionAbility": "", "evidence": [], "misconceptions": [], "preferences": [] } }, "updatedAt": null },
  "sessions": [{ "id": "", "at": "", "task": "", "domainIds": [], "userWording": "", "ambiguities": [], "assumptions": [], "assessment": {}, "outcome": "" }],
  "settings": { "implicitCollection": true }
}
```

条目 id 是字典的键；记录内部不重复存 id。`relatedIds`、`toolIds`、`termIds`、`domainIds` 都是 id 引用。

`settings.implicitCollection` 是面板顶部「隐式收集」开关持久化的值（`true` / `false`）；未设置或为 `null` 时，由插件配置 `implicitCollection` 决定默认值。面板的开关选择从下一轮普通对话开始生效。

## 工具动作

| action | 必填 | 含义 |
| --- | --- | --- |
| `overview` | — | 返回基础领域列表与计数（含收藏数）、画像摘要、文件路径。 |
| `read` | `domain` 或 `all:true` 或 `kind`+`id` | `domain`：读取该基础领域视图（本领域术语、引用它的流程与任务、关联工具、画像）；`all:true`：返回完整 v2 库（整理或迁移后检查用）；`kind`+`id`：读取单条记录。省略以上参数时返回画像、会话记录、收藏。 |
| `search` | `query` | 在术语、工具、流程、任务措辞中搜索，返回不超过 40 条带字段摘要的命中。 |
| `write` | `kind`+`data` 或 `items` | 新增或更新记录。按 id 或名称匹配已有记录；term/flow/task 引用到的 domain/tool/term 必须已存在（批量中把被引用者排在前面，或先创建）。整批任一项失败都不落盘。 |
| `merge` | `kind`（`domain`/`term`/`tool`）+ `source` + `target` | 把重复的 source 并入 target，合并别名/空字段/标签/引用，并自动修复相关术语、流程步骤引用和收藏；source 删除。 |
| `delete` | `kind` + `id` | 删除记录并清理引用（删除术语/工具时清理 relatedIds、流程步骤、收藏；领域仍被引用时拒绝删除，请先迁移或用 merge）。 |
| `favorite` / `unfavorite` | `kind`（`term`/`tool`/`flow`/`task`）+ `id` | 收藏或取消收藏；也由面板星标按钮调用（POST `/idk-glossary/favorite`）。 |
| `log` | `data.task` | 追加一条会话评估记录。 |
| `export` | — | 重新生成 `glossary.md`、`profile.md`、`sessions.md` 并返回路径。 |

`items` 是 `write` 的混合批量版本：每项 `{kind, data}`；若顶层已有 `kind`，也可直接放 `data` 对象。字段值里的相关术语、工具、步骤引用既可以填 id，也可以填名称/别名，工具会解析为 id；解析不到会报错并提示先创建。

## 写入字段（按 kind）

### domain（基础领域）

| 字段 | 说明 |
| --- | --- |
| `id` | 领域 id，英文小写短横线；省略时由标题生成 |
| `title` | 基础领域标题（必填）。应是学科/通用职能名，不是具体任务或项目名 |
| `aliases` | 别名，字符串数组 |
| `summary` | 一两句客观简介 |
| `level` | 建议讲解深浅（如“入门”“进阶”） |

### tool（工具）

| 字段 | 说明 |
| --- | --- |
| `id` / `name` | 工具 id（可选）与名称（新建必填） |
| `aliases` | 别名 |
| `installed` | `true` 可用 / `false` 本机未安装 / `null` 待核实 |
| `summary` | 客观描述，不写推荐语 |
| `capabilities` | 能力列表 |
| `examples` | `[{title, description, link}]` |
| `links` | 链接字符串数组 |
| `domains` | 相关基础领域（id 或标题）数组；面板的工具页按领域展示这些工具，也展示被该领域术语/流程引用的工具 |

### term（术语）

| 字段 | 说明 |
| --- | --- |
| `id` | 术语 id（可选，稳定不变） |
| `term` | 术语名（新建必填） |
| `aliases` | 别名 / 原文 |
| `pos` | 词性 |
| `definition` | 一至两句准确、客观的定义（新建时 `definition` 或 `explain` 至少有一个） |
| `explain` | 浅白释义：把定义换成目标用户能懂的话，一至三句，仍保持词典的克制 |
| `example` | 独立、完整、可脱离对话的规范例句（不使用相对时间词） |
| `exampleResult` | 对例句的简短释义或结论 |
| `exampleImage` | 图示路径或链接（仅作为文本展示） |
| `domain` 或 `domainId` | 所属的基础领域（id 或标题）；新建必填 |
| `related` 或 `relatedIds` | 相关术语（名称或 id） |
| `tools` 或 `toolIds` | 相关工具（名称或 id） |
| `tags` | 标签 |

写入支持 `relatedIds` / `toolIds` / `domainId` 这些存储字段名，也支持 `related` / `tools` / `domain` 这种可读引用；`related`、`tools` 会整体替换既有引用列表。

### flow（流程）

`title`（必填）、`description`、`domains` 或 `domainIds`（至少一个基础领域）、`steps`：步骤数组，每项 `{id?, title, detail, terms?/termIds?, tools?/toolIds?}`。步骤标题用简练的动词短语或名词短语，`detail` 可操作、时间中性。更新时提供 `steps` 会整体替换步骤。流程可以关联多个基础领域，不建立专用领域。

### task（完整任务措辞）

`title`（必填）、`description`（用户口吻的第一人称完整任务描述，新建必填）、`domains` 或 `domainIds`（至少一个基础领域）、`tags`。这部分是措辞参考，不是词条，但仍应时间中性。

### profile（用户理解画像）

- 带 `domain`（顶层参数或 data 内）：`{level, descriptionAbility, evidence, misconceptions, preferences}`，存入 `profile.domains[<基础领域id>]`。
- 不带 `domain`：`{summary, notes}`，更新总体画像。
- `level` 只能是 `novice` / `basic` / `intermediate` / `advanced` 或留空。

### log（会话记录）

`task`（必填）、`domainIds`、`userWording`（尽量转述为时间中性的措辞）、`ambiguities`、`assumptions`、`assessment`（字符串或对象）、`outcome`。时间由 `at` 字段自动记录，不必写进正文。

## 调用示例

混合批量：先领域、工具，再被引用的术语，最后流程与任务。

```json
{"action": "write", "items": [
  {"kind": "domain", "data": {"id": "music-theory", "title": "乐理", "summary": "音乐的基本理论。"}},
  {"kind": "domain", "data": {"id": "audio-processing", "title": "音频加工", "summary": "处理音频信号的方法与工具。"}},
  {"kind": "tool", "data": {"name": "DAW", "installed": null, "summary": "数字音频工作站。", "domains": ["音频加工"]}},
  {"kind": "term", "data": {"term": "音程", "pos": "名词", "definition": "两个音之间的音高距离。", "explain": "衡量两个音高低差的概念。", "example": "大三度。", "exampleResult": "一种音程。", "domain": "乐理"}},
  {"kind": "flow", "data": {"title": "从旋律到混音", "domains": ["乐理", "音频加工"], "steps": [{"title": "分析和弦", "terms": ["音程"], "tools": ["DAW"]}]}},
  {"kind": "task", "data": {"title": "给旋律配和弦", "description": "我想给一段旋律配和弦，请先说明基本思路。", "domains": ["乐理", "音频加工"]}}
]}
```

合并重复术语（保留信息更完整的目标，来源名称会进入别名，引用与收藏自动迁移）：

```json
{"action": "merge", "kind": "term", "source": "音级", "target": "音程"}
```

收藏与取消收藏：

```json
{"action": "favorite", "kind": "term", "id": "t-xxx"}
{"action": "unfavorite", "kind": "term", "id": "t-xxx"}
```

画像与会话记录：

```json
{"action": "write", "kind": "profile", "domain": "requirements-collaboration", "data": {"level": "basic", "descriptionAbility": "能提出结构化需求，但技术细节尚未展开。", "evidence": ["..."], "misconceptions": ["..."], "preferences": ["..."]}}
```
```json
{"action": "log", "data": {"task": "学习基础术语", "domainIds": ["git-collaboration"], "userWording": "Git 的分支和合并是什么关系？", "ambiguities": ["需要概念关系还是具体命令"], "assumptions": ["先解释概念关系，再给最小命令示例"], "assessment": {"domainIds": ["git-collaboration"], "levels": {"git-collaboration": "novice"}, "descriptionAbility": "能提出概念问题，尚未用版本控制术语描述操作细节。"}, "outcome": "补充了仓库、提交、分支与合并等术语。"}}
```

## 存储目录、迁移与导出文件

- 目录：`$DSH_HOME/idk`，未设置时为 `~/.dsh/idk`。
- 文件：`library.json`（数据源）、`glossary.md`（术语集）、`profile.md`（画像）、`sessions.md`（会话记录）、`README.md`（目录说明）。
- 每个写入/合并/删除动作自动重写 Markdown；`export` 可手动重导。收藏切换只写入 `library.json` 的 `favorites`；面板的隐式收集开关只写入 `settings.implicitCollection`。
- version 1（领域嵌套在数组里、术语在 domain 下）首次读取时自动迁移为 version 2，并在同目录留下 `library.v1.bak*.json` 备份。迁移后的基础领域可能需要像 `SKILL.md` 的统一整理那样重新归类。

## 无插件时的降级写法

在 `~/.dsh/idk/glossary.md` 用 `references/glossary-template.md` 的结构记录；按基础领域分 `##` 小节，工具、术语、流程、完整任务描述依次排列。画像写在 `profile.md`，会话记录写在 `sessions.md`。
