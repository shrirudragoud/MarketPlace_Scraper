
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { runScraper } from './index';
import { bulkDiscover } from './bulkDiscover';

dotenv.config();

async function main() {
    const args = process.argv.slice(2);
    const command = args[0] || 'help';

    console.log(`\n--- 🏛️ Marketplace Orchestrator ---`);
    console.log(`Timestamp: ${new Date().toISOString()}`);

    switch (command) {
        case 'discover':
            console.log(`[Mode] Full Discovery: Finding new mappings for all unmapped components...`);
            await bulkDiscover();
            break;

        case 'sync':
            console.log(`[Mode] Price Sync: Refreshing prices for all registered components...`);
            await runScraper();
            break;

        case 'full':
            console.log(`[Mode] End-to-End: Running Discovery THEN Sync...`);
            await bulkDiscover();
            console.log(`\n--- ⏳ Discovery Complete. Switching to Sync in 5s... ---\n`);
            await new Promise(r => setTimeout(r, 5000));
            await runScraper();
            break;

        default:
            console.log(`\nUsage:`);
            console.log(`  npx ts-node src/main.ts discover  - Maps new URLs to unmapped parts`);
            console.log(`  npx ts-node src/main.ts sync      - Updates prices for existing URLs`);
            console.log(`  npx ts-node src/main.ts full      - Runs both sequentially`);
            break;
    }

    console.log(`\n--- 🏁 Work Complete ---`);
}

main().catch(err => {
    console.error(`\n[🛑 Fatal Error]:`, err);
    process.exit(1);
});
