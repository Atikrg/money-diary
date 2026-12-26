---
cssclasses:
  - money-wide
---

# Money Diary

Know where every rupee went.

[[Dashboard]] | [[Calendar]] | [[Expenses]] | [[Income]] | [[Details]]

```dataviewjs
const folder = dv.current().file.folder;
await dv.view((folder ? folder + "/" : "") + "scripts/money", { view: "home", base: folder });
```

## Set up once

1. **Settings → Community plugins → Turn on community plugins**.
2. **Browse**, search for **Dataview**, then **Install** and **Enable**.
3. In Dataview's settings, turn on **Enable JavaScript queries**. This lets code in your notes run, so turn it on only in a vault whose notes you trust.
4. Close this note and open it again.

If you see code where the figures should be, one of these steps is missing.

## Every day

- Add an expense on the [[Dashboard]].
- Add this month's income there too, so the daily limit works.
- To change or delete an entry, edit its line in [[Expenses]].

To try the views with made-up data, see [[Sample expenses]].
