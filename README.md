# CRG Procurement

Multi-market, multi-concept vendor price comparison tool for CRG Restaurant Group.

## Features
- **Corporate admin** — upload weekly vendor price lists (any format), push to one or multiple markets in one click
- **Market managers** — log in per market + concept, see only their approved vendors, compare normalized prices
- **AI-powered parsing** — drop any vendor file (CSV, Excel, PDF, TXT) and AI extracts and normalizes prices automatically
- **Concept assignment** — vendors can be toggled per concept within a market
- **Update history** — full log of every price update pushed by corporate

## Markets
Miami · Orlando · Tampa · Plano · DMV

## Concepts
Bulla Gastrobar · Pisco y Nazca · Beehive Kitchen · Havana Harry's

---

## Deploying to Vercel (2 minutes)

### Prerequisites
- A [Vercel](https://vercel.com) account (free)
- An [Anthropic API key](https://console.anthropic.com) — the app uses Claude to parse vendor files

### Steps

1. **Push to GitHub**
   ```bash
   cd crg-procurement
   git init
   git add .
   git commit -m "initial"
   # create a repo on github.com, then:
   git remote add origin https://github.com/YOUR_ORG/crg-procurement.git
   git push -u origin main
   ```

2. **Import in Vercel**
   - Go to [vercel.com/new](https://vercel.com/new)
   - Import your GitHub repo
   - Framework preset: **Vite** (auto-detected)
   - Click **Deploy** — no environment variables needed at build time

3. **Set your API key in the app**
   - Open your deployed URL
   - The first time you log in as Corporate Admin, go to **Settings → API key**
   - Paste your Anthropic API key — it's stored locally in the browser, never sent anywhere except Anthropic's API

4. **Share the URL** with your team

---

## Default PINs (change these after first login!)

| Role | PIN |
|------|-----|
| Corporate Admin | `9999` |
| All market managers | `1234` |

Change PINs: Corporate Admin → Settings tab

---

## Local development

```bash
npm install
npm run dev
```

Open http://localhost:5173

---

## Data storage

All vendor data and PINs are stored in the **browser's IndexedDB** (per device). This means:
- Each device/browser has its own data store
- For a shared team environment, consider migrating to a backend (Supabase, Firebase, etc.) — happy to help with that

## Tech stack
- React 18 + Vite
- idb-keyval (IndexedDB wrapper)
- Anthropic Claude API (claude-sonnet-4-20250514)
- Tabler Icons
- Inter font
