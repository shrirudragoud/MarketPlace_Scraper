
import { DiscoveryService } from './discoveryService';

async function main() {
    const query = process.argv[2] || 'Arduino Uno R3';
    console.log(`\n🔍 Searching Marketplace for: "${query}"...`);

    try {
        const results = await DiscoveryService.searchRobu(query);

        console.log(`\n✅ Found ${results.length} potentials on Robu:`);
        results.sort((a, b) => b.match_score - a.match_score).forEach((r, i) => {
            console.log(`\n[${i + 1}] ${r.title}`);
            console.log(`    Price: ₹${r.price}`);
            console.log(`    Score: ${r.match_score}/100`);
            console.log(`    URL: ${r.url}`);
        });

        console.log(`\n💡 To apply, add the URL of the most relevant item to your market_registry table.`);
    } catch (e) {
        console.error("Discovery failed:", e);
    }
}

main();
