# CareShift

A phone app for two parents to keep track of their Kinderkrankentage, the paid days off German parents can take to look after a sick child. You log each sick day once, and both parents can see how many days each of them has left, per child and in total.

It's a web app you install to your home screen (PWA), so there's no app store involved. It's built for one household with one shared login.

## What it does

- Log a sick day in two taps from the home screen: child, parent and dates, with today filled in. You can also enter days taken earlier in the year.
- Track whether each sick day has a doctor's note (Kinderkrankenschein) and whether it has gone to the insurer or employer. Days still missing either show up in a "needs attention" list.
- See days used and left per child and per parent, and against each parent's overall cap. The app warns you as you get close to a limit and asks before you go over it, but it never stops you from saving.
- Keep different limits for each year. 2026 uses 15 days per child and parent with a cap of 35, and the law goes back to 10 and 25 in 2027. Older years keep their own numbers.
- Look at last-synced data offline. Changes need a connection.
- Print or share a year summary per child with each day and its paperwork status.

Every logged day counts as one day. CareShift doesn't skip weekends or public holidays, and it doesn't give legal advice.

## How it's built

React 19, TypeScript and Vite on the front end, TanStack Query for caching and offline reads, and vite-plugin-pwa for install and updates. The backend is [PocketBase](https://pocketbase.io). The schema, access rules and seed data are migrations in `pb_migrations/`.

Sick-day data about children is sensitive health data under GDPR, so it stays on a self-hosted server in the EU. The Docker image bundles PocketBase with the built app, so app and API share one origin. CI runs the tests and publishes the image to GHCR on every push to `main`.

## Running it locally

1. Download [PocketBase](https://github.com/pocketbase/pocketbase/releases) 0.40.6 into the repo root and start it. It picks up `pb_migrations/` from the same folder.
   ```bash
   ./pocketbase serve --http=127.0.0.1:8090 --origins="http://localhost:5173"
   ```
2. Open the admin UI at http://127.0.0.1:8090/_/, create a superuser, and add one record to the `users` collection. That record is the shared household login.
3. Point the app at PocketBase and start it:
   ```bash
   echo "VITE_PB_URL=http://127.0.0.1:8090" > .env.local
   npm install
   npm run dev
   ```

The app refuses to start without `VITE_PB_URL`. Outside of localhost it has to be an `https://` URL.

Parent names start as "Parent 1" and "Parent 2". You can rename them in Settings.

## Tests

```bash
npm test          # unit and flow tests (Vitest)
npm run test:tz   # same tests in a US time zone, to catch date bugs
npm run lint
```

`docs/pocketbase-runbook.md` covers password resets, a lost phone and backups.
