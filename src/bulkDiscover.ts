
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { DiscoveryService } from './discoveryService';

dotenv.config();

const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function bulkDiscover() {
    console.log(`[🚀 Bulk Discovery] Starting automated mapping...`);

    const { data: registry } = await supabase.from('market_registry').select('component_id');
    const registeredIds = (registry || []).map(r => r.component_id);

    const { data: components, error } = await supabase
        .from('components')
        .select('id, name')
        .not('id', 'in', `(${registeredIds.map(id => `"${id}"`).join(',') || '"NULL"'})`)
        .order('id', { ascending: true });

    if (error || !components) {
        console.error("Failed to fetch components:", error);
        return;
    }

    console.log(`[📦 Total] Found ${components.length} unmapped components in library.`);

    for (const comp of components) {
        console.log(`\n🔍 Finding: ${comp.name} (${comp.id})`);

        try {
            // Level 1: Search by Full Name (The "Detailed" Search)
            let results = await DiscoveryService.searchRobu(comp.name);
            let bestMatch = results.find(r => r.match_score >= 60);

            // Level 2: ID Fallback (The "Precise" Search)
            if (!bestMatch && comp.id.length > 3) {
                console.log(`   🔄 Retrying with ID: ${comp.id}...`);
                results = await DiscoveryService.searchRobu(comp.id);
                bestMatch = results.find(r => r.match_score >= 60);
            }

            if (bestMatch) {
                console.log(`   ✅ Best Match: ${bestMatch.title} (Score: ${bestMatch.match_score})`);

                // Save to Central Registry
                const { error: insError } = await supabase.from('market_registry').insert({
                    component_id: comp.id,
                    vendor: 'robu',
                    vendor_product_url: bestMatch.url,
                    created_at: new Date().toISOString()
                });

                if (insError) console.error(`   ❌ Failed to save ${comp.id}:`, insError.message);
                else console.log(`   💾 Saved to registry.`);
            } else {
                const topScore = results.length > 0 ? Math.max(...results.map(r => r.match_score)) : 0;
                console.warn(`   ⚠️ No match for ${comp.id} after retry. (Best Score seen: ${topScore})`);
            }

            // Anti-Ban Guardrail: Randomized delay (3-8 seconds)
            const delay = Math.floor(Math.random() * 5000) + 3000;
            console.log(`   ⏳ Sleeping for ${delay / 1000}s...`);
            await new Promise(r => setTimeout(r, delay));
        } catch (e) {
            console.error(`   🛑 Error:`, e);
        }
    }

    console.log(`\n[🏁 Bulk Discovery] Batch complete.`);
}

// Removed auto-run to allow orchestration
