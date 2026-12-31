const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
const run = require('../apps/worker-node/engine/scraper');
const { amazon } = require('../apps/worker-node/scrapers/siteConfigs');

test('Chromium parses a local product card, JSON-LD and failed responses', async t => {
    const server = http.createServer((req, res) => {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        if (req.url === '/card') return res.end(`<div class="s-result-item" data-component-type="s-search-result">
            <h2><a href="/test"><span>Example laptop</span></a></h2>
            <span class="a-price-whole">12,999</span></div>`);
        if (req.url === '/json') return res.end(`<script type="application/ld+json">
            {"@type":"Product","name":"Test","offers":{"price":800,"url":"/test"}}
            </script>`);
        res.writeHead(503).end();
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(async () => { server.close(); await run.closeBrowser(); });
    const scrape = path => run('http://127.0.0.1:' + server.address().port + path, 'fixture', amazon);
    const [card] = await scrape('/card');
    assert.equal(card.title, 'Example laptop');
    assert.equal(card.price, '12,999');
    assert.equal((await scrape('/json'))[0].price, '800');
    assert.equal(await scrape('/failed'), null);
});
