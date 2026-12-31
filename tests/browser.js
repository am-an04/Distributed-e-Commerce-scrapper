const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
const run = require('../apps/worker-node/engine/scraper');
const { amazon } = require('../apps/worker-node/scrapers/siteConfigs');

test('Chromium parses a local product card, JSON-LD and failed responses', async t => {
    const server = http.createServer((req, res) => {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        if (req.url === '/slow') {
            res.write('<div class="s-result-item" data-component-type="s-search-result"><h2><a href="/watch">Watch</a></h2><span class="a-price-whole">3200</span></div><script src="/delayed.js"></script>');
            return res.end();
        }
        if (req.url === '/delayed.js') {
            const timer = setTimeout(() => res.end(''), 10000);
            res.once('close', () => clearTimeout(timer));
            return;
        }
        if (req.url === '/card') return res.end(`<div class="s-result-item" data-component-type="s-search-result">
            <img class="s-image" src="data:image/gif;base64,AAAA" data-src="/photo.jpg" srcset="/small.jpg 160w, /large.jpg 480w">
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
    assert.equal(new URL(card.image).pathname, '/photo.jpg');
    assert.equal(new URL(card.imageAlternates[0]).pathname, '/large.jpg');
    assert.equal((await scrape('/json'))[0].price, '800');
    assert.equal(await scrape('/failed'), null);
    const started = Date.now();
    assert.equal((await scrape('/slow'))[0].price, '3200');
    assert.ok(Date.now() - started < 9000, 'should not wait for a slow script after products appear');
});
