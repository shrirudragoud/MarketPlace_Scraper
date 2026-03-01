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

## 🛠️ Linux/VPS Troubleshooting (Error 127)
If you see `libnspr4.so` or `libnss3.so` errors on a Linux VPS (like Ubuntu 24.04/Noble), run this official auto-installer:

```bash
# Recommended: Let Puppeteer install all Linux dependencies automatically
npx puppeteer browsers install chrome --install-deps
```

**Manual Alternative (Ubuntu 24.04+):**
```bash
sudo apt-get update && sudo apt-get install -y \
  libnss3 libnspr4 libatk1.0-0t64 libatk-bridge2.0-0t64 \
  libcups2t64 libdrm2 libxkbcommon0 libxcomposite1 \
  libxdamage1 libxfixes3 libxrandr2 libgbm1 \
  libasound2t64 libpango-1.0-0 libcairo2
```
