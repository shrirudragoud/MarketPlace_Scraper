
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';

dotenv.config();
puppeteer.use(StealthPlugin());

// Initialization
const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function runScraper() {
    console.log(`[🚀 marketplace] Starting daily sync at ${new Date().toISOString()}`);

    // 1. Fetch registry
    const { data: registry, error } = await supabase
        .from('market_registry')
        .select('*');

    if (error || !registry) {
        console.error('[Error] Failed to fetch registry:', error);
        return;
    }

    console.log(`[📦 marketplace] Processing ${registry.length} component mappings...`);

    const browser = await puppeteer.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    for (const entry of registry) {
        try {
            console.log(`[🔍 Scrape] Vendor: ${entry.vendor} | Component: ${entry.component_id}`);

            // Fetch last known good price for volatility check
            const { data: lastPriceData } = await supabase
                .from('market_prices')
                .select('price_inr')
                .eq('registry_id', entry.id)
                .order('scraped_at', { ascending: false })
                .limit(1)
                .single();

            const lastPrice = lastPriceData?.price_inr || 0;

            // Retry logic for unstable pages
            let data = null;
            let attempts = 0;
            while (attempts < 2 && (!data || data.price === 0)) {
                if (attempts > 0) console.log(`   [🔁 Retry] Retrying ${entry.component_id} attempt ${attempts + 1}...`);
                data = await scrapeVendor(browser, entry.vendor, entry.vendor_product_url, entry.component_id);
                attempts++;
            }

            if (data && data.price > 0) {
                // Validation Pipeline
                const validation = validatePrice(data.price, lastPrice, entry.component_id);

                // 2. Insert into PENDING table
                const { data: pending, error: pError } = await supabase.from('market_pending_prices').insert({
                    registry_id: entry.id,
                    price_inr: data.price,
                    is_in_stock: data.inStock,
                    status: validation.isValid ? 'pending' : 'flagged',
                    validation_notes: validation.notes,
                    screenshot_name: data.screenshotName,
                    scraped_at: new Date().toISOString()
                }).select().single();

                if (pError) throw pError;

                // 3. AUTO-PROMOTION (Trust But Verify)
                if (validation.isValid && pending) {
                    console.log(`   [⚡ Auto-Approve] ${entry.component_id}: Verified within logic bounds (₹${data.price}).`);
                    await promoteToLive(entry.id, data.price, data.inStock, (pending as any).id);
                } else {
                    console.warn(`   [🚩 Review Required] ${entry.component_id}: ${validation.notes}`);
                }

                // Sync Registry metadata
                await supabase.from('market_registry').update({ last_sync_at: new Date().toISOString() }).eq('id', entry.id);
            }
        } catch (err) {
            console.error(`[❌ Failed] ${entry.component_id} @ ${entry.vendor}:`, err);
        }
        await new Promise(r => setTimeout(r, 2000 + Math.random() * 3000));
    }

    await browser.close();
    console.log(`[🏁 marketplace] Sync cycle complete.`);
}

/**
 * Internal helper to duplicate the backend's promotion logic for CLI runs.
 */
async function promoteToLive(registryId: string, price: number, inStock: boolean, pendingId: string) {
    // 1. Update Market Prices (The "Live" Table)
    const { error: liveError } = await supabase.from('market_prices').insert({
        registry_id: registryId,
        price_inr: price,
        is_in_stock: inStock,
        scraped_at: new Date().toISOString()
    });

    if (liveError) throw liveError;

    // 2. Update status to 'approved'
    await supabase.from('market_pending_prices')
        .update({ status: 'approved' })
        .eq('id', pendingId);

    console.log(`   [✅ Live] ${registryId} is now reflecting in customer dashboard.`);
}

async function scrapeVendor(browser: any, vendor: string, url: string, componentId: string) {
    const page = await browser.newPage();
    try {
        // 1. Human Mimicry Configuration
        await page.setViewport({ width: 1366, height: 768 });
        await page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36');

        // 2. Headless Header Injection (Avoids common bot-checks)
        await page.setExtraHTTPHeaders({
            'Accept-Language': 'en-GB,en-US;q=0.9,en;q=0.8',
            'Referer': 'https://google.com'
        });

        // 3. Navigation with Anti-Robot Settle Time
        await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });

        // Phase Alpha: Stealth Movement (Mimic human reading)
        await page.mouse.move(100, 100);
        await new Promise(r => setTimeout(r, 1000));
        await page.evaluate(() => window.scrollBy(0, 300));
        await new Promise(r => setTimeout(r, 1000));

        // Check for Cloudflare / Robot Challenge
        const pageTitle = await page.title();
        if (pageTitle.includes('Cloudflare') || pageTitle.includes('Just a moment')) {
            console.warn(`   [🛑 Bot Blocked] ${vendor} is challenging. Attempting 15s settle...`);
            await new Promise(r => setTimeout(r, 15000));
            // Refresh to see if challenge passed
            await page.reload({ waitUntil: 'domcontentloaded' });
        }

        let price = 0;
        let inStock = true;
        let priceText = "Unknown";

        // Let the page hydrate
        await new Promise(r => setTimeout(r, 3000));

        // 2. Try JSON-LD Extraction (The "Machine Gold")
        const jsonLdData = await page.$$eval('script[type="application/ld+json"]', (scripts: any[]) => {
            return scripts.map(s => {
                try { return JSON.parse(s.innerText); } catch { return null; }
            }).filter(Boolean);
        });

        // Search for Product/Offer schema
        for (const schema of jsonLdData) {
            const graph = schema['@graph'] || [schema];
            for (const item of graph) {
                if (item['@type'] === 'Product' || item.offers) {
                    const offer = Array.isArray(item.offers) ? item.offers[0] : item.offers;
                    if (offer && offer.price) {
                        price = parseFloat(String(offer.price).replace(/,/g, ''));
                        inStock = offer.availability?.includes('InStock') || offer.availability === 'http://schema.org/InStock';
                        priceText = `JSON-LD: ${offer.price}`;
                        break;
                    }
                }
            }
            if (price > 0) break;
        }

        // 3. Fallback to CSS if JSON-LD fails
        if (price === 0) {
            if (vendor === 'robu') {
                // Precision Targeting for Robu
                priceText = await page.evaluate(() => {
                    const selectors = [
                        '.summary .price ins .woocommerce-Price-amount bdi', // Sale Price
                        '.summary .price .woocommerce-Price-amount bdi',     // Regular Price
                        '.price .woocommerce-Price-amount bdi',             // Catch-all
                        '[data-price-amount]'                             // Attribute-based
                    ];
                    for (const s of selectors) {
                        const el = document.querySelector(s) as HTMLElement;
                        if (el && el.innerText.trim() && parseFloat(el.innerText.replace(/[^0-9.]/g, '')) > 0) {
                            return el.innerText;
                        }
                    }
                    return "0";
                });
                price = parsePrice(priceText);
            } else if (vendor === 'robocraze') {
                // Shopify specific targeting
                priceText = await page.$eval('.product-single__price, .price-item--regular', (el: any) => el.innerText).catch(() => "0");
                price = parsePrice(priceText);
            } else {
                priceText = await page.$eval('.price, .ourprice, .price__container, .product-price', (el: any) => el.innerText).catch(() => "0");
                price = parsePrice(priceText);
            }
        }

        // 4. Visual "Target-Lock" (Screenshot Reliability)
        const cleanComponentId = componentId.replace(/[^a-z0-9]/gi, '_');
        const screenshotName = `${cleanComponentId}_${vendor}_${Date.now()}.png`;
        const screenshotPath = `snapshots/${screenshotName}`;

        try {
            // Scroll to find the "Heart" of the page (Price or Product)
            await page.evaluate(() => {
                const target = document.querySelector('.product-title, .price, h1, .product_title, .summary');
                if (target) {
                    target.scrollIntoView({ behavior: 'instant', block: 'center' });
                }
            });
            await new Promise(r => setTimeout(r, 1500)); // Let scroll & animations settle
            await page.screenshot({ path: screenshotPath, fullPage: false });
        } catch (sErr) {
            console.warn(`   [⚠️ Screenshot] Failed to capture snapshot: ${sErr}`);
        }

        console.log(`   [Debug] Method: ${priceText} | Price: ₹${price} | Screenshot: ${screenshotName}`);
        return { price, inStock, screenshotName };
    } finally {
        await page.close();
    }
}

/**
 * Phase 1: Validation Engine
 * Implements Price Guardrails and Volatility Checks
 */
function validatePrice(newPrice: number, oldPrice: number, componentId: string): { isValid: boolean; notes: string } {
    const notes: string[] = [];

    // 1. Category-based Floor Checks
    const id = componentId.toLowerCase();
    if ((id.includes('sensor') || id.includes('module')) && newPrice < 10) {
        notes.push("Below Sensor Floor (₹10)");
    }
    if ((id.includes('arduino') || id.includes('esp32') || id.includes('atmega')) && newPrice < 100) {
        notes.push("Below MCU Floor (₹100)");
    }

    // 2. Volatility Check (> 20% change)
    if (oldPrice > 0) {
        const changePercent = Math.abs((newPrice - oldPrice) / oldPrice);
        if (changePercent > 0.20) {
            notes.push(`High Volatility: ${Math.round(changePercent * 100)}% change`);
        }
    }

    return {
        isValid: notes.length === 0,
        notes: notes.join(', ') || 'OK'
    };
}

/**
 * Robustly parses a price string like "₹ 1,250.00" or "Sale Price ₹61"
 */
function parsePrice(text: string): number {
    // 1. Remove commas (common in INR)
    const sanitized = text.replace(/,/g, '');

    // 2. Find anything that looks like a number (e.g. 1250.00)
    // We look for a sequence of digits optionally followed by a dot and more digits
    const match = sanitized.match(/\d+(\.\d+)?/);

    if (match) {
        return parseFloat(match[0]);
    }
    return 0;
}

// Removed auto-run to allow orchestration
