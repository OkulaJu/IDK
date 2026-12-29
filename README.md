# IDK

> 先校准表达，再把事做成；也可以先带你探索，把概念弄懂。

> ⚠️ **实验性功能警告**：IDK 目前仍处于实验与打磨阶段，功能、数据结构、界面和交互方式都可能随时发生变化，甚至出现不兼容的调整。请先备份术语库（`~/.dsh/idk`）后再试用，并自行判断是否适合用于重要数据。

**IDK** 是一套给 DeepSeek Harness（DSH）使用的技能与插件组合，包含两个部分：

- **`idk` 技能**：当你说“idk”“我不太懂”或不知道该怎么描述需求时使用。它先判断你是在做一件事，还是只是想把一个问题弄明白：
  - **任务模式**：先做一轮简短的表达校准，再根据你的理解程度整理术语、流程、工具说明和可以直接照说的任务示例；
  - **探索模式**：当你直接问“这是什么”“能做什么”“怎么实现某个目标”时，以探索为主线直接回答，并在过程中继续完善术语库。
- **IDK 术语库插件（`dsh-idk-glossary`）**：在 DSH 左侧导航提供只读的「IDK 术语库」面板，并为 Agent 提供 `idk_library` 工具，用来在本机持续读写同一份术语库。

> 本项目是非官方社区项目，与 DeepSeek 官方无隶属关系。当前版本：**1.0.0**（Git 标签 `v1.0.0`）。

## 演示

以下截图来自运行中的 DSH 面板，使用仓库里的 Git 示例术语库（`examples/sample-library/`）。

### 术语浏览

按领域浏览术语；词条采用词典式写法，先给定义，再给浅白释义与独立例句，例句可在需要时展开。

![IDK 术语库：按领域浏览术语、定义与浅白释义](docs/demo/01-terms.png)

### 流程与术语互链

流程以编号步骤呈现，步骤涉及的术语可以直接点击，跳转到对应词条并高亮。

![IDK 术语库：流程步骤与可跳转的术语](docs/demo/02-flow.png)

### 工具说明

记录工具在本机的可用性、能力、示例、链接与相关术语。

![IDK 术语库：工具能力与可用性](docs/demo/03-tools.png)

### 任务措辞参考

每个领域提供几段第一人称的完整任务描述，可以直接照着说给 Agent 听。

![IDK 术语库：完整的任务措辞参考](docs/demo/04-tasks.png)

### 用户画像

按领域记录理解水平、描述能力、观察依据与表达偏好，用来调整讲解深浅。

![IDK 术语库：用户理解与描述能力画像](docs/demo/05-profile.png)

### 全局搜索

按术语、别名、定义、例句、流程步骤、工具与任务措辞检索，结果为字段级摘要，点击直达对应条目。

![IDK 术语库：搜索“分支”得到的字段级结果](docs/demo/06-search.png)

## 功能

### `idk` 技能

- 先判断**任务模式**还是**探索模式**：
  - 任务模式：先复述理解，用最多 3 个选择题式问题校准需求，避免一上来就做错方向；
  - 探索模式：直接提问“这是什么 / 能做什么 / 怎么实现某某目标”时，探索就是主线，先回答问题，并同步把新概念、工具、流程和任务措辞写入术语库。
- 按领域整理术语、流程、工具说明和第一人称任务措辞参考。
- 术语条目按**词典文体**撰写：客观、简洁、以词条为中心；先给定义，再给浅白释义、独立例句与例句释义，不写成聊天、教程长段或故事。
- 条目正文与例句使用**不受时间限制的表述**：不写“今天”“本次”“最近”等相对时间词，需要时间点时写绝对日期或明确版本号。
- 记录用户在各领域的理解程度、表达偏好、模糊点与假设，后续继续使用同一术语库。
- 没有安装插件时，也可以降级为直接读写 Markdown 文件。

### `dsh-idk-glossary` 插件

- **侧边栏面板「IDK 术语库」**：按领域浏览术语、流程、工具、任务措辞、用户画像与会话记录。
- **全局搜索**：按术语、别名、定义、工具名、流程步骤、任务描述搜索。
- **Agent 工具 `idk_library`**：支持 `overview / read / search / write / delete / log / export`。
- **自动导出**：每次写入后自动重写 `glossary.md`、`profile.md`、`sessions.md`，方便直接阅读或分享。
- 数据只保存在本机；面板只读，不会修改你的术语库。

## 仓库结构

```text
IDK/
├── README.md                      中文总览、演示与安装说明（本文件）
├── LICENSE                        MIT 许可证
├── package.json                   DSH 插件包清单（仓库根目录即插件包）
├── cordis.patch.yml               插件注册补丁
├── index.js                       插件 Host 端：idk_library 工具、数据读写、只读接口
├── client.js                      插件界面端：「IDK 术语库」面板
├── icon.svg                       面板图标
├── locale/                        中英文界面标题与描述
├── docs/
│   └── demo/                      运行截图：术语、流程、工具、任务、画像、搜索
├── skill/                         idk 技能源文件
│   ├── SKILL.md
│   └── references/
│       ├── library-schema.md
│       └── glossary-template.md
└── examples/
    └── sample-library/            示例术语库：Git 版本控制与协作
        ├── library.json
        └── README.md
```

## 安装

**环境要求**

- DeepSeek Harness（DSH）。本版本已在 DSH `0.4.0-rc.1` 上验证，插件包声明 `engines.dsh: ^0.4.0-rc.1`。
- 从 GitHub 安装插件需要 Git（DSH 的插件管理器会通过它获取仓库）。
- **不需要**发布或安装 npm 包；本项目目前只通过 GitHub 分发。
- 插件没有第三方依赖，也没有构建脚本。

> 仓库根目录是 DSH 插件包，`skill/` 是独立的技能源文件。**只安装插件不会自动把技能复制到技能目录**，请按下面两步分别安装。

### 第一步：安装 `idk` 技能

把仓库里的 `skill/` 目录内容复制到 DSH 的用户技能目录：

- 默认位置：`~/.dsh/skills/idk`（Windows 为 `C:\Users\<你的用户名>\.dsh\skills\idk`）
- 如果设置了 `DSH_HOME`，位置是 `$DSH_HOME/skills/idk`。

先获取仓库（如果已经下载，可以直接进入下一步）：

```powershell
git clone https://github.com/OkulaJu/IDK.git
Set-Location IDK
```

**Windows PowerShell：**

```powershell
New-Item -ItemType Directory -Force "$HOME\.dsh\skills\idk" | Out-Null
Copy-Item -Recurse -Force ".\skill\*" "$HOME\.dsh\skills\idk\"
```

**macOS / Linux：**

```bash
mkdir -p ~/.dsh/skills/idk
cp -R ./skill/. ~/.dsh/skills/idk/
```

如果使用了自定义的 `DSH_HOME`，请把命令中的 `$HOME\.dsh` / `~/.dsh` 换成对应的 `$DSH_HOME` / `$DSH_HOME` 路径。安装完成后开启一个新会话，`idk` 技能就能被识别。

### 第二步：安装 `dsh-idk-glossary` 插件

**方式 A：在 DSH 界面中安装（推荐）**

1. 打开 DSH 左侧的 **Plugins（插件）** 页面。
2. 在安装入口选择从 GitHub / Git 地址安装。
3. 填入安装目标：

   ```text
   github:OkulaJu/IDK
   ```

4. 安装并启用。成功后左侧导航会出现「IDK 术语库」，Agent 也能使用 `idk_library` 工具。如果界面没有立即出现，可以重启 DSH 或刷新页面。

**方式 B：使用 DSH 命令行（如果已安装 `dsh` 命令）**

```powershell
dsh plugin --profile desktop add github:OkulaJu/IDK
```

使用 Web 版或其他 profile 时，把 `desktop` 换成实际的 profile 名（例如 `web`）。

**本地调试**：如果把仓库克隆到了本机，也可以在 DSH 插件页中把安装目标填成该仓库的绝对路径（例如 `D:\path\to\IDK`），直接安装本地目录。

安装后可以这样使用：

1. 在对话里说 `idk 我想……`，或直接问 `idk，这是什么 / 能做什么 / 怎么实现……`，或明确要求使用 `idk` 技能。
2. 任务模式下，Agent 会先做一轮简短校准，再把整理好的术语、流程、工具和任务措辞写入本机术语库；探索模式下，Agent 先回答问题，并在回答过程中把相关术语、流程、工具和任务措辞写入或更新到术语库。
3. 点击左侧导航栏的 **IDK 术语库**，在只读面板中浏览；数据更新后点右上角“刷新”，或切回窗口时会自动重新读取。
4. 面板只读；修改内容请通过 Agent 的 `idk_library` 工具，或直接编辑 `library.json`（建议先备份）。

## 术语库数据位置

默认目录：`$DSH_HOME/idk`；未设置 `DSH_HOME` 时是 `~/.dsh/idk`（Windows 为 `C:\Users\<用户名>\.dsh\idk`）。

| 文件 | 说明 |
| --- | --- |
| `library.json` | 唯一数据源（领域、术语、流程、工具、任务、画像、会话） |
| `glossary.md` | 自动导出的完整术语集 |
| `profile.md` | 自动导出的用户理解与描述能力画像 |
| `sessions.md` | 自动导出的会话评估记录 |
| `README.md` | 术语库目录说明 |

可以在插件配置中指定 `storeDir`（绝对路径或 `~` 开头）来修改存储位置，例如：

```yaml
- id: idk-glossary
  name: 'dsh-idk-glossary'
  config:
    storeDir: 'D:\my-notes\idk'
```

## 示例数据

[`examples/sample-library/`](examples/sample-library/README.md) 是一份以“Git 版本控制与协作”为主题的示例术语库，用来展示术语、流程、工具、任务措辞、画像和会话记录的数据结构。上方演示截图即由这份示例数据生成。

要预览示例，可以把 [`examples/sample-library/library.json`](examples/sample-library/library.json) 复制到一个单独的目录（不要覆盖你的 `~/.dsh/idk/library.json`），再把插件的 `storeDir` 指向那个目录。

## 数据与存储

- 术语库只保存在本机，面板通过需要 DSH 登录态的本机接口读取，不发送到外部服务。
- 使用过程中，`idk` 技能会把你的理解程度、表达偏好、模糊点、假设和会话结果记录在本机术语库中，请按需自行备份或清理。
- 停用或卸载插件不会删除术语库文件。
- 面板只读，不支持在界面内直接增删改；`idk_library` 的 `delete` 操作不可恢复。

## 版本

- `1.0.0`：首个公开版本，包含 `idk` 技能与 `dsh-idk-glossary` 插件，以及示例术语库。
- Git 标签：`v1.0.0`。

## 许可证

本项目采用 [MIT License](LICENSE)。
