# Discord Bot — TypeScript

A Discord bot built with **discord.js v14** and **TypeScript**, containerised with an optimised three-stage Docker image.

## Stack

| Tool | Version |
|------|---------|
| Node.js | 22-alpine |
| discord.js | 14.x |
| TypeScript | 5.x |
| Docker | three-stage build |

## Project Structure

```
discord-bot-typescript/
├── src/
│   └── bot.ts               # Bot entry point
├── package.json
├── tsconfig.json
├── Dockerfile               # Three-stage optimised image
├── docker-compose.yml
├── .dockerignore
└── .env.example
```

## Getting Started

1. **Copy the env file and fill in your credentials:**
   ```bash
   cp .env.example .env
   ```
   You need both `DISCORD_TOKEN` and `DISCORD_CLIENT_ID` (Application ID from the Discord Developer Portal).

2. **Build and run with Docker Compose:**
   ```bash
   docker compose up -d --build
   ```

3. **View logs:**
   ```bash
   docker compose logs -f
   ```

4. **Stop the bot:**
   ```bash
   docker compose down
   ```

## Local Development (without Docker)

```bash
npm install
cp .env.example .env    # fill in your credentials
npm run dev             # runs via ts-node (no build step)
```

## Building for Production (without Docker)

```bash
npm run build   # compiles src/ → dist/
npm start       # runs dist/bot.js
```

## Available Commands

| Command | Description |
|---------|-------------|
| `/ping` | Check bot latency |
| `/set-availability` | Save a date and availability range in your saved UTC offset |
| `/get-availability` | Check a server member's availability on a date |

Use `/get-availability` with a server member. The date dropdown is optional:
select a date to check one day, or omit it to see each day's availability through
December 13 of the current year. The result is only visible to the person who ran
the command. Redeploy the commands to refresh the date choices when needed.

Every `/set-availability` invocation requires a whole-hour UTC offset (from
UTC-12 through UTC+14). The latest offset is remembered per Discord user ID. The
availability modal includes a date dropdown for upcoming dates through December
13, plus start and end time fields in 24-hour format (for example, `07:00` to
`19:00`). Availability and offset data are saved to `availability.sqlite` in the
bot's working directory; set `AVAILABILITY_DB_PATH` to use a different SQLite
file. The UTC offset is fixed and does not automatically adjust for daylight
saving time.

## Docker Optimisations

- **Three-stage build** — deps → compile → runtime, each stage discards what isn't needed
- **`node:22-alpine`** base — smallest viable Node image (~50 MB)
- **Layer caching** — `package.json` copied before source so dependency installs are cached unless manifests change
- **`npm prune --omit=dev`** — devDependencies (TypeScript, ts-node, @types) are stripped from the final image
- **Non-root user** — runs as `botuser` for security
- **`NODE_ENV=production`** — enables Node.js production optimisations
- **`.dockerignore`** — excludes `node_modules`, `dist`, and secrets from the build context
