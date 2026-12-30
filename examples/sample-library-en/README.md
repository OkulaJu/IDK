# Sample glossary: Git version control and collaboration

The [`library.json`](library.json) in this directory is a schema v2 sample glossary. It demonstrates the normalized structure and foundational-domain organization, including:

- a foundational domain, dictionary-style terms, tools, flows, and task phrasing;
- item favorites;
- the saved implicit-collection preference (`settings.implicitCollection`);
- the learner profile and session notes.

## Previewing the sample

Do not overwrite the `~/.dsh/idk/library.json` used by your own glossary. Copy the sample files into a separate directory and point the plugin's `storeDir` at that directory, for example:

```yaml
- id: idk-glossary
  name: 'dsh-idk-glossary'
  config:
    storeDir: 'D:\path\to\sample-library-en'
```

Then open the **IDK glossary** panel from the DSH left sidebar to view the sample. When you are done, change or remove `storeDir`; your own glossary is not affected.

A Chinese version of this sample is available at [`../sample-library/`](../sample-library/README.md).
