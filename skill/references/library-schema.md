# idk 术语库数据与 `idk_library` 工具字段

术语库由 DSH 插件「IDK 术语库」（`dsh-idk-glossary`）提供的数据接口读写；唯一数据源是存储目录下的 `library.json`。本文件是 `SKILL.md` 的参考，不必整份读入对话，按需取用。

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
| `summary` | 一两句简介 |
| `kind` | `domain`（默认）或 `cross`（跨领域协作） |
| `level` | 建议讲解深浅，自由文本（如“入门”“进阶”） |

### term（术语）

| 字段 | 说明 |
| --- | --- |
| `term` | 术语名（新建必填） |
| `aliases` | 别名 / 原文，字符串数组 |
| `pos` | 词性 |
| `definition` | 定义（新建时 `definition` 或 `explain` 至少有一个） |
| `explain` | 用目标用户能懂的话解释 |
| `example` | 例句（用户视角的句子） |
| `exampleResult` | 例句的结果 / 含义 |
| `exampleImage` | 图示路径或链接（仅作为文本展示） |
| `related` | 相关术语，填词条名或 id |
| `tags` | 标签 |
| `tool` | 相关工具名 |

### flow（流程）

`title`、`description`、`steps`：步骤数组，每项 `{id?, title, detail, terms: [术语名或id], tools: [工具名]}`。更新时提供 `steps` 会整体替换步骤；步骤 id 可省略，会自动生成。

### tool（工具）

`name`、`installed`（`true` 可用 / `false` 本机未安装 / `null` 待核实）、`summary`、`capabilities`、`examples`（`{title, description, link}`）、`links`、`terms`。

### task（完整任务措辞）

`title`、`description`（用户口吻的完整任务描述，新建必填）、`tags`。

### profile（用户理解画像）

- 带 `domain`：`{level, descriptionAbility, evidence, misconceptions, preferences}`，存入 `profile.domains[<领域id>]`。
- 不带 `domain`：`{summary, notes}`，更新总体画像。
- `level` 只能是 `novice` / `basic` / `intermediate` / `advanced` 或留空。

### log（会话记录）

`task`（必填）、`domainIds`、`userWording`、`ambiguities`、`assumptions`、`assessment`（字符串或对象）、`outcome`。

## 调用示例

```json
{"action": "write", "kind": "domain", "data": {"id": "blender-modeling", "title": "Blender 建模", "summary": "用网格与节点制作三维模型。", "level": "入门"}}
```

```json
{"action": "write", "kind": "term", "domain": "blender-modeling", "items": [
  {"term": "拓扑", "pos": "名词", "aliases": ["Topology"], "definition": "模型表面顶点、边、面的连接关系。", "explain": "可以把它理解成模型表面的“接线方式”。", "example": "这个模型表面好乱。", "exampleResult": "用户想表达的通常是布线混乱，会影响后续修形。", "related": ["布线"]}
]}
```

```json
{"action": "write", "kind": "flow", "domain": "blender-modeling", "data": {"title": "从参考图到白模", "steps": [{"title": "看懂参考图", "detail": "拆解体块和比例。", "terms": ["拓扑"]}]}}
```

```json
{"action": "write", "kind": "profile", "domain": "blender-modeling", "data": {"level": "novice", "descriptionAbility": "能说清目标，但术语较少。", "evidence": ["用“表面好乱”描述拓扑问题"], "misconceptions": ["可能把拓扑和面数混为一谈（待验证）"], "preferences": ["喜欢带例句的解释"]}}
```

```json
{"action": "log", "data": {"task": "把参考图做成可编辑白模", "domainIds": ["blender-modeling"], "userWording": "帮我照着图做个模型", "ambiguities": ["只做形体还是连材质一起做"], "assumptions": ["先只做白模"], "assessment": {"level": "novice"}, "outcome": "已生成术语表并开始建模"}}
```

## 存储目录与导出文件

- 目录：`$DSH_HOME/idk`，未设置时为 `~/.dsh/idk`。
- 文件：`library.json`（数据源）、`glossary.md`（术语集）、`profile.md`（画像）、`sessions.md`（会话记录）、`README.md`（目录说明）。
- 每个写入动作自动重写 Markdown；`export` 可手动重导。
- `library.json` 损坏时工具会报错且不会覆盖原文件，此时应先备份/修复文件。

## 无插件时的降级写法

在 `~/.dsh/idk/glossary.md` 用 `references/glossary-template.md` 的结构记录；按领域分 `##` 小节，工具、术语、流程、完整任务描述依次排列。画像写在 `profile.md`，会话记录写在 `sessions.md`。
