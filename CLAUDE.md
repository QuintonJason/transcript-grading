# CLAUDE.md

@AGENTS.md

Transcript Grading: a local app Quinton uses to grade how well students worked with AI, based on their ChatGPT exports and final code. Next.js 16, SQLite through Drizzle, Tailwind and shadcn/ui.

## Commands

Needs Node 20 (20.19 or newer), the version GitHub uses; `.tool-versions` has the exact one. The SQLite package is compiled for one Node version, so on another one npm stops with an error. On Windows, run `nvm use 20.20.0` first (the switch affects every terminal).

```sh
npm run dev                          # http://localhost:3200 (use localhost, not 127.0.0.1)
npm test                             # all tests
npx vitest run src/lib/scorer        # one folder or file
npx tsc --noEmit                     # type check
npm run build
```

There is no linter. Before opening a pull request, run the type check, tests and build; all three also run on GitHub. When Claude finishes with code that differs from `main`, a hook (`.claude/hooks/test-on-stop.mjs`) runs the tests and sends Claude back if they fail.

If the change touches styles, markup or Quebert tokens, also run the `design-review` skill once the checks pass, before opening the pull request and without being asked. Fix or report what it finds, and say in the summary that it ran. It's Quinton's personal skill, so if it isn't available (in a cloud session, for example), say it was skipped.

If sign-in fails with a server error, `.env.local` is missing or its `SESSION_SECRET` is shorter than 32 characters. See `.env.example`.

## Student data and grades

`data/transcript.db` holds real grades and student work.

- Never test against it. Tests use their own database. To try something in the running app, set `TRANSCRIPT_DB_FILE=scratch.db` and `TRANSCRIPT_BACKUPS=off`. The Claude preview (`.claude/launch.json`) already sets both; plain `npm run dev` opens the real database.
- Don't put student names, transcripts or grades in code, tests, commits or pull requests. The repo is public. Use the made-up samples in `docs/`.
- Never commit `data/` or `.env.local`.

## Rules the code depends on

- **Suggestions never replace grades.** A rescore may change only derived values: the suggested score, metrics and suggested dimension scores. It must not touch the final grade, sliders, notes, reflection or grade records.
- **`gradeRecords` is append-only.** It keeps the evidence behind each saved grade.
- **Code-only evidence is quotes, not a score.** The AI-likelihood score is still stored, but never show it or a label made from it. Don't word the quotes as proof of cheating.
- **Scoring changes need a version bump.** If scores move, bump `TRANSCRIPT_SCORER_VERSION` in `src/lib/scorer/pipeline.ts`, run `npm run test:update-scores`, and review the snapshot diff. The AI-likelihood score has its own version, `CODE_SMELL_SCORER_VERSION`, and no test catches a missed bump. Never update the snapshot just to make a test pass.

## Changing the database

1. Edit `src/lib/db/schema.ts`. Add new columns at the end of the table.
2. Run `npm run db:generate -- --name <what-changed>` and read the SQL. If it drops or rebuilds a table, stop and ask.
3. Run `npm run db:migrate`, which backs up first. This changes the real database, so ask before running it.
4. Commit the schema and migration together.

Never use `drizzle-kit push`.

## Where things are

| Part | Path |
|---|---|
| Reading ChatGPT exports | `src/lib/parser/` |
| Analysis of messages and code | `src/lib/analyzer/` |
| Scores, rubrics, grade records | `src/lib/scorer/` |
| Zip and folder uploads | `src/lib/upload/` |
| API routes, with tests beside them | `src/app/api/` |
| Login guard for every page | `src/proxy.ts` (Next.js 16's name for middleware) |

Import, batch import and rescoring all score through `pipeline.ts`. Change scoring there, not in a route.

## Styles

Use the semantic Tailwind classes (`primary`, `muted`, `destructive`), not raw colors. For status, use `success`, `info`, `warning`, `caution` (between warning and destructive) and `destructive`: plain for text and icons, `-soft` for fills, `-border` for outlines. The status colors are defined in `src/app/globals.css`, and the rest there map to the `quebert-design-system` package. Dark values exist, but nothing in the app turns dark mode on yet.
