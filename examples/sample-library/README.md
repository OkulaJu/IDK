# 示例术语库：Git 版本控制与协作

这个目录中的 [`library.json`](library.json) 是一份示例术语库，用来演示 IDK 术语库的完整数据结构，包括：

- 领域、术语、流程、工具和任务措辞；
- 用户画像；
- 会话记录。

## 如何预览

不要把这里的文件覆盖你正在使用的 `~/.dsh/idk/library.json`。可以把示例文件复制到单独目录，然后把插件的 `storeDir` 指向该目录，例如：

```yaml
- id: idk-glossary
  name: 'dsh-idk-glossary'
  config:
    storeDir: 'D:\path\to\sample-library'
```

随后打开 DSH 左侧的「IDK 术语库」面板即可看到示例内容。预览结束后把 `storeDir` 改回或删除即可，不会影响你的术语库。
