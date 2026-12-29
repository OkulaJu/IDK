# idk 术语库数据与 `idk_library` 工具字段

术语库由 DSH 插件「IDK 术语库」（`dsh-idk-glossary`）提供的数据接口读写；唯一数据源是存储目录下的 `library.json`。本文件是 `SKILL.md` 的参考，不必整份读入对话，按需取用。

## 写入前必读：文体与时间用语

- **词典体**：术语库条目按词典/手册体撰写——客观、简洁、以词条为中心；先给定义，再给浅白释义和独立例句，不写聊天、教程长段、故事、感叹或广告式评价。
- **时间中性**：`definition`、`explain`、`example`、`exampleResult`、流程步骤、工具说明、任务描述中不使用“今天、昨天、明天、本次、上次、目前、最近、刚才、刚刚、即将”等相对时间词，也不写“目前版本”“最近发布”这类会随时间失效的表述。确需时间点时写绝对日期（如 2026-12-29）或明确的版本号。时间由系统字段 `createdAt` / `updatedAt` / `at` 记录，不写进正文；`userWording` 尽量转述为时间中性的话。
- 写入工具不会替你检查这些规则，写入前请按 `SKILL.md` 的「术语集质量规范」自查。

## 工具动作

| action | 必填 | 含义 |
| --- | --- | --- |
| `overview` | — | 返回各领域摘要与计数、画像总评、文件路径。 |
| `read` | `domain`（或省略） | 读取一个领域的完整内容；可加 `query` 只保留匹配的记录；省略 `domain` 时返回用户画像与会话记录。 |
| `search` | `query` | 在所有领域的术语、流程、工具、任务措辞中搜索，返回不超过 40 条命中与摘要片段。 |
| `write` | `kind` + `data` 或 `items` | 新增或更新记录。term/flow/tool/task 需要 `domain`（缺失会自动创建领域）；按 `id` 或名称（term/name/title）匹配则更新，否则新建。整批写入失败时不落盘。 |
| `delete` | `kind` + `id`（domain 可用 `domain`） | 永久删除一项；仅用户明确要求时使用。 |
| `log` | `data.task` | 追加一条会话评估记录。 |
| `export` | — | 重新生成 `glossary.md`、`profile.md`、`sessions.md` 并返回路径。 |

`items` 是 `data` 的批量版本（同类型对象数组），只用于 `write`，与 `data` 二选一。

## 记录字段

### domain（领域）

| 字段 | 说明 |
| --- | --- |
| `id` | 领域 id，建议英文小写短横线；省略时由标题生成 |
| `title` | 领域标题（必填） |
| `summary` | 一两句客观简介 |
| `kind` | `domain`（默认）或 `cross`（跨领域协作） |
| `level` | 建议讲解深浅，自由文本（如“入门”“进阶”） |

### term（术语）

| 字段 | 说明 |
| --- | --- |
| `term` | 术语名（新建必填） |
| `aliases` | 别名 / 原文，字符串数组 |
| `pos` | 词性 |
| `definition` | 一至两句准确、客观的定义（新建时 `definition` 或 `explain` 至少有一个） |
| `explain` | 浅白释义：把定义换成目标用户能懂的话，一至三句，仍保持词典的克制 |
| `example` | 独立、完整、可脱离对话的规范例句（不使用相对时间词） |
| `exampleResult` | 对例句的简短释义或结论 |
| `exampleImage` | 图示路径或链接（仅作为文本展示） |
| `related` | 相关术语，填词条名或 id |
| `tags` | 标签 |
| `tool` | 相关工具名 |

### flow（流程）

`title`、`description`、`steps`：步骤数组，每项 `{id?, title, detail, terms: [术语名或id], tools: [工具名]}`。步骤标题用简练的动词短语或名词短语，`detail` 可操作、时间中性。更新时提供 `steps` 会整体替换步骤；步骤 id 可省略，会自动生成。

### tool（工具）

`name`、`installed`（`true` 可用 / `false` 本机未安装 / `null` 待核实）、`summary`（客观描述，不写推荐语）、`capabilities`、`examples`（`{title, description, link}`）、`links`、`terms`。

### task（完整任务措辞）

`title`、`description`（用户口吻的第一人称完整任务描述，新建必填）、`tags`。这部分是措辞参考，不是词条，但仍应时间中性。

### profile（用户理解画像）

- 带 `domain`：`{level, descriptionAbility, evidence, misconceptions, preferences}`，存入 `profile.domains[<领域id>]`。
- 不带 `domain`：`{summary, notes}`，更新总体画像。
- `level` 只能是 `novice` / `basic` / `intermediate` / `advanced` 或留空。

### log（会话记录）

`task`（必填）、`domainIds`、`userWording`（尽量转述为时间中性的措辞）、`ambiguities`、`assumptions`、`assessment`（字符串或对象）、`outcome`。时间由 `at` 字段自动记录，不必写进正文。

## 调用示例

```json
{"action": "write", "kind": "domain", "data": {"id": "git-collaboration", "title": "Git 版本控制与协作", "summary": "分布式版本控制系统 Git 的核心概念与团队协作流程。", "level": "入门"}}
```

```json
{"action": "write", "kind": "term", "domain": "git-collaboration", "items": [
  {"term": "分支（Branch）", "pos": "名词", "aliases": ["Branch"], "definition": "指向某一提交的可移动引用，用来隔离不同的开发工作。", "explain": "新建分支会创建一个指向当前提交的引用；该分支上的新提交会让这个引用向前移动。", "example": "从主干创建一个用于实现搜索功能的分支。", "exampleResult": "新分支指向主干当时的提交，后续提交记录在新分支上。", "related": ["合并（Merge）", "拉取请求（Pull request）"]}
]}
```

```json
{"action": "write", "kind": "flow", "domain": "git-collaboration", "data": {"title": "特性分支协作流程", "steps": [{"title": "创建分支", "detail": "从主干分支创建一个命名清晰的特性分支。", "terms": ["分支（Branch）"], "tools": ["Git"]}]}}
```

```json
{"action": "write", "kind": "profile", "domain": "git-collaboration", "data": {"level": "novice", "descriptionAbility": "能说明想用分支隔离改动，但尚未掌握暂存区与提交的区别。", "evidence": ["用“把改动单独放一个分支”描述功能开发流程"], "misconceptions": ["可能把提交理解为保存文件当前状态，而非不可变快照（待验证）"], "preferences": ["先看简明定义，再看命令示例"]}}
```

```json
{"action": "log", "data": {"task": "学习 Git 分支与合并基础", "domainIds": ["git-collaboration"], "userWording": "Git 的分支和合并是什么关系？", "ambiguities": ["需要概念关系还是具体命令"], "assumptions": ["先解释概念关系，再给最小命令示例"], "assessment": {"domainIds": ["git-collaboration"], "levels": {"git-collaboration": "novice"}, "descriptionAbility": "能提出概念问题，尚未用版本控制术语描述操作细节。"}, "outcome": "补充了仓库、提交、分支与合并等术语。"}}
```

## 存储目录与导出文件

- 目录：`$DSH_HOME/idk`，未设置时为 `~/.dsh/idk`。
- 文件：`library.json`（数据源）、`glossary.md`（术语集）、`profile.md`（画像）、`sessions.md`（会话记录）、`README.md`（目录说明）。
- 每个写入动作自动重写 Markdown；`export` 可手动重导。
- `library.json` 损坏时工具会报错且不会覆盖原文件，此时应先备份/修复文件。

## 无插件时的降级写法

在 `~/.dsh/idk/glossary.md` 用 `references/glossary-template.md` 的结构记录；按领域分 `##` 小节，工具、术语、流程、完整任务描述依次排列。画像写在 `profile.md`，会话记录写在 `sessions.md`。
