# Contributing

Thank you. Bug reports, app tips, and commands Shaheen misunderstood are all useful, in Arabic or English. Please remove private details from pictures and text first.

## Set up

Windows, Node.js 22.12 or later, then `npm ci`, `npm run setup`, `npm start`.

## Where things are

| | |
|---|---|
| `native/talon.cs` | Sees the screen through UI Automation, moves the mouse, types, watches for double `Esc` and for you taking the mouse. |
| `src/intent.js`, `src/reflex.js` | Understand direct commands, with no model. A command runs only if every word in it is understood. |
| `src/runner.js` | Runs steps, asks before risky ones, pauses and resumes. |
| `src/memory.js` | Facts, your own commands and app tips. Nothing is learned from browsers or chat apps, because other people write what is on screen there. |
| `src/brain.js`, `src/providers.js` | Models reached with a key or on this PC. |
| `src/chatgpt.js` | Sign in with ChatGPT, as OpenAI documents it for open-source apps. |
| `src/agents.js`, `src/mcp.js` | Claude and Gemini plans, through their official apps. |
| `src/ear.js`, `src/hearing.js` | Speech to text. |
| `ui/bar.*` | The bar. |
| `ui/overlay.*` | What is drawn on the screen. |

## Tests

| | |
|---|---|
| `npm test` | Quick; no screen needed. |
| `node test/commands.js` | Scores the parser on practice commands and three exams. Don't tune it on an exam: write a new one. |
| `npx electron test/connect.js <folder>` | Every way to connect, against stand-in servers. |
| `npx electron test/e2e.js <folder>` | The whole app. **Moves your mouse** for about 20 seconds. |
| `npx electron test/look.js <folder> [en] [clean]` | A picture of every state. |
| `npx electron test/model.js <folder> <profile>` | Real tasks with the model connected in a **copy** of a profile. Moves your mouse, stops if another window comes to the front, and uses a little of that plan or key. |
| `npx electron test/agents.js <folder> sonnet` | The locks on the real Claude and Gemini apps. Uses a little of your plans. |

## Two rules

1. Anything that sends, deletes, pays or runs a command must go through review in `runner.js`. A change that weakens this won't be merged.
2. Never read, copy or store another app's sign-in.
