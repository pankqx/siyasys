# SIYASYS

A free system design course, from your first server to a billion users. Simple language, moving diagrams, simulators you can break, and a quiz in every lesson.

**Open the site: [siyasys.vercel.app](https://siyasys.vercel.app/)**

<a href="https://siyasys.vercel.app/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/home-night.png">
    <img src="docs/home-day.png" alt="The SIYASYS home page: small buildings joined by a road, beside the words Learn to build systems for a billion people">
  </picture>
</a>

It is made for two goals: learning system design properly, from complete beginner to professional, and preparing for interviews. There is no account to create. Your progress is saved in your browser.

New here? Start with [the first lesson](https://siyasys.vercel.app/learn/foundations/what-is-system-design/), or see [the path](https://siyasys.vercel.app/path/) from beginner to master.

## What is on the site

| Page | What you find there |
|---|---|
| [Course](https://siyasys.vercel.app/course/) | 17 parts and 203 lessons, each with a quiz |
| [Path](https://siyasys.vercel.app/path/) | Seven levels from beginner to master, each with a lab in Python and a test |
| [Practice](https://siyasys.vercel.app/practice/) | The start page for the four kinds of practice below |
| [Scenes](https://siyasys.vercel.app/scenes/) | 17 stories about real problems, one step at a time |
| [Grow](https://siyasys.vercel.app/grow/) | A shop, a chat, a video platform and a food delivery, each grown in five stages |
| [Fix it](https://siyasys.vercel.app/fix/) | 14 broken systems to repair |
| [Lab](https://siyasys.vercel.app/lab/) | All 47 simulators in one place |
| [Projects](https://siyasys.vercel.app/projects/) | Four systems in Python to build, break and repair |
| [Interview](https://siyasys.vercel.app/interview/) | Study plans, patterns and 17 mock interviews |
| [Cheatsheets](https://siyasys.vercel.app/cheatsheets/) | One for each part of the course |
| [Glossary](https://siyasys.vercel.app/glossary/) | The words of system design, explained simply |

## The course

| | Part | Lessons |
|---|---|---|
| 1 | [Foundations](https://siyasys.vercel.app/course/#foundations) | 11 |
| 2 | [APIs and communication](https://siyasys.vercel.app/course/#apis) | 9 |
| 3 | [Scaling servers](https://siyasys.vercel.app/course/#scaling) | 8 |
| 4 | [Caching and CDNs](https://siyasys.vercel.app/course/#caching) | 8 |
| 5 | [Databases](https://siyasys.vercel.app/course/#databases) | 11 |
| 6 | [Scaling data](https://siyasys.vercel.app/course/#scaling-data) | 10 |
| 7 | [Queues and streams](https://siyasys.vercel.app/course/#async) | 11 |
| 8 | [Distributed systems theory](https://siyasys.vercel.app/course/#distributed) | 12 |
| 9 | [Reliability](https://siyasys.vercel.app/course/#reliability) | 9 |
| 10 | [Low-level design](https://siyasys.vercel.app/course/#low-level-design) | 21 |
| 11 | [Architecture styles](https://siyasys.vercel.app/course/#architecture) | 11 |
| 12 | [Running it in production](https://siyasys.vercel.app/course/#operations) | 10 |
| 13 | [Security and privacy](https://siyasys.vercel.app/course/#security) | 10 |
| 14 | [Building blocks](https://siyasys.vercel.app/course/#building-blocks) | 14 |
| 15 | [Case studies](https://siyasys.vercel.app/course/#case-studies) | 26 |
| 16 | [AI and data platforms](https://siyasys.vercel.app/course/#ai-and-data) | 10 |
| 17 | [Interviews and mastery](https://siyasys.vercel.app/course/#mastery) | 12 |

## The code you can run

| Folder | What it holds | On the site |
|---|---|---|
| [`projects/`](projects/README.md) | A [URL shortener](https://siyasys.vercel.app/projects/url-shortener/), a [chat](https://siyasys.vercel.app/projects/chat/), a [news feed](https://siyasys.vercel.app/projects/news-feed/) and [ticket booking](https://siyasys.vercel.app/projects/ticket-booking/), with 14 attacks that try to break them. Needs Docker | [Projects](https://siyasys.vercel.app/projects/) |
| [`labs/`](labs/README.md) | Seven small programs, one for each level of the path. Plain Python | [Path](https://siyasys.vercel.app/path/) |
| [`lld/`](lld/README.md) | Ten class designs with tests. Plain Python | [Low-level design](https://siyasys.vercel.app/course/#low-level-design) |

## Run the site yourself

Needs Node 22.23.4 or newer.

```bash
git clone https://github.com/pankqx/siyasys.git
cd siyasys
npm install
npm run dev      # http://localhost:4321
npm run build    # writes the finished site to dist/
npm run check    # types
npm test         # simulator maths, diagrams and syllabus links
```

The result is a static site, so any static host can serve `dist/`. Vercel provides the public address by itself. On another host, set `SITE_URL` (for example `https://siyasys.example`) to get canonical links and a sitemap.

## Where things are

| Path | What it holds |
|---|---|
| `src/lib/syllabus.ts` | Every part and lesson, in order. Change the course here |
| `src/content/lessons/<part>/<lesson>.mdx` | The lessons |
| `projects/`, `labs/`, `lld/` | The Python code, described above. The lessons and guides cut their examples out of these files |
| `src/content/projects/*.mdx` | The guides to the projects, shown at /projects |
| `src/lib/path.ts` | The seven levels of the path |
| `src/lib/interview.ts` | The study plans, patterns and mock interviews |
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
