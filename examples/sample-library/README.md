# 示例术语库：Git 版本控制与协作

这个目录中的 [`library.json`](library.json) 是一份 schema v2 的示例术语库，用来演示归一化结构和基础领域组织方式，包括：

- 基础领域、术语词典、工具、流程和任务措辞；
- 条目收藏；
- 隐式收集开关的持久化设置（`settings.implicitCollection`）；
- 用户画像与会话记录。

## 如何预览

不要把这里的文件覆盖你正在使用的 `~/.dsh/idk/library.json`。可以把示例文件复制到单独目录，然后把插件的 `storeDir` 指向该目录，例如：

```yaml
- id: idk-glossary
  name: 'dsh-idk-glossary'
  config:
    storeDir: 'D:\path\to\sample-library'
```

随后打开 DSH 左侧的「IDK 术语库」面板即可看到示例内容。预览结束后把 `storeDir` 改回或删除即可，不会影响你的术语库。

英文示例见 [`../sample-library-en/`](../sample-library-en/README.md)。
