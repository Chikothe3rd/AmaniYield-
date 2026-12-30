# AmaniYield

Farm help on any phone, with no internet. A farmer or herder dials a short code and gets a text menu, the same way people check airtime. They can report a dry borehole, find the nearest water for their animals, or ask if this is a good week to plant.

**Try it: https://amani-yield-chikoma.vercel.app**

![The practice phone and the district office map](docs/screenshot.png)

This is a prototype. The short code is not live on any network. On the website, the phone runs the real menu code and keeps its data in your browser.

## What works

| Part | What it does |
| --- | --- |
| Phone menu | Sign up, report a dry borehole, find water, get planting advice |
| Planting advice | Uses a real seven-day forecast from Open-Meteo and a simple rule of thumb |
| Office map | Shows each report as soon as it is sent |
| Seedling list | Sample listings that can be reserved |
| Server | The same menu for a real USSD gateway, with a PostgreSQL database and SMS |

## How the code is arranged

```
core/      The menu, distances and planting rule. No database or browser code.
web/       The website with the practice phone (React, TypeScript, Vite)
server/    The API for a real gateway (Express, Prisma, PostgreSQL)
database/  Tables and migrations
```

The website and the server both call `answer()` in [`core/menu.ts`](core/menu.ts). USSD networks send everything the caller has typed so far, such as `1*1`, on every key press, so the menu works out where the caller is each time and keeps no session of its own.

## Run it

You need Node 22.18 or newer.

```bash
cd web
npm install
npm run dev     # the website
npm test        # 9 tests for the menu, distances and advice
```

To run the server, copy `.env.example` to `server/.env`, fill it in, then:

```bash
cd server
npm install
npm run generate && npm run migrate
npm start
```

## Limits

- The server starts from my first version's API and has been tidied, but I have not tested it against a live database or a mobile network yet.
- A basic phone cannot send its location, so distances are measured from the caller's nearest town.
- The planting rule looks only at rain and heat. A real service needs an agronomist to check it.
- The first version had a crop scanner that made up its results. I removed it.

## How it was built

First version June 2026. Rebuilt in December 2026 with help from Claude, an AI assistant.
