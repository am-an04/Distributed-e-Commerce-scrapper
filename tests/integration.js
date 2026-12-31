const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { fork } = require('node:child_process');
const { once } = require('node:events');
const { randomUUID } = require('node:crypto');
const mongoose = require('mongoose');
const app = require('../apps/master-api');
const { connectRedis } = require('../libs/redis/client');
const { finishStore, progress } = require('../libs/redis/searchQueue');
const Hotel = require('../libs/database/Hotel');
const Restaurant = require('../libs/database/Restaurant');

const searchKeys = [];
const dbName = 'test_' + randomUUID();
process.env.MONGO_URI = 'mongodb://127.0.0.1:27081/' + dbName;
process.env.REDIS_URL = 'redis://127.0.0.1:16879/15';
process.env.JWT_SECRET = randomUUID();
let redis, worker, server, base, token;

function post(path, body) {
    return fetch(base + path, {
        method: 'POST', headers: {
            'Content-Type': 'application/json', Authorization: 'Bearer ' + token
        }, body: JSON.stringify(body)
    });
}

before(async () => {
    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 4000 });
    redis = await connectRedis();
    assert.equal(await redis.dbSize(), 0, 'Use a fresh disposable Redis instance');
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    base = 'http://127.0.0.1:' + server.address().port + '/api';
});

after(async () => {
    if (worker && worker.exitCode === null) {
        worker.kill();
        await once(worker, 'exit');
    }
    server?.close();
    if (redis?.isOpen) {
        if (searchKeys.length) await redis.del(searchKeys);
        await redis.quit();
    }
    if (mongoose.connection.name === dbName && mongoose.connection.readyState === 1) {
        await mongoose.connection.dropDatabase();
    }
    await mongoose.disconnect();
});

test('reject malformed searches and missing IDs', async () => {
    for (const productName of [42, ' ', 'a'.repeat(151)]) {
        assert.equal((await post('/search', { productName })).status, 400);
    }
    assert.equal((await fetch(base + '/results')).status, 400);
    assert.equal((await fetch(base + '/results?searchId=missing&progress=1')).status, 410);
});

test('overlapping searches finish independently and count a failed store once', async () => {
    const terms = ['laptop', 'shoes', 'phone', 'phone case'];
    const jobs = await Promise.all(terms.map(async productName => {
        const res = await post('/search', { productName, searchId: 'shared' });
        assert.equal(res.status, 202);
        return res.json();
    }));
    searchKeys.push(...jobs.map(job => 'search:' + job.searchId));
    assert.notEqual(jobs[0].searchId, jobs[1].searchId);
    assert.ok(!jobs[0].dispatched_stores.includes('Myntra'));
    const pending = await (await fetch(base + '/results?searchId=' + jobs[0].searchId + '&progress=1&since=0')).json();
    assert.equal(pending.progress.completed, 0);
    assert.equal(pending.products, undefined);
    assert.equal(jobs[0].dispatched_stores[0], 'Flipkart');
    worker = fork(require.resolve('./fixture-worker'), [], {
        env: { ...process.env, LOCAL_WORKER: '1' }, stdio: 'ignore'
    });
    for (const [i, job] of jobs.entries()) {
        const url = base + '/results?searchId=' + job.searchId;
        let data;
        for (let attempt = 0; attempt < 100; attempt++) {
            data = await (await fetch(url + '&progress=1')).json();
            if (terms[i] === 'phone') {
                assert.ok(data.products.every(item => item.title === 'Samsung Galaxy S24 5G'));
            }
            if (data.progress.completed === job.active_tasks) break;
            await new Promise(resolve => setTimeout(resolve, 100));
        }
        assert.deepEqual(data.progress, { total: job.active_tasks, completed: job.active_tasks, failed: 1 });
        assert.ok(data.products.length > 0);
        assert.ok(data.products.every(item => item.searchId === job.searchId));
        if (terms[i] === 'phone') {
            assert.equal(data.products[0].price, 45000);
        } else if (terms[i] === 'phone case') {
            assert.ok(data.products.every(item => item.title === 'iPhone 15 case'));
        } else {
            assert.ok(data.products.every(item => item.title.includes(terms[i])));
            assert.equal(data.products[0].price, 500);
        }
        assert.ok(Array.isArray(await (await fetch(url)).json()));
        await finishStore(redis, job.searchId, 'amazon', true);
        assert.deepEqual(await progress(redis, job.searchId), data.progress);
    }
});

test('register and authenticate a user', async () => {
    const account = { email: 'test@example.org', name: 'Example', password: randomUUID() };
    assert.equal((await post('/auth/register', account)).status, 201);
    token = (await (await post('/auth/login', account)).json()).token;
    assert.ok(token);
});

test('only one request can claim the last two rooms, with three nights billed', async () => {
    const hotel = await Hotel.create({ name: 'Test', area: 'West', city: 'Goa', pricePerNight: 800, availableRooms: 2 });
    const body = { hotelId: hotel.id, rooms: 2, checkIn: '2030-04-01', checkOut: '2030-04-04' };
    const responses = await Promise.all([post('/hotels/book', body), post('/hotels/book', body)]);
    assert.deepEqual(responses.map(r => r.status).sort(), [201, 400]);
    assert.equal((await responses.find(r => r.ok).json()).booking.totalPrice, 4800);
    assert.equal((await Hotel.findById(hotel.id)).availableRooms, 0);
});

test('only one reservation gets the last table', async () => {
    const place = await Restaurant.create({ name: 'Test', area: 'Central', city: 'Delhi', priceForTwo: 500, availableTables: 1 });
    const request = () => post('/restaurants/reserve', { restaurantId: place.id });
    const responses = await Promise.all([request(), request()]);
    assert.deepEqual(responses.map(r => r.status).sort(), [201, 400]);
});
