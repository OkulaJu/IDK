window.__ModuleLoader__.load({
  id: 'dsh-idk-glossary',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useRef, useState } = React

    const NS = 'idk-glossary'
    const PANEL_ID = 'idk-glossary'
    const API = '/idk-glossary/library.json'
    const FAVORITE_API = '/idk-glossary/favorite'
    const SETTINGS_API = '/idk-glossary/settings'
    const PROFILE = '__profile__'
    const SESSIONS = '__sessions__'
    const FAVORITES = '__favorites__'
    const HOME = '__home__'
    const TAB_KEYS = ['terms', 'flows', 'tools', 'tasks']

    const ORGANIZE_PROMPT = [
      '请对 IDK 术语库执行一次统一整理（维护模式），完成后用简短中文汇报改动摘要。',
      '',
      '要求：',
      '1. 读取：先调用 idk_library {action:"overview"} 与 {action:"read", all:true} 获取全库；需要时可查看 ~/.dsh/idk/library.json。',
      '2. 基础领域：领域只能是基础学科或通用领域（如乐理、音乐文件编辑操作、音频加工、画面制作、版本控制、需求分析等）。发现具体任务/项目专用领域或杂项领域时，把条目拆分迁移到多个基础领域；合并重复或近义领域。不要制造“任务专用领域”，任务和流程用多个 domainIds 关联相关基础领域。',
      '3. 查重合并：对术语、工具查重（同名、别名重叠、定义同义、仅中英文差异）。用 idk_library 的 merge 动作把重复项并入信息更完整的目标条目，把它项名称加入 aliases，补全缺失字段；merge 会自动修复 relatedIds、流程步骤引用和收藏。不要直接删除仍有信息的重复项。',
      '4. 修订补全：术语按词典体：客观、简洁、以词条为中心；定义→浅白释义→独立例句→简短例句释义。修正冗余、口语化、含糊或循环的定义，补全缺失的 definition / explain / example / exampleResult；所有条目保持时间中性，不写“今天、昨天、本次、上次、目前、最近、刚刚”等相对时间词。保留并维护用户收藏。',
      '5. 分类关联：确认每个术语的 domainId 正确；流程与任务措辞通过多个 domainIds 关联所涉及的基础领域（至少一个）；修正相关术语和工具引用，不要留下悬空引用。',
      '6. 写入：使用 idk_library 的 write（混合批量 items:[{kind,data}] 或单条 kind+data）、merge、delete 等动作；先合并重复、再更新文本。全部改动必须写回术语库。不要新建画像或会话记录，除非确有明显需要；不要改动凭据、版本号或无关文件。',
      '7. 收尾：再次调用 idk_library {action:"overview"}，简短列出合并、拆分、补全、修正的主要结果和仍不确定的问题；不要编造。',
    ].join('\n')

    const DICT = {
      zh: {
        panel: 'IDK 术语库',
        title: 'IDK 术语库',
        subtitle: '把话说明白，再把事做成',
        searchPlaceholder: '搜索术语、工具、任务…',
        searchLabel: '搜索术语库',
        clearSearch: '清空搜索',
        refresh: '刷新',
        refreshing: '刷新中',
        loading: '正在读取术语库…',
        retry: '重试',
        updated: '更新于',
        stats: '{domains} 个领域 · {terms} 个术语 · {flows} 个流程',
        storeLabel: '知识库位置',
        domainsHeading: '领域',
        noDomains: '还没有领域',
        profile: '用户画像',
        sessions: '会话记录',
        favorites: '收藏',
        navLabel: '术语库导航',
        tabsLabel: '领域内容',
        levelLabel: '讲解深浅',
        terms: '术语',
        flows: '流程',
        tools: '工具',
        tasks: '任务措辞',
        domainStats: '{terms} 个术语 · {flows} 个流程 · {tools} 个工具 · {tasks} 条任务措辞',
        noTerms: '这个领域还没有术语。',
        noFlows: '这个领域还没有流程。',
        noTools: '这个领域还没有工具记录。',
        noTasks: '这个领域还没有任务措辞参考。',
        emptyTitle: '术语库还是空的',
        emptyBody: '回到对话里说一句 idk，或直接调用 idk 技能；Agent 会为本次任务整理术语、流程和参考说法，并把它们记到这里。',
        emptyExample: '“idk，我想做……但不太确定该怎么描述。”',
        footer: '在对话里说 idk，让 Agent 补充或更新 · 可收藏条目、可开关隐式收集 · 数据仅保存在本机',
        explain: '通俗解释',
        example: '例句',
        exampleResult: '例句结果',
        exampleImage: '图示',
        related: '相关术语',
        installed: '当前环境可用',
        notInstalled: '当前环境未安装',
        unknownInstalled: '可用性待核实',
        capabilities: '能做什么',
        examplesLabel: '示例',
        links: '链接',
        noProfile: '还没有记录你的理解水平与表达偏好。用过 idk 技能后，Agent 会把观察和评估记在这里。',
        profileSummary: '总评',
        profileNotes: '备注',
        profileDomains: '分领域评估',
        noProfileDomains: '尚无分领域的评估记录。',
        level: '当前理解水平',
        descAbility: '描述能力',
        evidence: '观察依据',
        misconceptions: '可能的误解 / 待验证',
        preferences: '表达偏好',
        unassessedLevel: '未评估',
        unrecorded: '未记录',
        noSessions: '还没有会话记录。',
        sRelatedDomains: '相关领域',
        sUserWording: '用户原话 / 措辞',
        sAmbiguities: '当时的模糊点',
        sAssumptions: '采用的假设',
        sAssessment: '本轮评估',
        sOutcome: '结果 / 后续',
        searchTitle: '搜索结果',
        searchSummary: '找到 {n} 条结果',
        searchNoResult: '没有找到相关内容。换个词试试，例如工具名、英文缩写或任务里的名词。',
        searchLimit: '仅显示前 {n} 条，可以再精确一点。',
        kindTerm: '术语',
        kindFlow: '流程',
        kindTool: '工具',
        kindTask: '任务',
        jumpTerm: '查看术语：{term}',
        exampleSection: '例句与结果',
        step: '步骤 {n}',
        fieldDefinition: '定义',
        fieldExplain: '通俗解释',
        fieldExample: '例句',
        fieldExampleResult: '例句结果',
        fieldAliases: '别名 / 原文',
        levelNovice: '初学',
        levelBasic: '基础',
        levelIntermediate: '进阶',
        levelAdvanced: '熟练',
        tags: '标签',
        addFavorite: '收藏条目',
        removeFavorite: '取消收藏',
        favoritesEmpty: '还没有收藏条目。在术语、流程、工具或任务卡片上点击星标即可收藏。',
        favoritesHint: '收藏会同步写入本机术语库，方便日后快速回看。',
        openEntry: '查看条目',
        organize: '统一整理',
        organizeTitle: '统一整理术语库',
        organizeWarning: '统一整理会调用 Agent 使用模型额度，可能产生费用或消耗你的额度。整理需要一些时间，确认后会在新会话中开始。是否继续？',
        organizeDetail: 'Agent 会查重合并、修正错误、优化基础领域分类、精简多余赘述，并补全不清楚的表达。主界面会切到新会话，进度可在那里查看。',
        cancel: '取消',
        continueOrganize: '继续并调用 Agent',
        starting: '正在启动…',
        organizeFailed: '无法启动整理：{error}',
        favoriteFailed: '收藏操作失败：{error}',
        organizeUnavailable: '当前环境暂不支持启动整理会话。',
        implicitLabel: '隐式收集',
        implicitHint: '开启后，每个普通对话轮次都会注入一次仅当轮有效的隐式收集指引；修改从下一轮开始生效。',
        implicitFailed: '切换隐式收集失败：{error}',
      },
      en: {
        panel: 'IDK glossary',
        title: 'IDK glossary',
        subtitle: 'Say what you mean, then get it done',
        searchPlaceholder: 'Search terms, tools, tasks…',
        searchLabel: 'Search the glossary',
        clearSearch: 'Clear search',
        refresh: 'Refresh',
        refreshing: 'Refreshing',
        loading: 'Reading the glossary…',
        retry: 'Retry',
        updated: 'Updated',
        stats: 'Domains: {domains} · Terms: {terms} · Flows: {flows}',
        storeLabel: 'Library location',
        domainsHeading: 'Domains',
        noDomains: 'No domains yet',
        profile: 'Learner profile',
        sessions: 'Session notes',
        favorites: 'Favorites',
        navLabel: 'Glossary navigation',
        tabsLabel: 'Domain content',
        levelLabel: 'Explanation depth',
        terms: 'Terms',
        flows: 'Flows',
        tools: 'Tools',
        tasks: 'Task phrasing',
        domainStats: 'Terms: {terms} · Flows: {flows} · Tools: {tools} · Task phrasing: {tasks}',
        noTerms: 'No terms in this domain yet.',
        noFlows: 'No flows in this domain yet.',
        noTools: 'No tools recorded in this domain yet.',
        noTasks: 'No task phrasing examples in this domain yet.',
        emptyTitle: 'The glossary is still empty',
        emptyBody: 'Go back to the conversation and say idk, or invoke the idk skill directly. The agent will prepare the terms, flows, and phrasing references for this task and record them here.',
        emptyExample: '“idk, I want to … but I am not sure how to describe it.”',
        footer: 'Say idk in a conversation to add or update entries · favorite entries and toggle implicit collection · data stays on this machine',
        explain: 'In plain words',
        example: 'Example',
        exampleResult: 'Example result',
        exampleImage: 'Illustration',
        related: 'Related terms',
        installed: 'Available here',
        notInstalled: 'Not installed here',
        unknownInstalled: 'Availability not verified',
        capabilities: 'What it can do',
        examplesLabel: 'Examples',
        links: 'Links',
        noProfile: 'No notes on your understanding or expression preferences yet. Once you use the idk skill, the agent records its observations and assessments here.',
        profileSummary: 'Overall summary',
        profileNotes: 'Notes',
        profileDomains: 'Per-domain assessment',
        noProfileDomains: 'No per-domain assessment yet.',
        level: 'Current understanding',
        descAbility: 'Description ability',
        evidence: 'Evidence',
        misconceptions: 'Possible misconceptions / to verify',
        preferences: 'Expression preferences',
        unassessedLevel: 'Not assessed',
        unrecorded: 'Not recorded',
        noSessions: 'No session notes yet.',
        sRelatedDomains: 'Related domains',
        sUserWording: 'User wording',
        sAmbiguities: 'Ambiguities at the time',
        sAssumptions: 'Assumptions used',
        sAssessment: 'Assessment for this round',
        sOutcome: 'Outcome / follow-up',
        searchTitle: 'Search results',
        searchSummary: '{n} results',
        searchNoResult: 'Nothing matched. Try another word, such as a tool name, an abbreviation, or a noun from your task.',
        searchLimit: 'Showing the first {n} results. Try a more specific query.',
        kindTerm: 'Term',
        kindFlow: 'Flow',
        kindTool: 'Tool',
        kindTask: 'Task',
        jumpTerm: 'View term: {term}',
        exampleSection: 'Examples & results',
        step: 'Step {n}',
        fieldDefinition: 'Definition',
        fieldExplain: 'In plain words',
        fieldExample: 'Example',
        fieldExampleResult: 'Example result',
        fieldAliases: 'Aliases / original',
        levelNovice: 'Novice',
        levelBasic: 'Basic',
        levelIntermediate: 'Intermediate',
        levelAdvanced: 'Advanced',
        tags: 'Tags',
        addFavorite: 'Add to favorites',
        removeFavorite: 'Remove from favorites',
        favoritesEmpty: 'No favorites yet. Use the star button on a term, flow, tool, or task card to add one.',
        favoritesHint: 'Favorites are stored in the local glossary so you can return to them quickly.',
        openEntry: 'Open entry',
        organize: 'Tidy up',
        organizeTitle: 'Tidy up the glossary',
        organizeWarning: 'Tidying up calls an agent and consumes model quota; it may incur charges or use up your allowance. It takes some time and starts in a new session after you confirm. Continue?',
        organizeDetail: 'The agent merges duplicates, fixes errors, improves foundational-domain classification, trims redundant wording, and completes unclear explanations. The main area switches to the new session so you can follow progress there.',
        cancel: 'Cancel',
        continueOrganize: 'Continue and call the agent',
        starting: 'Starting…',
        organizeFailed: 'Could not start the tidy-up: {error}',
        favoriteFailed: 'Favorite update failed: {error}',
        organizeUnavailable: 'This environment cannot start a tidy-up session.',
        implicitLabel: 'Implicit collection',
        implicitHint: 'When on, each ordinary conversation turn receives a turn-scoped collection guide; changes take effect on the next turn.',
        implicitFailed: 'Could not change implicit collection: {error}',
      },
    }

    const CSS = `
.idk-root { flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); box-sizing: border-box; }
.idk-root * { box-sizing: border-box; }
.idk-root button, .idk-root input { font-family: inherit; }
.idk-root button:focus-visible, .idk-root a:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.idk-page { width: 100%; max-width: 1180px; margin: 0 auto; padding: 26px 32px 40px; font-size: 14px; line-height: 1.55; }
.idk-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px 24px; flex-wrap: wrap; margin-bottom: 14px; }
.idk-heading { display: flex; align-items: center; gap: 12px; min-width: 0; }
.idk-heading-icon { width: 42px; height: 42px; border-radius: 12px; display: flex; align-items: center; justify-content: center; color: var(--dsw-alias-brand-primary); background: var(--dsw-alias-bg-layer-2); border: 1px solid var(--dsw-alias-border-l1); flex: none; }
.idk-title { margin: 0; font-size: 20px; line-height: 1.3; font-weight: 600; letter-spacing: .01em; }
.idk-subtitle { margin: 2px 0 0; font-size: 13px; color: var(--dsw-alias-label-secondary); }
.idk-header-side { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; flex: 1 1 420px; justify-content: flex-end; }
.idk-search { display: flex; align-items: center; gap: 8px; height: 34px; padding: 0 10px; border-radius: 9px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-secondary); min-width: 200px; flex: 1 1 220px; max-width: 360px; }
.idk-search:focus-within { border-color: var(--dsw-alias-brand-primary); }
.idk-search-input { all: unset; flex: 1; min-width: 0; color: var(--dsw-alias-label-primary); font-size: 13px; height: 100%; }
.idk-search-input::placeholder { color: var(--dsw-alias-label-secondary); opacity: .85; }
.idk-search-input::-webkit-search-cancel-button { display: none; }
.idk-search-clear { all: unset; display: flex; align-items: center; justify-content: center; width: 22px; height: 22px; border-radius: 50%; cursor: pointer; color: var(--dsw-alias-label-secondary); font-size: 16px; line-height: 1; flex: none; }
.idk-search-clear:hover { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
.idk-btn { all: unset; display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 34px; padding: 0 12px; border-radius: 9px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); font-size: 13px; cursor: pointer; white-space: nowrap; flex: none; }
.idk-btn:hover { background: var(--dsw-alias-bg-layer-2); }
.idk-btn:disabled { opacity: .6; cursor: default; }
.idk-btn-primary { border-color: var(--dsw-alias-brand-primary); color: var(--dsw-alias-brand-primary); font-weight: 600; }
.idk-btn-ghost { border-color: transparent; background: transparent; }
.idk-switch { display: inline-flex; align-items: center; gap: 8px; height: 34px; padding: 0 2px 0 6px; color: var(--dsw-alias-label-secondary); font-size: 13px; white-space: nowrap; flex: none; }
.idk-switch-label { color: var(--dsw-alias-label-secondary); }
.idk-switch-btn { all: unset; position: relative; display: inline-flex; align-items: center; width: 38px; height: 22px; padding: 2px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 999px; background: var(--dsw-alias-bg-layer-2); cursor: pointer; flex: none; box-sizing: border-box; }
.idk-switch-btn:hover { border-color: var(--dsw-alias-label-secondary); }
.idk-switch-btn[aria-checked="true"] { background: var(--dsw-alias-brand-primary); border-color: var(--dsw-alias-brand-primary); }
.idk-switch-btn:disabled { opacity: .6; cursor: default; }
.idk-switch-thumb { width: 16px; height: 16px; border-radius: 50%; background: var(--dsw-alias-bg-base); transition: transform .15s ease; }
.idk-switch-btn[aria-checked="true"] .idk-switch-thumb { transform: translateX(16px); }
.idk-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 10px; font-size: 12.5px; color: var(--dsw-alias-label-secondary); margin-bottom: 18px; }
.idk-meta-dot { opacity: .55; }
.idk-meta-path { display: inline-flex; align-items: center; max-width: 100%; padding: 2px 8px; border-radius: 6px; background: var(--dsw-alias-bg-layer-2); font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 12px; overflow-wrap: anywhere; }
.idk-banner { display: flex; align-items: center; gap: 10px; padding: 10px 12px; margin-bottom: 14px; border-radius: 10px; border: 1px solid var(--dsw-alias-state-error-primary); color: var(--dsw-alias-state-error-primary); background: var(--dsw-alias-bg-layer-1); font-size: 13px; }
.idk-banner > span { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.idk-confirm { margin-bottom: 16px; padding: 14px 16px; border-radius: 12px; border: 1px solid var(--dsw-alias-state-warn-primary); background: var(--dsw-alias-bg-layer-1); display: flex; flex-direction: column; gap: 8px; }
.idk-confirm-title { margin: 0; font-size: 15px; font-weight: 600; color: var(--dsw-alias-state-warn-primary); }
.idk-confirm-warning { margin: 0; font-size: 13.5px; overflow-wrap: anywhere; }
.idk-confirm-detail { margin: 0; font-size: 12.5px; color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
.idk-confirm-error { margin: 0; font-size: 12.5px; color: var(--dsw-alias-state-error-primary); overflow-wrap: anywhere; }
.idk-confirm-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 4px; }
.idk-layout { display: grid; grid-template-columns: 232px minmax(0, 1fr); gap: 20px; align-items: start; }
.idk-nav { position: sticky; top: 0; display: flex; flex-direction: column; gap: 2px; padding: 10px; border-radius: 14px; background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l1); }
.idk-nav-heading { font-size: 12px; font-weight: 600; color: var(--dsw-alias-label-secondary); padding: 4px 8px 6px; letter-spacing: .04em; }
.idk-nav-item { all: unset; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px; border-radius: 8px; cursor: pointer; color: var(--dsw-alias-label-primary); font-size: 13.5px; min-width: 0; }
.idk-nav-item:hover { background: var(--dsw-alias-bg-layer-2); }
.idk-nav-item-active { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-brand-primary); font-weight: 600; }
.idk-nav-item-main { display: flex; align-items: center; gap: 8px; min-width: 0; }
.idk-nav-item-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.idk-nav-icon { display: flex; align-items: center; justify-content: center; width: 18px; flex: none; }
.idk-nav-count { flex: none; font-size: 12px; padding: 1px 7px; border-radius: 999px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); font-weight: 500; }
.idk-nav-item-active .idk-nav-count { background: var(--dsw-alias-bg-base); color: inherit; }
.idk-nav-divider { height: 1px; background: var(--dsw-alias-border-l1); margin: 6px 4px; }
.idk-nav-empty { margin: 0; padding: 6px 8px 8px; font-size: 12px; color: var(--dsw-alias-label-secondary); }
.idk-content { min-width: 0; }
.idk-domain-head { margin-bottom: 4px; }
.idk-domain-title-row { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.idk-domain-title { margin: 0; font-size: 17px; font-weight: 600; overflow-wrap: anywhere; }
.idk-badge { display: inline-flex; align-items: center; height: 22px; padding: 0 8px; border-radius: 999px; font-size: 12px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); border: 1px solid var(--dsw-alias-border-l1); white-space: nowrap; }
.idk-domain-summary { margin: 8px 0 0; color: var(--dsw-alias-label-secondary); font-size: 13.5px; overflow-wrap: anywhere; white-space: pre-wrap; }
.idk-domain-stats { margin: 6px 0 0; color: var(--dsw-alias-label-secondary); font-size: 12.5px; }
.idk-tabs { display: flex; gap: 2px; padding: 4px; margin: 14px 0; border-radius: 11px; background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l1); width: fit-content; max-width: 100%; overflow-x: auto; }
.idk-tab { all: unset; display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 8px; font-size: 13px; color: var(--dsw-alias-label-secondary); cursor: pointer; white-space: nowrap; }
.idk-tab:hover { color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-layer-2); }
.idk-tab-active { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-brand-primary); font-weight: 600; }
.idk-tab-count { font-size: 11.5px; opacity: .75; font-weight: 500; }
.idk-term-list, .idk-stack { display: flex; flex-direction: column; gap: 10px; }
.idk-card { background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; padding: 14px 16px; min-width: 0; }
.idk-card:focus { outline: none; }
.idk-card-focus { border-color: var(--dsw-alias-brand-primary); box-shadow: 0 0 0 1px var(--dsw-alias-brand-primary); }
.idk-term-head-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.idk-term-head { display: flex; align-items: baseline; flex-wrap: wrap; gap: 6px 8px; min-width: 0; }
.idk-term-name { margin: 0; font-size: 15px; font-weight: 600; line-height: 1.4; overflow-wrap: anywhere; }
.idk-term-aliases { font-size: 12.5px; color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
.idk-tag { display: inline-flex; align-items: center; height: 20px; padding: 0 6px; border-radius: 5px; font-size: 11.5px; line-height: 1; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); }
.idk-term-def { margin: 8px 0 0; font-size: 14px; overflow-wrap: anywhere; white-space: pre-wrap; }
.idk-field { display: flex; flex-direction: column; gap: 2px; margin-top: 8px; min-width: 0; }
.idk-field-label { font-size: 12px; color: var(--dsw-alias-label-secondary); font-weight: 600; letter-spacing: .02em; }
.idk-field-text, .idk-card-desc { margin: 0; font-size: 13.5px; color: var(--dsw-alias-label-primary); overflow-wrap: anywhere; white-space: pre-wrap; }
.idk-card-desc { margin-top: 6px; color: var(--dsw-alias-label-secondary); }
.idk-example { margin-top: 10px; padding: 10px 12px; border-radius: 9px; background: var(--dsw-alias-bg-layer-2); }
.idk-example > summary { cursor: pointer; font-size: 12px; font-weight: 600; letter-spacing: .02em; color: var(--dsw-alias-label-secondary); }
.idk-example > summary:hover { color: var(--dsw-alias-label-primary); }
.idk-example[open] > summary { margin-bottom: 2px; }
.idk-example .idk-field { margin-top: 0; }
.idk-example[open] .idk-field:first-of-type { margin-top: 8px; }
.idk-example .idk-field + .idk-field { margin-top: 8px; }
.idk-term-foot { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; margin-top: 10px; }
.idk-chip-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 8px; }
.idk-term-foot .idk-chip-row { margin-top: 0; }
.idk-chip { display: inline-flex; align-items: center; max-width: 100%; padding: 2px 8px; border-radius: 6px; border: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font-size: 12.5px; line-height: 1.5; overflow-wrap: anywhere; }
.idk-chip-btn { cursor: pointer; color: var(--dsw-alias-brand-primary); border-color: var(--dsw-alias-brand-primary); }
.idk-chip-btn:hover { background: var(--dsw-alias-bg-layer-2); }
.idk-chip-tool { color: var(--dsw-alias-label-secondary); }
.idk-chip-tag { border-color: transparent; background: transparent; padding-left: 0; padding-right: 0; color: var(--dsw-alias-label-secondary); }
.idk-pill { display: inline-flex; align-items: center; gap: 5px; height: 22px; padding: 0 8px; border-radius: 999px; font-size: 12px; border: 1px solid var(--dsw-alias-border-l1); white-space: nowrap; }
.idk-pill::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: currentColor; flex: none; }
.idk-pill-ok { color: var(--dsw-alias-state-success-primary); }
.idk-pill-warn { color: var(--dsw-alias-state-warn-primary); }
.idk-pill-idle { color: var(--dsw-alias-label-secondary); }
.idk-card-title { margin: 0; font-size: 15px; font-weight: 600; overflow-wrap: anywhere; }
.idk-card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.idk-card-head-main { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; min-width: 0; }
.idk-list { margin: 6px 0 0; padding-left: 18px; display: flex; flex-direction: column; gap: 3px; font-size: 13.5px; }
.idk-list li { overflow-wrap: anywhere; white-space: pre-wrap; }
.idk-link { color: var(--dsw-alias-brand-primary); text-decoration: none; word-break: break-all; }
.idk-link:hover { text-decoration: underline; }
.idk-mono { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 12px; overflow-wrap: anywhere; }
.idk-flow { list-style: none; margin: 12px 0 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
.idk-flow-step { display: flex; gap: 10px; align-items: flex-start; }
.idk-flow-index { flex: none; width: 22px; height: 22px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 600; color: var(--dsw-alias-brand-primary); background: var(--dsw-alias-bg-layer-2); border: 1px solid var(--dsw-alias-border-l1); margin-top: 1px; }
.idk-flow-body { flex: 1; min-width: 0; }
.idk-flow-title { font-weight: 600; font-size: 13.5px; overflow-wrap: anywhere; }
.idk-sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
.idk-empty-note { margin: 0; padding: 22px 16px; text-align: center; color: var(--dsw-alias-label-secondary); font-size: 13px; border: 1px dashed var(--dsw-alias-border-l2); border-radius: 12px; background: var(--dsw-alias-bg-layer-1); }
.idk-empty { margin: 28px auto 0; max-width: 560px; padding: 30px 28px; text-align: center; border-radius: 16px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); display: flex; flex-direction: column; align-items: center; gap: 8px; }
.idk-empty-art { width: 64px; height: 64px; border-radius: 18px; display: flex; align-items: center; justify-content: center; color: var(--dsw-alias-brand-primary); background: var(--dsw-alias-bg-layer-2); margin-bottom: 4px; }
.idk-empty h2 { margin: 0; font-size: 17px; font-weight: 600; }
.idk-empty p { margin: 0; font-size: 13.5px; color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
.idk-empty-example { margin-top: 6px; padding: 8px 12px; border-radius: 8px; background: var(--dsw-alias-bg-layer-2); font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 12.5px; color: var(--dsw-alias-label-primary); overflow-wrap: anywhere; }
.idk-empty-path { font-size: 12px; }
.idk-loading { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 60px 0; color: var(--dsw-alias-label-secondary); font-size: 13px; }
.idk-spinner { width: 16px; height: 16px; border-radius: 50%; border: 2px solid var(--dsw-alias-border-l2); border-top-color: var(--dsw-alias-brand-primary); flex: none; animation: idk-spin .8s linear infinite; }
.idk-spin { animation: idk-spin .9s linear infinite; }
@keyframes idk-spin { to { transform: rotate(360deg); } }
.idk-footer { margin-top: 28px; text-align: center; font-size: 12px; color: var(--dsw-alias-label-secondary); }
.idk-quote { margin: 0; padding: 8px 12px; border-left: 2px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-2); border-radius: 0 8px 8px 0; font-size: 13px; white-space: pre-wrap; overflow-wrap: anywhere; }
.idk-search-head { margin: 0 0 10px; font-size: 13px; color: var(--dsw-alias-label-secondary); }
.idk-hit { display: flex; flex-direction: column; gap: 4px; width: 100%; text-align: left; padding: 12px 14px; border-radius: 12px; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); cursor: pointer; font-size: 13px; }
.idk-hit:hover { background: var(--dsw-alias-bg-layer-2); }
.idk-hit-head { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.idk-hit-title { font-weight: 600; font-size: 14px; overflow-wrap: anywhere; }
.idk-hit-kind { font-size: 11.5px; padding: 1px 6px; border-radius: 5px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); }
.idk-hit-domain { font-size: 12px; color: var(--dsw-alias-label-secondary); }
.idk-hit-snippet { font-size: 12.5px; color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
.idk-qa { margin-top: 10px; }
.idk-assessment > .idk-field { margin-top: 6px; }
.idk-assessment-levels { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
.idk-fav { all: unset; display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 8px; cursor: pointer; color: var(--dsw-alias-label-secondary); flex: none; }
.idk-fav:hover { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
.idk-fav-on { color: var(--dsw-alias-state-warn-primary); }
.idk-fav-on:hover { color: var(--dsw-alias-state-warn-primary); }
.idk-fav:disabled { opacity: .55; cursor: default; }
.idk-fav-stack { display: flex; align-items: center; gap: 4px; flex: none; }
.idk-link-btn { all: unset; cursor: pointer; color: var(--dsw-alias-brand-primary); font-weight: 600; overflow-wrap: anywhere; }
.idk-link-btn:hover { text-decoration: underline; }
.idk-fav-snippet { margin: 6px 0 0; font-size: 13px; color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; white-space: pre-wrap; }
.idk-fav-domains { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
.idk-fav-hint { margin: 0 0 12px; font-size: 12.5px; color: var(--dsw-alias-label-secondary); }
@media (max-width: 820px) {
  .idk-page { padding: 18px 16px 32px; }
  .idk-layout { grid-template-columns: 1fr; gap: 14px; }
  .idk-nav { position: static; flex-direction: row; flex-wrap: wrap; align-items: center; }
  .idk-nav-heading { flex: 0 0 100%; padding-bottom: 2px; }
  .idk-nav-item { justify-content: flex-start; }
  .idk-nav-divider { display: none; }
  .idk-header-side { flex: 1 1 100%; justify-content: flex-start; }
  .idk-search { max-width: none; }
}
:root[data-platform='darwin'] .idk-page { padding-top: calc(26px + var(--dsh-frame-top-clearance, 48px)); }
@media (prefers-reduced-motion: reduce) {
  .idk-spinner, .idk-spin { animation: none; }
  .idk-switch-btn, .idk-switch-thumb { transition: none; }
}
`

    /* ----------------------------- helpers ----------------------------- */

    function cx() {
      let out = ''
      for (let i = 0; i < arguments.length; i++) {
        const v = arguments[i]
        if (v) out += (out ? ' ' : '') + v
      }
      return out
    }

    function formatTime(iso) {
      if (!iso) return '—'
      const d = new Date(iso)
      if (Number.isNaN(d.getTime())) return String(iso)
      const p = n => String(n).padStart(2, '0')
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
    }

    function list(v) {
      return Array.isArray(v) ? v.filter(x => x !== null && x !== undefined && x !== '') : []
    }

    function records(map) {
      if (!map || typeof map !== 'object' || Array.isArray(map)) return []
      return Object.entries(map).map(([id, value]) => ({ id, ...value }))
    }

    function excerpt(value, max) {
      const s = String(value || '').replace(/\s+/g, ' ').trim()
      return s.length > max ? s.slice(0, max) + '…' : s
    }

    function levelLabel(t, value) {
      const key = String(value || '').toLowerCase()
      if (key === 'novice') return t('levelNovice')
      if (key === 'basic') return t('levelBasic')
      if (key === 'intermediate') return t('levelIntermediate')
      if (key === 'advanced') return t('levelAdvanced')
      return value ? String(value) : t('unassessedLevel')
    }

    function isHttpUrl(value) {
      return /^https?:\/\//i.test(String(value || ''))
    }

    function domainTitle(library, id) {
      return library && library.domains && library.domains[id] ? library.domains[id].title : String(id || '')
    }

    function termTitle(library, id) {
      return library && library.terms && library.terms[id] ? library.terms[id].term : String(id || '')
    }

    function toolTitle(library, id) {
      return library && library.tools && library.tools[id] ? library.tools[id].name : String(id || '')
    }

    function associatedToolIds(library, domainId) {
      const set = new Set()
      if (!library) return set
      for (const term of Object.values(library.terms || {})) {
        if (term.domainId !== domainId) continue
        for (const id of list(term.toolIds)) if (library.tools && library.tools[id]) set.add(id)
      }
      for (const flow of Object.values(library.flows || {})) {
        if (!list(flow.domainIds).includes(domainId)) continue
        for (const step of list(flow.steps)) for (const id of list(step.toolIds)) if (library.tools && library.tools[id]) set.add(id)
      }
      return set
    }

    function domainForTool(library, toolId) {
      if (!library) return null
      for (const term of Object.values(library.terms || {})) {
        if (term.domainId && list(term.toolIds).includes(toolId)) return term.domainId
      }
      for (const flow of Object.values(library.flows || {})) {
        if (list(flow.steps).some(step => list(step.toolIds).includes(toolId))) return list(flow.domainIds)[0] || null
      }
      return null
    }

    function favoriteKey(kind, id) {
      return kind + ':' + id
    }

    /* ------------------------------ glyphs ----------------------------- */

    function Svg({ size = 16, className, children, filled }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: filled ? 'currentColor' : 'none', stroke: 'currentColor',
        strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round',
        'aria-hidden': true, focusable: 'false', className,
        style: { display: 'block', flex: 'none' },
      }, children)
    }
    function BookGlyph({ size = 20 }) {
      return h(Svg, { size },
        h('path', { d: 'M12 6.5C9.5 4.9 6.5 4.4 3.5 5.5V18.5C6.5 17.4 9.5 17.9 12 19.5C14.5 17.9 17.5 17.4 20.5 18.5V5.5C17.5 4.4 14.5 4.9 12 6.5Z' }),
        h('path', { d: 'M12 6.5V19.5' }))
    }
    function SearchGlyph({ size = 16 }) {
      return h(Svg, { size }, h('circle', { cx: 11, cy: 11, r: 6.5 }), h('path', { d: 'M20 20L16 16' }))
    }
    function RefreshGlyph({ size = 16, className }) {
      return h(Svg, { size, className },
        h('path', { d: 'M20 11A8 8 0 0 0 6.3 6.3L4 8.5' }), h('path', { d: 'M4 4V8.5H8.5' }),
        h('path', { d: 'M4 13A8 8 0 0 0 17.7 17.7L20 15.5' }), h('path', { d: 'M20 20V15.5H15.5' }))
    }
    function UserGlyph({ size = 16 }) {
      return h(Svg, { size }, h('circle', { cx: 12, cy: 8.5, r: 3.6 }), h('path', { d: 'M5 20C5.8 16.2 8.4 14.2 12 14.2C15.6 14.2 18.2 16.2 19 20' }))
    }
    function HistoryGlyph({ size = 16 }) {
      return h(Svg, { size }, h('circle', { cx: 12, cy: 12, r: 8.5 }), h('path', { d: 'M12 7.5V12L15.3 14' }))
    }
    function StarGlyph({ size = 16, filled }) {
      return h(Svg, { size, filled },
        h('path', { d: 'M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.6 9.7l5.8-.8L12 3.6z' }),
        filled ? null : null)
    }
    function SparkleGlyph({ size = 16 }) {
      return h(Svg, { size },
        h('path', { d: 'M11 3l1.7 4.6L17.3 9l-4.6 1.4L11 15l-1.7-4.6L4.7 9l4.6-1.4L11 3z' }),
        h('path', { d: 'M18.5 14l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z' }))
    }

    function PanelIcon({ size = 18 }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        'aria-hidden': true, focusable: 'false',
        style: { display: 'block', flex: 'none' },
      },
        h('path', { d: 'M12 3.6C16.7 3.6 20.5 6.9 20.5 11.1C20.5 15.3 16.7 18.6 12 18.6C10.9 18.6 9.8 18.4 8.8 18.1L4 20.2L5.2 16.1C3.9 14.7 3.5 13 3.5 11.1C3.5 6.9 7.3 3.6 12 3.6Z', stroke: 'currentColor', strokeWidth: 1.6, strokeLinejoin: 'round' }),
        h('path', { d: 'M9.7 9.2C10 7.9 11 7.1 12.3 7.1C13.7 7.1 14.8 8 14.8 9.3C14.8 10.4 14 10.9 13.2 11.4C12.6 11.8 12.3 12.2 12.3 12.9', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' }),
        h('circle', { cx: 12.3, cy: 15.2, r: 1, fill: 'currentColor' }))
    }

    /* --------------------------- small pieces --------------------------- */

    function Field({ label, children, mono }) {
      return h('div', { className: 'idk-field' },
        h('span', { className: 'idk-field-label' }, label),
        h('p', { className: cx('idk-field-text', mono && 'idk-mono') }, children))
    }

    function EmptyNote({ text }) {
      return h('p', { className: 'idk-empty-note' }, text)
    }

    function LinkValue({ value }) {
      if (isHttpUrl(value)) {
        return h('a', { className: 'idk-link', href: value, target: '_blank', rel: 'noopener noreferrer' }, value)
      }
      return h('span', { className: 'idk-mono' }, String(value))
    }

    function ChipRow({ label, children }) {
      return h('div', { className: 'idk-chip-row' },
        label ? h('span', { className: 'idk-field-label' }, label) : null,
        children)
    }

    function TermLink({ library, id, t, onJumpTerm }) {
      const term = library.terms && library.terms[id]
      if (!term) return h('span', { className: 'idk-chip' }, String(id))
      return h('button', {
        type: 'button', className: 'idk-chip idk-chip-btn',
        title: t('jumpTerm', { term: term.term }),
        onClick: () => onJumpTerm(id),
      }, term.term)
    }

    function FavButton({ kind, id, fav, t }) {
      const active = fav.has(kind, id)
      const busy = fav.busy(kind, id)
      const label = active ? t('removeFavorite') : t('addFavorite')
      return h('button', {
        type: 'button', className: cx('idk-fav', active && 'idk-fav-on'),
        'aria-pressed': active ? 'true' : 'false', 'aria-label': label, title: label,
        disabled: busy, onClick: (event) => { event.stopPropagation(); fav.toggle(kind, id) },
      }, h(StarGlyph, { size: 17, filled: active }))
    }

    /* ------------------------------ cards ------------------------------ */

    function TermCard({ term, library, t, focused, fav, onJumpTerm }) {
      const aliases = list(term.aliases)
      const related = list(term.relatedIds)
      const tools = list(term.toolIds)
      const tags = list(term.tags)
      const hasExample = Boolean(term.example || term.exampleResult)
      const hasFoot = related.length > 0 || tools.length > 0 || tags.length > 0
      return h('article', {
        id: `idk-term-${term.id}`,
        className: cx('idk-card', focused && 'idk-card-focus'),
        'aria-current': focused ? 'true' : undefined,
        tabIndex: -1,
      },
        h('div', { className: 'idk-term-head-row' },
          h('div', { className: 'idk-term-head' },
            h('h3', { className: 'idk-term-name' }, term.term),
            term.pos ? h('span', { className: 'idk-tag' }, term.pos) : null,
            aliases.length ? h('span', { className: 'idk-term-aliases' }, aliases.join(' / ')) : null),
          h(FavButton, { kind: 'term', id: term.id, fav, t })),
        term.definition ? h('p', { className: 'idk-term-def' }, term.definition) : null,
        term.explain ? h(Field, { label: t('explain') }, term.explain) : null,
        hasExample ? h('details', { className: 'idk-example' },
          h('summary', null, t('exampleSection')),
          term.example ? h(Field, { label: t('example') }, term.example) : null,
          term.exampleResult ? h(Field, { label: t('exampleResult') }, term.exampleResult) : null) : null,
        term.exampleImage ? h(Field, { label: t('exampleImage'), mono: true }, term.exampleImage) : null,
        hasFoot ? h('div', { className: 'idk-term-foot' },
          related.length ? h(ChipRow, {
            label: t('related'),
            children: related.map(id => h(TermLink, { key: id, library, id, t, onJumpTerm })),
          }) : null,
          tools.map(id => h('span', { key: 'tool-' + id, className: 'idk-chip idk-chip-tool' }, toolTitle(library, id))),
          tags.map((tag, i) => h('span', { key: 'tag-' + i, className: 'idk-chip idk-chip-tag' }, '#' + tag))) : null)
    }

    function TermsList({ library, domainId, t, focus, fav, onJumpTerm }) {
      const terms = records(library.terms).filter(term => term.domainId === domainId)
      if (!terms.length) return h(EmptyNote, { text: t('noTerms') })
      return h('div', { className: 'idk-term-list' },
        terms.map(term => h(TermCard, {
          key: term.id, term, library, t,
          focused: Boolean(focus && focus.kind === 'term' && focus.id === term.id),
          fav, onJumpTerm,
        })))
    }

    function FlowsList({ library, domainId, t, focus, fav, onJumpTerm }) {
      const flows = records(library.flows).filter(flow => list(flow.domainIds).includes(domainId))
      if (!flows.length) return h(EmptyNote, { text: t('noFlows') })
      return h('div', { className: 'idk-stack' },
        flows.map(flow => {
          const focused = Boolean(focus && focus.kind === 'flow' && focus.id === flow.id)
          const otherDomains = list(flow.domainIds).filter(id => id !== domainId).map(id => domainTitle(library, id))
          return h('article', {
            key: flow.id, id: `idk-flow-${flow.id}`, tabIndex: -1,
            className: cx('idk-card', focused && 'idk-card-focus'),
            'aria-current': focused ? 'true' : undefined,
          },
            h('div', { className: 'idk-card-head' },
              h('h3', { className: 'idk-card-title' }, flow.title),
              h(FavButton, { kind: 'flow', id: flow.id, fav, t })),
            flow.description ? h('p', { className: 'idk-card-desc' }, flow.description) : null,
            otherDomains.length ? h('div', { className: 'idk-chip-row' },
              otherDomains.map((title, i) => h('span', { key: i, className: 'idk-chip idk-chip-tag' }, title))) : null,
            h('ol', { className: 'idk-flow' },
              list(flow.steps).map((step, i) => h('li', { key: step.id || i, className: 'idk-flow-step' },
                h('span', { className: 'idk-flow-index', 'aria-hidden': true }, String(i + 1)),
                h('span', { className: 'idk-sr-only' }, t('step', { n: i + 1 })),
                h('div', { className: 'idk-flow-body' },
                  h('div', { className: 'idk-flow-title' }, step.title),
                  step.detail ? h('p', { className: 'idk-card-desc' }, step.detail) : null,
                  (list(step.termIds).length || list(step.toolIds).length) ? h(ChipRow, null, [
                    ...list(step.termIds).map(id => h(TermLink, { key: 'term-' + id, library, id, t, onJumpTerm })),
                    ...list(step.toolIds).map(id => h('span', { key: 'tool-' + id, className: 'idk-chip idk-chip-tool' }, toolTitle(library, id))),
                  ]) : null)))))
        }))
    }

    function ToolsList({ library, domainId, t, focus, fav, onJumpTerm }) {
      const ids = [...associatedToolIds(library, domainId)]
      if (!ids.length) return h(EmptyNote, { text: t('noTools') })
      return h('div', { className: 'idk-stack' },
        ids.map(toolId => {
          const tool = { id: toolId, ...library.tools[toolId] }
          const status = tool.installed === true
            ? { label: t('installed'), cls: 'idk-pill idk-pill-ok' }
            : tool.installed === false
              ? { label: t('notInstalled'), cls: 'idk-pill idk-pill-warn' }
              : { label: t('unknownInstalled'), cls: 'idk-pill idk-pill-idle' }
          const capabilities = list(tool.capabilities)
          const examples = list(tool.examples)
          const links = list(tool.links)
          const relatedTerms = records(library.terms).filter(term => term.domainId === domainId && list(term.toolIds).includes(toolId))
          const focused = Boolean(focus && focus.kind === 'tool' && focus.id === toolId)
          return h('article', {
            key: toolId, id: `idk-tool-${toolId}`, tabIndex: -1,
            className: cx('idk-card', focused && 'idk-card-focus'),
            'aria-current': focused ? 'true' : undefined,
          },
            h('div', { className: 'idk-card-head' },
              h('div', { className: 'idk-card-head-main' },
                h('h3', { className: 'idk-card-title' }, tool.name),
                h('span', { className: status.cls }, status.label)),
              h(FavButton, { kind: 'tool', id: toolId, fav, t })),
            tool.summary ? h('p', { className: 'idk-card-desc' }, tool.summary) : null,
            capabilities.length ? h('div', { className: 'idk-field' },
              h('span', { className: 'idk-field-label' }, t('capabilities')),
              h('ul', { className: 'idk-list' }, capabilities.map((cap, i) => h('li', { key: i }, cap)))) : null,
            examples.length ? h('div', { className: 'idk-field' },
              h('span', { className: 'idk-field-label' }, t('examplesLabel')),
              h('ul', { className: 'idk-list' }, examples.map((ex, i) => h('li', { key: i },
                ex.title ? h('strong', null, ex.title) : null,
                ex.title && (ex.description || ex.link) ? ' — ' : null,
                ex.description || null,
                ex.link ? (ex.description || ex.title ? ' ' : null) : null,
                ex.link ? h(LinkValue, { value: ex.link }) : null)))) : null,
            links.length ? h('div', { className: 'idk-field' },
              h('span', { className: 'idk-field-label' }, t('links')),
              h('div', { className: 'idk-chip-row' }, links.map((link, i) => h('span', { key: i, className: 'idk-chip' }, h(LinkValue, { value: link }))))) : null,
            relatedTerms.length ? h(ChipRow, {
              label: t('related'),
              children: relatedTerms.map(term => h(TermLink, { key: term.id, library, id: term.id, t, onJumpTerm })),
            }) : null)
        }))
    }

    function TasksList({ library, domainId, t, focus, fav }) {
      const tasks = records(library.tasks).filter(task => list(task.domainIds).includes(domainId))
      if (!tasks.length) return h(EmptyNote, { text: t('noTasks') })
      return h('div', { className: 'idk-stack' },
        tasks.map(task => {
          const focused = Boolean(focus && focus.kind === 'task' && focus.id === task.id)
          const otherDomains = list(task.domainIds).filter(id => id !== domainId).map(id => domainTitle(library, id))
          return h('article', {
            key: task.id, id: `idk-task-${task.id}`, tabIndex: -1,
            className: cx('idk-card', focused && 'idk-card-focus'),
            'aria-current': focused ? 'true' : undefined,
          },
            h('div', { className: 'idk-card-head' },
              h('h3', { className: 'idk-card-title' }, task.title),
              h(FavButton, { kind: 'task', id: task.id, fav, t })),
            h('p', { className: 'idk-term-def' }, task.description),
            (list(task.tags).length || otherDomains.length) ? h('div', { className: 'idk-term-foot' },
              otherDomains.map((title, i) => h('span', { key: 'd-' + i, className: 'idk-chip idk-chip-tool' }, title)),
              list(task.tags).map((tag, i) => h('span', { key: i, className: 'idk-chip idk-chip-tag' }, '#' + tag))) : null)
        }))
    }

    /* --------------------------- whole views --------------------------- */

    function ProfileView({ library, t }) {
      const profile = library.profile || {}
      const summary = profile.summary || ''
      const notes = list(profile.notes)
      const entries = Object.entries(profile.domains || {})
      const empty = !summary && !notes.length && entries.length === 0
      return h('section', { className: 'idk-content', 'aria-label': t('profile') },
        h('div', { className: 'idk-domain-head' },
          h('h2', { className: 'idk-domain-title' }, t('profile')),
          profile.updatedAt ? h('p', { className: 'idk-domain-stats' }, `${t('updated')} ${formatTime(profile.updatedAt)}`) : null),
        empty ? h(EmptyNote, { text: t('noProfile') }) : h('div', { className: 'idk-stack' },
          summary ? h('article', { className: 'idk-card' },
            h('h3', { className: 'idk-card-title' }, t('profileSummary')),
            h('p', { className: 'idk-term-def' }, summary)) : null,
          notes.length ? h('article', { className: 'idk-card' },
            h('h3', { className: 'idk-card-title' }, t('profileNotes')),
            h('ul', { className: 'idk-list' }, notes.map((n, i) => h('li', { key: i }, n)))) : null,
          h('article', { className: 'idk-card' },
            h('h3', { className: 'idk-card-title' }, t('profileDomains')),
            entries.length === 0 ? h('p', { className: 'idk-card-desc' }, t('noProfileDomains')) : h('div', { className: 'idk-stack idk-qa' },
              entries.map(([id, a]) => {
                const domain = library.domains && library.domains[id]
                return h('article', { key: id, className: 'idk-card' },
                  h('div', { className: 'idk-card-head' },
                    h('h3', { className: 'idk-card-title' }, domain ? domain.title : id),
                    h('span', { className: 'idk-badge' }, `${t('level')}: ${levelLabel(t, a.level)}`)),
                  h(Field, { label: t('descAbility') }, a.descriptionAbility || t('unrecorded')),
                  list(a.evidence).length ? h('div', { className: 'idk-field' },
                    h('span', { className: 'idk-field-label' }, t('evidence')),
                    h('ul', { className: 'idk-list' }, list(a.evidence).map((x, i) => h('li', { key: i }, x)))) : null,
                  list(a.misconceptions).length ? h('div', { className: 'idk-field' },
                    h('span', { className: 'idk-field-label' }, t('misconceptions')),
                    h('ul', { className: 'idk-list' }, list(a.misconceptions).map((x, i) => h('li', { key: i }, x)))) : null,
                  list(a.preferences).length ? h('div', { className: 'idk-field' },
                    h('span', { className: 'idk-field-label' }, t('preferences')),
                    h('ul', { className: 'idk-list' }, list(a.preferences).map((x, i) => h('li', { key: i }, x)))) : null)
              })))))
    }

    function AssessmentView({ assessment, t, library }) {
      if (assessment === null || assessment === undefined || assessment === '') return null
      if (typeof assessment === 'string') {
        return h('div', { className: 'idk-field' },
          h('span', { className: 'idk-field-label' }, t('sAssessment')),
          h('p', { className: 'idk-field-text' }, assessment))
      }
      if (typeof assessment !== 'object') return null
      const known = new Set(['domainIds', 'levels', 'level', 'descriptionAbility', 'evidence', 'misconceptions', 'preferences'])
      const rest = Object.keys(assessment).filter(k => !known.has(k))
      const levels = assessment.levels && typeof assessment.levels === 'object' && !Array.isArray(assessment.levels)
        ? Object.entries(assessment.levels)
        : []
      const parts = []
      if (assessment.level) {
        parts.push(h(Field, { key: 'level', label: t('level') }, levelLabel(t, assessment.level)))
      }
      if (levels.length) {
        parts.push(h('div', { key: 'levels', className: 'idk-field' },
          h('span', { className: 'idk-field-label' }, t('level')),
          h('div', { className: 'idk-assessment-levels' },
            levels.map(([id, lvl]) => h('span', { key: id, className: 'idk-chip' }, `${domainTitle(library, id)}: ${levelLabel(t, lvl)}`)))))
      }
      if (assessment.descriptionAbility) {
        parts.push(h(Field, { key: 'desc', label: t('descAbility') }, String(assessment.descriptionAbility)))
      }
      for (const [key, labelKey] of [['evidence', 'evidence'], ['misconceptions', 'misconceptions'], ['preferences', 'preferences']]) {
        const values = list(assessment[key])
        if (!values.length) continue
        parts.push(h('div', { key, className: 'idk-field' },
          h('span', { className: 'idk-field-label' }, t(labelKey)),
          h('ul', { className: 'idk-list' }, values.map((x, i) => h('li', { key: i }, x)))))
      }
      if (rest.length) {
        const leftover = {}
        for (const key of rest) leftover[key] = assessment[key]
        parts.push(h(Field, { key: 'rest', label: t('sAssessment'), mono: true }, JSON.stringify(leftover, null, 2)))
      }
      if (!parts.length) {
        return h('div', { className: 'idk-field' },
          h('span', { className: 'idk-field-label' }, t('sAssessment')),
          h('p', { className: 'idk-field-text idk-mono' }, JSON.stringify(assessment, null, 2)))
      }
      return h('div', { className: 'idk-field' },
        h('span', { className: 'idk-field-label' }, t('sAssessment')),
        h('div', { className: 'idk-assessment' }, parts))
    }

    function SessionsView({ library, t }) {
      const sessions = list(library.sessions).slice().reverse()
      return h('section', { className: 'idk-content', 'aria-label': t('sessions') },
        h('div', { className: 'idk-domain-head' }, h('h2', { className: 'idk-domain-title' }, t('sessions'))),
        sessions.length === 0 ? h(EmptyNote, { text: t('noSessions') }) : h('div', { className: 'idk-stack' },
          sessions.map((s, i) => {
            const titles = list(s.domainIds).map(id => domainTitle(library, id))
            return h('article', { key: s.id || i, className: 'idk-card' },
              h('div', { className: 'idk-card-head' },
                h('h3', { className: 'idk-card-title' }, s.task || '—'),
                h('span', { className: 'idk-badge' }, formatTime(s.at))),
              titles.length ? h(ChipRow, { label: t('sRelatedDomains'), children: titles.map((x, j) => h('span', { key: j, className: 'idk-chip' }, x)) }) : null,
              s.userWording ? h('div', { className: 'idk-field' },
                h('span', { className: 'idk-field-label' }, t('sUserWording')),
                h('p', { className: 'idk-quote' }, s.userWording)) : null,
              list(s.ambiguities).length ? h('div', { className: 'idk-field' },
                h('span', { className: 'idk-field-label' }, t('sAmbiguities')),
                h('ul', { className: 'idk-list' }, list(s.ambiguities).map((x, j) => h('li', { key: j }, x)))) : null,
              list(s.assumptions).length ? h('div', { className: 'idk-field' },
                h('span', { className: 'idk-field-label' }, t('sAssumptions')),
                h('ul', { className: 'idk-list' }, list(s.assumptions).map((x, j) => h('li', { key: j }, x)))) : null,
              h(AssessmentView, { assessment: s.assessment, t, library }),
              s.outcome ? h(Field, { label: t('sOutcome') }, s.outcome) : null)
          })))
    }

    function FavoriteItem({ item, library, t, fav, onOpenFavorite }) {
      const kindLabel = item.kind === 'term' ? t('kindTerm') : item.kind === 'flow' ? t('kindFlow') : item.kind === 'tool' ? t('kindTool') : t('kindTask')
      const domainIds = item.kind === 'term' ? (item.record.domainId ? [item.record.domainId] : []) : list(item.record.domainIds)
      let snippet = ''
      if (item.kind === 'term') snippet = item.record.definition || item.record.explain || ''
      else if (item.kind === 'flow') snippet = item.record.description || ''
      else if (item.kind === 'tool') snippet = item.record.summary || ''
      else snippet = item.record.description || ''
      const canOpen = item.kind === 'term'
        ? Boolean(item.record.domainId && library.domains && library.domains[item.record.domainId])
        : item.kind === 'tool'
          ? Boolean(domainForTool(library, item.id))
          : list(item.record.domainIds).some(id => library.domains && library.domains[id])
      return h('article', { className: 'idk-card' },
        h('div', { className: 'idk-card-head' },
          h('div', { className: 'idk-card-head-main' },
            h('span', { className: 'idk-tag' }, kindLabel),
            canOpen
              ? h('button', { type: 'button', className: 'idk-link-btn', onClick: () => onOpenFavorite(item) }, item.title)
              : h('span', { className: 'idk-term-name' }, item.title)),
          h(FavButton, { kind: item.kind, id: item.id, fav, t })),
        snippet ? h('p', { className: 'idk-fav-snippet' }, excerpt(snippet, 180)) : null,
        domainIds.length ? h('div', { className: 'idk-fav-domains' },
          domainIds.map(id => h('span', { key: id, className: 'idk-chip idk-chip-tool' }, domainTitle(library, id)))) : null)
    }

    function FavoritesView({ library, t, fav, onOpenFavorite }) {
      const items = []
      for (const f of list(library.favorites)) {
        if (!f || !f.kind || !f.id) continue
        const map = library[f.kind + 's']
        const record = map && map[f.id]
        if (!record) continue
        const title = f.kind === 'term' ? record.term : f.kind === 'tool' ? record.name : record.title
        items.push({ key: favoriteKey(f.kind, f.id), kind: f.kind, id: f.id, title, record })
      }
      const order = { term: 0, flow: 1, tool: 2, task: 3 }
      items.sort((a, b) => (order[a.kind] || 0) - (order[b.kind] || 0))
      return h('section', { className: 'idk-content', 'aria-label': t('favorites') },
        h('div', { className: 'idk-domain-head' },
          h('h2', { className: 'idk-domain-title' }, t('favorites')),
          h('p', { className: 'idk-domain-stats' }, t('favoritesHint'))),
        items.length === 0 ? h(EmptyNote, { text: t('favoritesEmpty') }) : h('div', { className: 'idk-stack' },
          items.map(item => h(FavoriteItem, { key: item.key, item, library, t, fav, onOpenFavorite }))))
    }

    /* ------------------------------ page ------------------------------- */

    function GlossaryPage(props) {
      const t = props.t
      const [state, setState] = useState({ status: 'loading', data: null, error: null })
      const [refreshing, setRefreshing] = useState(false)
      const [selected, setSelected] = useState(null)
      const [tab, setTab] = useState('terms')
      const [search, setSearch] = useState('')
      const [focus, setFocus] = useState(null)
      const [favBusy, setFavBusy] = useState(null)
      const [organizeOpen, setOrganizeOpen] = useState(false)
      const [organizing, setOrganizing] = useState(false)
      const [organizeError, setOrganizeError] = useState('')
      const [implicitBusy, setImplicitBusy] = useState(false)
      const [implicitError, setImplicitError] = useState('')
      const requestSeq = useRef(0)

      const load = useCallback(async (mode) => {
        const seq = ++requestSeq.current
        if (mode === 'manual') setRefreshing(true)
        try {
          const res = await fetch(API, { cache: 'no-store', credentials: 'same-origin', headers: { accept: 'application/json' } })
          const body = await res.json().catch(() => null)
          if (seq !== requestSeq.current) return
          if (!res.ok || !body || body.ok === false) throw new Error((body && body.error) ? body.error : ('HTTP ' + res.status))
          setState({ status: 'ready', data: body, error: null })
        } catch (err) {
          if (seq !== requestSeq.current) return
          const message = (err && err.message) ? err.message : String(err)
          setState(prev => prev.data ? { status: 'ready', data: prev.data, error: message } : { status: 'error', data: null, error: message })
        } finally {
          if (mode === 'manual') setRefreshing(false)
        }
      }, [])

      useEffect(() => { load('initial') }, [load])
      useEffect(() => {
        const onFocus = () => { if (document.visibilityState !== 'hidden') load('silent') }
        window.addEventListener('focus', onFocus)
        document.addEventListener('visibilitychange', onFocus)
        return () => {
          window.removeEventListener('focus', onFocus)
          document.removeEventListener('visibilitychange', onFocus)
        }
      }, [load])

      useEffect(() => {
        if (!organizeOpen) return undefined
        const onKeyDown = (event) => {
          if (event.key === 'Escape' && !organizing) { setOrganizeOpen(false); setOrganizeError('') }
        }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
      }, [organizeOpen, organizing])

      const snapshot = state.data
      const library = snapshot && snapshot.library ? snapshot.library : null
      const storeDir = snapshot && snapshot.storeDir ? snapshot.storeDir : ''
      const implicitOn = Boolean(snapshot && snapshot.implicitCollection === true)
      const domains = useMemo(() => records(library ? library.domains : null), [library])

      const activeKey = useMemo(() => {
        if (selected === PROFILE || selected === SESSIONS || selected === FAVORITES) return selected
        if (selected && domains.some(d => d.id === selected)) return selected
        return domains.length ? domains[0].id : HOME
      }, [selected, domains])

      const counts = useMemo(() => {
        const libTerms = library && library.terms ? Object.keys(library.terms).length : 0
        const libFlows = library && library.flows ? Object.keys(library.flows).length : 0
        return { domains: domains.length, terms: libTerms, flows: libFlows }
      }, [library, domains])

      const favoriteIds = useMemo(() => new Set(list(library && library.favorites).map(f => favoriteKey(f.kind, f.id))), [library])

      useEffect(() => {
        if (!focus) return undefined
        const el = document.getElementById('idk-' + focus.kind + '-' + focus.id)
        if (el) {
          if (typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'center', behavior: 'smooth' })
          if (typeof el.focus === 'function') el.focus({ preventScroll: true })
        }
        const timer = setTimeout(() => setFocus(null), 2400)
        return () => clearTimeout(timer)
      }, [focus, tab, activeKey])

      const toggleFavorite = useCallback(async (kind, id) => {
        const key = favoriteKey(kind, id)
        if (favBusy) return
        const active = favoriteIds.has(key)
        setFavBusy(key)
        try {
          const res = await fetch(FAVORITE_API, {
            method: 'POST', credentials: 'same-origin',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({ kind, id, favorite: !active }),
          })
          const body = await res.json().catch(() => null)
          if (!res.ok || !body || body.ok === false) throw new Error(body && body.error ? body.error : ('HTTP ' + res.status))
          setState(prev => {
            if (!prev.data || !prev.data.library) return prev
            const lib = prev.data.library
            const current = list(lib.favorites).filter(f => !(f.kind === kind && f.id === id))
            const next = body.favorite ? [...current, { kind, id }] : current
            return { ...prev, data: { ...prev.data, library: { ...lib, favorites: next } }, error: null }
          })
        } catch (err) {
          const message = (err && err.message) ? err.message : String(err)
          setState(prev => ({ ...prev, error: t('favoriteFailed', { error: message }) }))
        } finally {
          setFavBusy(null)
        }
      }, [favoriteIds, favBusy, t])

      const favoriteApi = useMemo(() => ({
        has: (kind, id) => favoriteIds.has(favoriteKey(kind, id)),
        busy: (kind, id) => favBusy === favoriteKey(kind, id),
        toggle: toggleFavorite,
      }), [favoriteIds, favBusy, toggleFavorite])

      const toggleImplicit = useCallback(async () => {
        if (implicitBusy || !snapshot) return
        const next = !implicitOn
        setImplicitBusy(true)
        setImplicitError('')
        try {
          const res = await fetch(SETTINGS_API, {
            method: 'POST', credentials: 'same-origin',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({ implicitCollection: next }),
          })
          const body = await res.json().catch(() => null)
          if (!res.ok || !body || body.ok === false) throw new Error(body && body.error ? body.error : ('HTTP ' + res.status))
          const value = typeof body.implicitCollection === 'boolean' ? body.implicitCollection : next
          setState(prev => prev.data ? { ...prev, data: { ...prev.data, implicitCollection: value } } : prev)
        } catch (err) {
          setImplicitError((err && err.message) ? err.message : String(err))
        } finally {
          setImplicitBusy(false)
        }
      }, [snapshot, implicitOn, implicitBusy])

      const searchHits = useMemo(() => {
        const q = search.trim().toLowerCase()
        if (!q || !library) return []
        const hits = []
        const hit = (kind, id, title, chunks, domainIds) => {
          const prepared = chunks
            .filter(c => c && c.text !== undefined && c.text !== null && String(c.text).trim() !== '')
            .map(c => ({ label: c.label || '', text: String(c.text), title: Boolean(c.title) }))
          let matched = null
          for (const chunk of prepared) {
            const at = chunk.text.toLowerCase().indexOf(q)
            if (at >= 0) { matched = { chunk, at }; break }
          }
          if (!matched) return
          let snippet = ''
          if (matched.chunk.title) {
            const other = prepared.find(c => !c.title)
            if (other) {
              const flat = other.text.replace(/\s+/g, ' ')
              snippet = (other.label ? other.label + ': ' : '') + flat.slice(0, 110) + (flat.length > 110 ? '…' : '')
            }
          } else {
            const body = matched.chunk.text
            const start = Math.max(0, matched.at - 24)
            const end = Math.min(body.length, matched.at + q.length + 60)
            snippet = (matched.chunk.label ? matched.chunk.label + ': ' : '')
              + (start > 0 ? '…' : '') + body.slice(start, end).replace(/\s+/g, ' ') + (end < body.length ? '…' : '')
          }
          const titles = domainIds.filter(Boolean).map(x => domainTitle(library, x))
          hits.push({ key: kind + ':' + id, kind, id, title, snippet, domainIds, domainLabels: titles })
        }
        for (const term of records(library.terms)) {
          const toolNames = list(term.toolIds).map(id => toolTitle(library, id))
          hit('term', term.id, term.term, [
            { text: term.term, title: true },
            list(term.aliases).length ? { label: t('fieldAliases'), text: list(term.aliases).join(' / ') } : null,
            ...toolNames.map(name => ({ label: t('tools'), text: name })),
            term.definition ? { label: t('fieldDefinition'), text: term.definition } : null,
            term.explain ? { label: t('fieldExplain'), text: term.explain } : null,
            term.example ? { label: t('fieldExample'), text: term.example } : null,
            term.exampleResult ? { label: t('fieldExampleResult'), text: term.exampleResult } : null,
            list(term.tags).length ? { label: t('tags'), text: list(term.tags).join('、') } : null,
          ].filter(Boolean), term.domainId ? [term.domainId] : [])
        }
        for (const tool of records(library.tools)) {
          const usedIn = records(library.terms).filter(term => list(term.toolIds).includes(tool.id)).map(term => term.domainId)
            .concat(records(library.flows).filter(flow => list(flow.steps).some(step => list(step.toolIds).includes(tool.id))).flatMap(flow => list(flow.domainIds)))
          const examples = list(tool.examples).map(e => [e.title, e.description, e.link].filter(Boolean).join(' — ')).filter(Boolean).join('；')
          hit('tool', tool.id, tool.name, [
            { text: tool.name, title: true },
            list(tool.aliases).length ? { label: t('fieldAliases'), text: list(tool.aliases).join(' / ') } : null,
            tool.summary ? { text: tool.summary } : null,
            list(tool.capabilities).length ? { label: t('capabilities'), text: list(tool.capabilities).join('；') } : null,
            examples ? { label: t('examplesLabel'), text: examples } : null,
            list(tool.links).length ? { label: t('links'), text: list(tool.links).join(' ') } : null,
          ].filter(Boolean), [...new Set(usedIn.filter(Boolean))])
        }
        for (const flow of records(library.flows)) {
          const stepChunks = list(flow.steps).map((step, i) => ({
            label: `${t('step', { n: i + 1 })} · ${step.title}`,
            text: [
              step.detail,
              list(step.termIds).map(id => termTitle(library, id)).join('、'),
              list(step.toolIds).map(id => toolTitle(library, id)).join('、'),
            ].filter(Boolean).join(' · '),
          })).filter(c => c.text)
          hit('flow', flow.id, flow.title, [
            { text: flow.title, title: true },
            flow.description ? { text: flow.description } : null,
            ...stepChunks,
          ].filter(Boolean), list(flow.domainIds))
        }
        for (const task of records(library.tasks)) {
          hit('task', task.id, task.title, [
            { text: task.title, title: true },
            task.description ? { text: task.description } : null,
            list(task.tags).length ? { label: t('tags'), text: list(task.tags).map(x => '#' + x).join(' ') } : null,
          ].filter(Boolean), list(task.domainIds))
        }
        return hits
      }, [search, library, t])

      const openDomain = useCallback((id) => {
        setSearch('')
        setSelected(id)
        setTab('terms')
        setFocus(null)
      }, [])

      const jumpToTerm = useCallback((termId) => {
        const term = library && library.terms ? library.terms[termId] : null
        if (!term) return
        setSearch('')
        if (term.domainId) setSelected(term.domainId)
        setTab('terms')
        setFocus({ kind: 'term', id: termId, nonce: Date.now() + Math.random() })
      }, [library])

      const openEntry = useCallback((kind, id) => {
        if (!library) return false
        let domainId = null
        if (kind === 'term') domainId = library.terms[id] ? library.terms[id].domainId : null
        else if (kind === 'flow') domainId = library.flows[id] ? list(library.flows[id].domainIds)[0] : null
        else if (kind === 'task') domainId = library.tasks[id] ? list(library.tasks[id].domainIds)[0] : null
        else if (kind === 'tool') domainId = domainForTool(library, id)
        if (!domainId || !library.domains || !library.domains[domainId]) return false
        setSearch('')
        setSelected(domainId)
        setTab(kind === 'term' ? 'terms' : kind === 'flow' ? 'flows' : kind === 'tool' ? 'tools' : 'tasks')
        setFocus({ kind, id, nonce: Date.now() + Math.random() })
        return true
      }, [library])

      const openHit = useCallback((hit) => { openEntry(hit.kind, hit.id) }, [openEntry])

      const confirmOrganize = useCallback(async () => {
        if (typeof props.startOrganize !== 'function') { setOrganizeError(t('organizeUnavailable')); return }
        setOrganizing(true)
        setOrganizeError('')
        try {
          await props.startOrganize()
          setOrganizeOpen(false)
        } catch (err) {
          setOrganizeError((err && err.message) ? err.message : String(err))
        } finally {
          setOrganizing(false)
        }
      }, [props.startOrganize, t])

      const selectedDomain = domains.find(d => d.id === activeKey) || null

      let body = null
      if (state.status === 'loading' && !library) {
        body = h('div', { className: 'idk-content' },
          h('div', { className: 'idk-loading', role: 'status', 'aria-live': 'polite' },
            h('span', { className: 'idk-spinner', 'aria-hidden': true }),
            h('span', null, t('loading'))))
      } else if (state.status === 'error' && !library) {
        body = h('div', { className: 'idk-content' },
          h('div', { className: 'idk-empty' },
            h('div', { className: 'idk-empty-art' }, h(BookGlyph, { size: 34 })),
            h('h2', null, t('title')),
            h('p', null, state.error || 'HTTP error'),
            h('button', { type: 'button', className: 'idk-btn', onClick: () => load('manual') }, t('retry'))))
      } else if (library && search.trim() !== '') {
        const shown = searchHits.slice(0, 60)
        const hitsList = h('div', { className: 'idk-stack' },
          shown.map(item => h('button', {
            key: item.key, type: 'button', className: 'idk-hit', onClick: () => openHit(item),
          },
            h('span', { className: 'idk-hit-head' },
              h('span', { className: 'idk-hit-kind' }, t(item.kind === 'term' ? 'kindTerm' : item.kind === 'flow' ? 'kindFlow' : item.kind === 'tool' ? 'kindTool' : 'kindTask')),
              h('span', { className: 'idk-hit-title' }, item.title),
              h('span', { className: 'idk-hit-domain' }, item.domainLabels.join(' / '))),
            item.snippet ? h('span', { className: 'idk-hit-snippet' }, item.snippet) : null)))
        body = h('div', { className: 'idk-layout' },
          h('nav', { className: 'idk-nav', 'aria-label': t('navLabel') }, renderNav()),
          h('section', { className: 'idk-content', 'aria-label': t('searchTitle') },
            h('h2', { className: 'idk-domain-title' }, t('searchTitle')),
            h('p', { className: 'idk-search-head', role: 'status', 'aria-live': 'polite' },
              searchHits.length === 0 ? t('searchNoResult') : t('searchSummary', { n: searchHits.length })),
            searchHits.length > 60 ? h('p', { className: 'idk-search-head' }, t('searchLimit', { n: 60 })) : null,
            hitsList))
      } else if (library && activeKey === FAVORITES) {
        body = h('div', { className: 'idk-layout' },
          h('nav', { className: 'idk-nav', 'aria-label': t('navLabel') }, renderNav()),
          h(FavoritesView, { library, t, fav: favoriteApi, onOpenFavorite: (item) => openEntry(item.kind, item.id) }))
      } else if (library && activeKey === PROFILE) {
        body = h('div', { className: 'idk-layout' },
          h('nav', { className: 'idk-nav', 'aria-label': t('navLabel') }, renderNav()),
          h(ProfileView, { library, t }))
      } else if (library && activeKey === SESSIONS) {
        body = h('div', { className: 'idk-layout' },
          h('nav', { className: 'idk-nav', 'aria-label': t('navLabel') }, renderNav()),
          h(SessionsView, { library, t }))
      } else if (library && activeKey === HOME) {
        body = h('div', { className: 'idk-layout' },
          h('nav', { className: 'idk-nav', 'aria-label': t('navLabel') }, renderNav()),
          h('div', { className: 'idk-content' },
            h('div', { className: 'idk-empty' },
              h('div', { className: 'idk-empty-art' }, h(BookGlyph, { size: 34 })),
              h('h2', null, t('emptyTitle')),
              h('p', null, t('emptyBody')),
              h('div', { className: 'idk-empty-example' }, t('emptyExample')),
              storeDir ? h('p', { className: 'idk-empty-path idk-mono' }, `${t('storeLabel')}: ${storeDir}`) : null,
              h('button', { type: 'button', className: 'idk-btn', onClick: () => load('manual'), disabled: refreshing },
                h(RefreshGlyph, { size: 15, className: refreshing ? 'idk-spin' : undefined }),
                h('span', null, t('refresh'))))))
      } else if (library && selectedDomain) {
        const d = selectedDomain
        const countsForTab = {
          terms: records(library.terms).filter(term => term.domainId === d.id).length,
          flows: records(library.flows).filter(flow => list(flow.domainIds).includes(d.id)).length,
          tools: associatedToolIds(library, d.id).size,
          tasks: records(library.tasks).filter(task => list(task.domainIds).includes(d.id)).length,
        }
        let panel = null
        if (tab === 'terms') panel = h(TermsList, { library, domainId: d.id, t, focus, fav: favoriteApi, onJumpTerm: jumpToTerm })
        else if (tab === 'flows') panel = h(FlowsList, { library, domainId: d.id, t, focus, fav: favoriteApi, onJumpTerm: jumpToTerm })
        else if (tab === 'tools') panel = h(ToolsList, { library, domainId: d.id, t, focus, fav: favoriteApi, onJumpTerm: jumpToTerm })
        else panel = h(TasksList, { library, domainId: d.id, t, focus, fav: favoriteApi })
        body = h('div', { className: 'idk-layout' },
          h('nav', { className: 'idk-nav', 'aria-label': t('navLabel') }, renderNav()),
          h('section', { className: 'idk-content', 'aria-label': d.title },
            h('div', { className: 'idk-domain-head' },
              h('div', { className: 'idk-domain-title-row' },
                h('h2', { className: 'idk-domain-title' }, d.title),
                d.level ? h('span', { className: 'idk-badge' }, `${t('levelLabel')}: ${d.level}`) : null),
              d.summary ? h('p', { className: 'idk-domain-summary' }, d.summary) : null,
              h('p', { className: 'idk-domain-stats' }, t('domainStats', {
                terms: countsForTab.terms, flows: countsForTab.flows, tools: countsForTab.tools, tasks: countsForTab.tasks,
              }))),
            h('div', { className: 'idk-tabs', role: 'tablist', 'aria-label': t('tabsLabel') },
              TAB_KEYS.map(key => h('button', {
                key, type: 'button', role: 'tab',
                id: 'idk-tab-' + key,
                'aria-controls': 'idk-tabpanel',
                'aria-selected': tab === key ? 'true' : 'false',
                tabIndex: tab === key ? 0 : -1,
                className: cx('idk-tab', tab === key && 'idk-tab-active'),
                onClick: () => { setTab(key); setFocus(null) },
                onKeyDown: (event) => {
                  const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End']
                  if (!keys.includes(event.key)) return
                  event.preventDefault()
                  const index = TAB_KEYS.indexOf(tab)
                  const next = event.key === 'Home'
                    ? TAB_KEYS[0]
                    : event.key === 'End'
                      ? TAB_KEYS[TAB_KEYS.length - 1]
                      : event.key === 'ArrowRight'
                        ? TAB_KEYS[(index + 1) % TAB_KEYS.length]
                        : TAB_KEYS[(index - 1 + TAB_KEYS.length) % TAB_KEYS.length]
                  setTab(next)
                  setFocus(null)
                  requestAnimationFrame(() => {
                    const el = document.getElementById('idk-tab-' + next)
                    if (el && typeof el.focus === 'function') el.focus()
                  })
                },
              }, h('span', null, t(key)), h('span', { className: 'idk-tab-count' }, String(countsForTab[key]))))),
            h('div', { id: 'idk-tabpanel', className: 'idk-tab-panel', role: 'tabpanel', 'aria-labelledby': 'idk-tab-' + tab }, panel)))
      } else if (library) {
        body = h('div', { className: 'idk-content' }, h(EmptyNote, { text: t('emptyBody') }))
      }

      function renderNav() {
        const parts = []
        parts.push(h('div', { key: 'heading', className: 'idk-nav-heading' }, t('domainsHeading')))
        if (!domains.length) parts.push(h('p', { key: 'none', className: 'idk-nav-empty' }, t('noDomains')))
        for (const d of domains) {
          const active = activeKey === d.id && search.trim() === ''
          const termCount = library && library.terms ? Object.values(library.terms).filter(term => term.domainId === d.id).length : 0
          parts.push(h('button', {
            key: 'd:' + d.id, type: 'button',
            className: cx('idk-nav-item', active && 'idk-nav-item-active'),
            'aria-current': active ? 'page' : undefined,
            title: d.title,
            onClick: () => openDomain(d.id),
          },
            h('span', { className: 'idk-nav-item-main' }, h('span', { className: 'idk-nav-item-title' }, d.title)),
            h('span', { className: 'idk-nav-count' }, String(termCount))))
        }
        parts.push(h('div', { key: 'divider', className: 'idk-nav-divider', role: 'separator' }))
        const favoritesActive = activeKey === FAVORITES && search.trim() === ''
        parts.push(h('button', {
          key: 'favorites', type: 'button',
          className: cx('idk-nav-item', favoritesActive && 'idk-nav-item-active'),
          'aria-current': favoritesActive ? 'page' : undefined,
          onClick: () => { setSearch(''); setSelected(FAVORITES); setFocus(null) },
        },
          h('span', { className: 'idk-nav-item-main' },
            h('span', { className: 'idk-nav-icon' }, h(StarGlyph, { size: 16, filled: favoritesActive })),
            h('span', { className: 'idk-nav-item-title' }, t('favorites'))),
          h('span', { className: 'idk-nav-count' }, String((library && Array.isArray(library.favorites) ? library.favorites.length : 0)))))
        const profileActive = activeKey === PROFILE && search.trim() === ''
        parts.push(h('button', {
          key: 'profile', type: 'button',
          className: cx('idk-nav-item', profileActive && 'idk-nav-item-active'),
          'aria-current': profileActive ? 'page' : undefined,
          onClick: () => { setSearch(''); setSelected(PROFILE); setFocus(null) },
        },
          h('span', { className: 'idk-nav-item-main' },
            h('span', { className: 'idk-nav-icon' }, h(UserGlyph, { size: 16 })),
            h('span', { className: 'idk-nav-item-title' }, t('profile'))),
          h('span', { className: 'idk-nav-count' }, String(Object.keys((library && library.profile && library.profile.domains) || {}).length))))
        const sessionsActive = activeKey === SESSIONS && search.trim() === ''
        parts.push(h('button', {
          key: 'sessions', type: 'button',
          className: cx('idk-nav-item', sessionsActive && 'idk-nav-item-active'),
          'aria-current': sessionsActive ? 'page' : undefined,
          onClick: () => { setSearch(''); setSelected(SESSIONS); setFocus(null) },
        },
          h('span', { className: 'idk-nav-item-main' },
            h('span', { className: 'idk-nav-icon' }, h(HistoryGlyph, { size: 16 })),
            h('span', { className: 'idk-nav-item-title' }, t('sessions'))),
          h('span', { className: 'idk-nav-count' }, String(list(library && library.sessions).length))))
        return parts
      }

      return h('div', { className: 'idk-root' },
        h('style', null, CSS),
        h('div', { className: 'idk-page' },
          h('header', { className: 'idk-header' },
            h('div', { className: 'idk-heading' },
              h('div', { className: 'idk-heading-icon' }, h(BookGlyph, { size: 24 })),
              h('div', null,
                h('h1', { className: 'idk-title' }, t('title')),
                h('p', { className: 'idk-subtitle' }, t('subtitle')))),
            h('div', { className: 'idk-header-side' },
              h('div', { className: 'idk-search' },
                h(SearchGlyph, { size: 16 }),
                h('input', {
                  className: 'idk-search-input', type: 'search', value: search,
                  placeholder: t('searchPlaceholder'), 'aria-label': t('searchLabel'),
                  onChange: e => setSearch(e.target.value),
                }),
                search ? h('button', {
                  type: 'button', className: 'idk-search-clear', 'aria-label': t('clearSearch'), title: t('clearSearch'),
                  onClick: () => setSearch(''),
                }, '×') : null),
              h('div', { className: 'idk-switch' },
                h('span', { id: 'idk-implicit-label', className: 'idk-switch-label' }, t('implicitLabel')),
                h('button', {
                  type: 'button', className: 'idk-switch-btn', role: 'switch',
                  'aria-checked': implicitOn ? 'true' : 'false',
                  'aria-labelledby': 'idk-implicit-label',
                  title: t('implicitHint'),
                  disabled: implicitBusy || !snapshot,
                  onClick: toggleImplicit,
                }, h('span', { className: 'idk-switch-thumb', 'aria-hidden': true }))),
              h('button', {
                type: 'button', className: 'idk-btn', onClick: () => { setOrganizeOpen(true); setOrganizeError('') },
                'aria-haspopup': 'dialog', 'aria-expanded': organizeOpen ? 'true' : 'false',
              },
                h(SparkleGlyph, { size: 16 }), h('span', null, t('organize'))),
              h('button', {
                type: 'button', className: 'idk-btn', onClick: () => load('manual'),
                disabled: refreshing, 'aria-label': t('refresh'),
              },
                h(RefreshGlyph, { size: 16, className: refreshing ? 'idk-spin' : undefined }),
                h('span', null, refreshing ? t('refreshing') : t('refresh'))))),
          library ? h('div', { className: 'idk-meta' },
            h('span', { role: 'status', 'aria-live': 'polite' }, `${t('updated')} ${formatTime(library.updatedAt)}`),
            h('span', { className: 'idk-meta-dot', 'aria-hidden': true }, '·'),
            h('span', null, t('stats', counts)),
            storeDir ? h('span', { className: 'idk-meta-path', title: `${t('storeLabel')}: ${storeDir}` }, `${t('storeLabel')}: ${storeDir}`) : null) : null,
          organizeOpen ? h('section', {
            className: 'idk-confirm', role: 'alertdialog',
            'aria-labelledby': 'idk-organize-title', 'aria-describedby': 'idk-organize-detail',
          },
            h('h2', { id: 'idk-organize-title', className: 'idk-confirm-title' }, t('organizeTitle')),
            h('p', { id: 'idk-organize-detail', className: 'idk-confirm-warning' }, t('organizeWarning')),
            h('p', { className: 'idk-confirm-detail' }, t('organizeDetail')),
            organizeError ? h('p', { className: 'idk-confirm-error', role: 'alert' }, t('organizeFailed', { error: organizeError })) : null,
            h('div', { className: 'idk-confirm-actions' },
              h('button', {
                type: 'button', className: 'idk-btn', autoFocus: true, disabled: organizing,
                onClick: () => { setOrganizeOpen(false); setOrganizeError('') },
              }, t('cancel')),
              h('button', {
                type: 'button', className: 'idk-btn idk-btn-primary', disabled: organizing,
                onClick: confirmOrganize,
              }, organizing ? t('starting') : t('continueOrganize')))) : null,
          implicitError ? h('div', { className: 'idk-banner', role: 'alert' },
            h('span', null, t('implicitFailed', { error: implicitError }))) : null,
          state.error && library ? h('div', { className: 'idk-banner', role: 'alert' },
            h('span', null, state.error),
            h('button', { type: 'button', className: 'idk-btn idk-btn-ghost', onClick: () => load('manual') }, t('retry'))) : null,
          body,
          h('footer', { className: 'idk-footer' }, t('footer'))))
    }

    function safeUuid() {
      try {
        if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') return globalThis.crypto.randomUUID()
      } catch {}
      return 'idk-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10)
    }

    return {
      inject: ['slots', 'locale', 'remote', 'remote:session', 'uiWorkspace'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, DICT), 'idk-glossary: dictionaries')
        const t = ctx.locale.bind(NS)

        async function startOrganize() {
          const sessionRemote = ctx.remote && ctx.remote.session
          if (!sessionRemote || typeof sessionRemote.create !== 'function' || typeof sessionRemote.prompt !== 'function') {
            throw new Error(t('organizeUnavailable'))
          }
          const created = await sessionRemote.create({})
          if (!created || created.ok !== true) {
            throw new Error(created && created.error && created.error.message ? created.error.message : 'session.create failed')
          }
          const sessionId = created.value && created.value.sessionId
          if (!sessionId) throw new Error('session.create returned no session id')
          let clientTimeZone
          try { clientTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone } catch {}
          const payload = {
            requestId: safeUuid(), sessionId, mode: 'queue',
            content: [{ type: 'text', text: ORGANIZE_PROMPT }],
            ...(clientTimeZone ? { clientTimeZone } : {}),
          }
          const accepted = await sessionRemote.prompt(payload)
          if (!accepted || accepted.ok !== true) {
            throw new Error(accepted && accepted.error && accepted.error.message ? accepted.error.message : 'session.prompt failed')
          }
          if (ctx.uiWorkspace && typeof ctx.uiWorkspace.openSession === 'function') ctx.uiWorkspace.openSession(sessionId)
          return sessionId
        }

        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          locale: NS,
          inject: () => ({ startOrganize }),
        }, GlossaryPage))
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 30,
          locale: NS,
          label: () => t('panel'),
        }, PanelIcon))
      },
    }
  },
})
