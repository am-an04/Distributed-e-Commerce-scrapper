require('dotenv').config();
const connectDB = require('../../libs/database/connection');
const { connectRedis } = require('../../libs/redis/client');
const runScraper = require('./engine/scraper');
const Product = require('../../libs/database/Product');
const { parsePrice, parseRating, webUrl, calculateDiscount } = require('../../libs/utils/parser');
const storeConfigs = require('./scrapers/siteConfigs');

const { finishStore, key } = require('../../libs/redis/searchQueue');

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

async function start() {
    await connectDB();
    const redis = await connectRedis();

    console.log("🚀 Worker started...");

    while (true) {
        try {
            const taskData = await redis.brPop('scrape_queue', 0);

            if (!taskData) continue;

            const { name, query, searchId } = JSON.parse(taskData.element);
            if (!Object.hasOwn(storeConfigs, name) || !searchId || typeof query !== 'string') continue;
            if (!await redis.exists(key(searchId))) continue;
            const store = name;
            const config = storeConfigs[store];
            let success = false;
            try {
                const url = config.searchUrl(query);
                const data = await runScraper(url, store, config);
                if (!Array.isArray(data)) continue;
                for (const item of data) {
                    if (item && item.title !== "N/A" && item.title) {
                        const numericPrice = parsePrice(item.price);
                        const numericOrigPrice = parsePrice(item.originalPrice);
                        const numericRating = parseRating(item.rating);
                        const imageUrl = webUrl(item.image, url);
                        const discountPct = calculateDiscount(numericPrice, numericOrigPrice);

                        const productUrl = webUrl(item.url, url);
                        if (numericPrice > 0 && productUrl) {
                            await Product.findOneAndUpdate(
                                { url: productUrl, searchId },
                                {
                                    searchId,
                                    title: item.title,
                                    price: numericPrice,
                                    originalPrice: numericOrigPrice > numericPrice ? numericOrigPrice : null,
                                    discount: discountPct,
                                    rating: numericRating,
                                    image: imageUrl,
                                    store: config.name || store,
                                    url: productUrl,
                                    lastScraped: new Date()
                                },
                                { upsert: true }
                            );

                            console.log(`✅ [${store}] Saved: ${item.title} - ₹${numericPrice}`);
                        }
                    }
                }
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
