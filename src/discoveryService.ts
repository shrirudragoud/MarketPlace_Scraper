
/**
 * Marketplace Discovery Service
 * Helps map raw component IDs to specific Vendor URLs.
 * Logic: Search -> Rank Results -> Return Suggestion.
 */

import puppeteer from 'puppeteer';

export interface DiscoveryResult {
    title: string;
    url: string;
    price: number;
    match_score: number;
    vendor: string;
}

export class DiscoveryService {
    static async searchRobu(query: string): Promise<DiscoveryResult[]> {
        const browser = await puppeteer.launch({
            headless: true,
            args: ['--no-sandbox', '--disable-setuid-sandbox']
        });
        const page = await browser.newPage();
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36');

        const searchUrl = `https://robu.in/?s=${encodeURIComponent(query)}&post_type=product`;

        try {
            await page.goto(searchUrl, { waitUntil: 'networkidle2', timeout: 60000 });
            // Wait for products to load or search to settle
            await new Promise(r => setTimeout(r, 4000));

            const results = await page.$$eval('li.product', (elements: any[]) => {
                return elements.slice(0, 5).map(el => {
                    const titleEl = el.querySelector('.woocommerce-loop-product__title');
                    const linkEl = el.querySelector('a');
                    const priceEl = el.querySelector('.price .woocommerce-Price-amount bdi');

                    return {
                        title: titleEl?.innerText || 'Unknown',
                        url: linkEl?.href || '',
                        price: priceEl ? parseFloat(priceEl.innerText.replace(/[^0-9.]/g, '')) : 0,
                    };
                });
            });

            return results.map(r => ({
                ...r,
                vendor: 'robu',
                match_score: this.calculateMatchScore(query, r.title, r.price)
            }));
        } finally {
            await browser.close();
        }
    }

    private static calculateMatchScore(query: string, title: string, price: number): number {
        let score = 0;
        const q = query.toLowerCase();
        const t = title.toLowerCase();

        // 1. Title Keyword Match
        const keywords = q.split(' ');
        keywords.forEach(kw => {
            if (t.includes(kw)) score += 20;
        });

        // 2. Exact Phrase Match
        if (t.includes(q)) score += 40;

        // 3. Price Filter (Common sense guardrail)
        // If price is 0, it's likely out of stock or wrong.
        if (price === 0) score -= 50;

        // If it's too cheap to be the main part (e.g. ₹5 for an Arduino), it's likely an accessory.
        if (q.includes('arduino') && price < 100) score -= 80;

        return Math.min(score, 100);
    }
}
