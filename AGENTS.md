<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Knihovna skillů

Skilly společné pro všechny weby jsou v [knihovně skillů](https://github.com/vzdelanibudoucnosti-webs/skills), ne v tomto repozitáři. Platí pro každého agenta:

- **Používej je bez vyzvání**, když úkol odpovídá jejich popisu: `cestina-marketing` na české texty, `design-md`
  a `hallmark` na návrh nových stránek, `marketing-skills` na marketing. Přehled je v README knihovny.
- **Kód piš podle `ponytail`**: nejmenší změna, která úkol celý vyřeší. Superpowers ani gstack nepoužívej.
- **Pravidla tohoto repozitáře mají před skilly přednost.**
- **Když skilly v session nemáš**, spusť v Claude Code `/plugin marketplace add vzdelanibudoucnosti-webs/skills`
  a `/plugin install <plugin>@vzb-skills`. Agent bez pluginů si přečte `SKILL.md` podle odkazu v README knihovny.
- **Nový společný skill** přidej do knihovny, postup je v jejím README. Sem patří jen skill svázaný s tímto projektem.
