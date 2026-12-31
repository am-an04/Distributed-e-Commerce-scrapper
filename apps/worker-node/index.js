require('dotenv').config();
const connectDB = require('../../libs/database/connection');
const { connectRedis } = require('../../libs/redis/client');
const runScraper = require('./engine/scraper');
const Product = require('../../libs/database/Product');
const { parsePrice, parseRating, webUrl, calculateDiscount } = require('../../libs/utils/parser');
const { isPhoneSearch, matchesPhone } = require('../../libs/utils/phoneSearch');
const storeConfigs = require('./scrapers/siteConfigs');

const { finishStore, key, queueName } = require('../../libs/redis/searchQueue');

const http = require('http');

// Render Web Service health endpoint (starts when PORT is assigned by host)
const PORT = process.env.LOCAL_WORKER ? undefined : process.env.PORT;
if (PORT) {
    const healthServer = http.createServer((req, res) => {
        if (req.url === '/health' || req.url === '/') {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                status: 'healthy',
                service: 'worker-node',
                uptime: process.uptime(),
                timestamp: new Date().toISOString()
            }));
        } else {
            res.writeHead(404);
            res.end();
        }
    });

    healthServer.listen(PORT, () => {
        console.log(`🌐 Worker Health Server active on port ${PORT}`);
    });
}

const shutdown = async () => {
    console.log("🛑 Worker shutting down...");
    if (runScraper.closeBrowser) {
        await runScraper.closeBrowser();
    }
    process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// Reuse only successful results for a short time, never share search IDs.
const recent = new Map();
const cacheMs = 120000;

async function collect(store, config, query) {
    const url = config.searchUrl(query);
    const hit = recent.get(url);
    if (hit && hit.expires > Date.now()) return hit.rows;
    const phonesOnly = isPhoneSearch(query);
    // Look beyond the first row when sponsored accessories occupy early slots.
    const data = await runScraper(url, store, config, phonesOnly ? 24 : 8);
    if (!Array.isArray(data)) return null;
    const rows = new Map();
    for (const item of data) {
        if (rows.size >= 8) break;
        if (!item?.title || item.title === 'N/A') continue;
        if (phonesOnly && !matchesPhone(query, item.title)) continue;
        const price = parsePrice(item.price);
        const original = parsePrice(item.originalPrice);
        const productUrl = webUrl(item.url, url);
        if (!price || !productUrl) continue;
        rows.set(productUrl, {
            title: item.title, price, url: productUrl, store: config.name || store,
            originalPrice: original > price ? original : null,
            discount: calculateDiscount(price, original),
            rating: parseRating(item.rating), image: webUrl(item.image, url),
            imageAlternates: (item.imageAlternates || []).map(src => webUrl(src, url)).filter(Boolean),
            lastScraped: new Date()
        });
    }
    const products = [...rows.values()];
    if (products.length) {
        if (recent.size >= 64) recent.delete(recent.keys().next().value);
        recent.set(url, { rows: products, expires: Date.now() + cacheMs });
    }
    return products;
}

async function start() {
    await connectDB();
    const redis = await connectRedis();

    console.log("🚀 Worker started...");

    while (true) {
        try {
            const taskData = await redis.brPop(queueName, 0);

            if (!taskData) continue;

            const { name, query, searchId } = JSON.parse(taskData.element);
            if (!Object.hasOwn(storeConfigs, name) || !searchId || typeof query !== 'string') continue;
            if (!await redis.exists(key(searchId))) continue;
            const store = name;
            const config = storeConfigs[store];
            let success = false;
            const started = Date.now();
            try {
                const rows = await collect(store, config, query);
                if (!rows) continue;
                if (rows.length) {
                    await Product.bulkWrite(rows.map(row => ({
                        updateOne: {
                            filter: { url: row.url, searchId },
                            update: { $set: { ...row, searchId } },
                            upsert: true
                        }
                    })), { ordered: false });
                }
                console.log(`[${store}] ${rows.length} products, ${rows.filter(row => row.image).length} photos in ${Date.now() - started}ms`);
                success = true;
            } finally {
                await finishStore(redis, searchId, store, success);
            }
        } catch (err) {
            console.error("❌ Worker Loop Error:", err.message);
            await new Promise(resolve => setTimeout(resolve, 1000));
        }
    }
}

start().catch(error => {
    console.error('Worker startup failed:', error.message);
    process.exit(1);
});
