# SIYASYS

A free system design course, from your first server to a billion users. Simple language, moving diagrams, simulators you can break, and a quiz in every lesson.

The course has 17 parts and 203 lessons, all of them written, and 47 interactive simulators. Four projects in Python, with code you can run and break, are in `projects/`. Ten class designs in Python, with tests, are in `lld/`.

## Run it

Needs Node 22.23.4 or newer.

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # writes the finished site to dist/
npm run check    # types
npm test         # simulator maths, diagrams and syllabus links
```

The result is a static site, so any static host can serve `dist/`. Set `SITE_URL` (for example `https://siyasys.example`) in the host's settings to get canonical links and a sitemap.

## Where things are

| Path | What it holds |
|---|---|
| `src/lib/syllabus.ts` | Every part and lesson, in order. Change the course here |
| `src/content/lessons/<part>/<lesson>.mdx` | The lessons |
| `projects/` | The code of the four projects, their attacks and measured results. It has its own README |
| `src/content/projects/*.mdx` | The guides to the projects, shown at /projects |
| `src/lib/iso.ts` | The isometric drawing kit: servers, gates, databases, people |
| `src/lib/palette.ts` | The two looks, soft mint by day and deep blue by night, and the colours of each part's buildings |
| `src/lib/scene.ts` | Turns a few lines of text into a moving diagram |
| `src/lib/models.ts` | The arithmetic behind the simulators |
| `src/components/sims/` | The simulators |
| `src/lib/stories.ts`, `grow.ts`, `cases.ts`, `sheets.ts` | The step-by-step scenes, growing products, fix-it cases and cheatsheets, shown at /scenes, /grow, /fix and /cheatsheets |
| `src/components/story/` | The player for those scenes and cases |
| `src/lib/progress.ts` | Saved progress. Kept in the browser today, and the only file to change when accounts arrive |

## Add a lesson

1. Find its slug in `src/lib/syllabus.ts`.
2. Create `src/content/lessons/<part>/<slug>.mdx`. It becomes readable everywhere on the site automatically.

```mdx
---
minutes: 9
idea: "One sentence that holds the whole lesson."
recap:
  - "Three or more things to remember."
quiz:
  - q: "A question?"
    options:
      - "The correct answer always goes first. The page shuffles them."
      - "A believable wrong answer"
      - "Another one"
    why: "Why the first one is right."
---

Text, with diagrams and simulators where they help.

<Scene d={`
you: person 0,0 "You"
app: server 3.4,0 "Server"
you > app "a question"
app > you "an answer"
`} caption="What to notice." />

<Sim name="cache" />
<Note title="Worth knowing">...</Note>
<Note kind="trap" title="A common mistake">...</Note>
<Note kind="real" title="A real event">...</Note>
<Fold title="Go deeper: ...">...</Fold>
```

### Diagram language

- `id: kind x,y "Label"` places a building. `x` runs down to the right and `y` down to the left. About 3.4 apart looks right. Add `dead` or `hot` at the end to change its state.
- `a > b "text"` is one numbered step. Steps play in order.
- `a ~ b` is steady traffic, and `a x b` is a broken road.
- Kinds: person, crowd, phone, server, big, gate, cache, db, replica, queue, worker, cdn, dns, store, wall, service, clock, tree.

The build stops with a clear message if a kind is unknown or a road would run through another building.

## Add a step-by-step scene

Add a story to `src/lib/stories.ts`. Its `map` places every building once, and each step's `show` says what is standing and what moves. The page, the list and the links from the lessons follow by themselves.

- `s` shows a building, `s"New label"` renames it, `s=80` shows how busy it is, `s!` is hot and `s-` is dead.
- `u~s` is traffic, `u~~s` heavy traffic, `u>s"asks"` one numbered step, and `u#s` a broken road.

Cases in `cases.ts` use the same language. `npm test` draws every step and reports roads that run through a building, unknown lessons and cases that cannot be solved.
