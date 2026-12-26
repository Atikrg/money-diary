---
cssclasses:
  - money-wide
---

[[Dashboard]] | [[Calendar]] | [[Expenses]] | [[Income]] | [[Details]]

```dataviewjs
const folder = dv.current().file.folder;
await dv.view((folder ? folder + "/" : "") + "scripts/money", { view: "dashboard", base: folder });
```
