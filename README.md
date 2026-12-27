# My 2027

A private daily goals check-in that installs on a phone and works offline. No account, analytics or server: data stays in the browser's IndexedDB on the device.

Personal content is imported on first launch from a `seed.json` file, which git ignores and the build never includes. `seed.example.json` is made-up sample data that shows the format.

| Command | What it does |
| --- | --- |
| `npm install` | Install dependencies |
| `npm run dev` | Run locally |
| `npm test` | Date, goal, backup and storage tests |
| `npm run build` | Build the site into `dist` |
| `npm run test:e2e` | Phone-sized test of the built app, including offline |
| `npm run check:privacy` | Check the build and publishable files for anything in `seed.json` |

Backups are plain JSON and are not encrypted, so keep them somewhere private.
