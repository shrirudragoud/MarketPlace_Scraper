# 🏛️ Marketplace Scaling Engine

Automated Component Discovery and Pricing Scraper for Electronics Marketplace.

## 🚀 Overview
This engine automates the process of finding electronic components on vendor websites (Robu, Robocraze, etc.) and keeping their prices synced in real-time.

### Key Capabilities:
- **Smart Discovery**: Automatically maps internal Database IDs (e.g., `HCSR04`) to Vendor URLs.
- **Price Scraper**: Stealth-mode browser automation to pull prices, stock status, and screenshots.
- **Revenue Engine**: Logic to calculate final customer pricing (+Buffer, +Sourcing, +GST).
- **Human Mimicry**: Randomized delays and mouse movements to prevent IP banning.

---

## 🛠️ Commands
Run these from the root directory:

| Command | Action |
| :--- | :--- |
| `npm run discover` | **Find Links**: Maps unmapped components in your DB to vendor URLs. |
| `npm run sync` | **Update Prices**: Refresh price/stock for all registered mappings. |
| `npm run full` | **End-to-End**: Run Discovery then Sync (Best for automation). |

---

## 🏛️ Configuration
Create a `.env` file in the root:
```env
SUPABASE_URL=your_project_url
SUPABASE_SERVICE_ROLE_KEY=your_key
NODE_ENV=production
```

## 🏗️ Technical Stack
- **Runtime**: Node.js + TypeScript (`ts-node`)
- **Automation**: Puppeteer Extra (Stealth Plugin)
- **Database**: Supabase
- **Validation**: Custom Float/Pricing volatility guardrails
