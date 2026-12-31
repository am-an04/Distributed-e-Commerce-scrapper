const prefix = process.env.LOCAL_QUEUE_PREFIX || '';
const queueName = prefix + 'scrape_queue';
const key = id => `${prefix}search:${id}`;
const lifetime = 3600;

async function enqueue(redis, id, tasks) {
    if (!tasks.length) throw new Error('No stores configured');
    await redis.multi()
        .hSet(key(id), { total: String(tasks.length) })
        .expire(key(id), lifetime)
        .lPush(queueName, tasks.map(task => JSON.stringify(task)))
        .exec();
}

// Each store has a single outcome. A repeated update cannot inflate progress.
async function finishStore(redis, id, store, success) {
    await redis.eval(
        "if redis.call('EXISTS', KEYS[1]) == 1 then return redis.call('HSETNX', KEYS[1], ARGV[1], ARGV[2]) end return 0",
        { keys: [key(id)], arguments: [store, success ? 'ok' : 'failed'] }
    );
}

async function progress(redis, id) {
    const { total, ...stores } = await redis.hGetAll(key(id));
    if (!total) return null;
    const outcomes = Object.values(stores);
    return {
        total: Number(total),
        completed: outcomes.length,
        failed: outcomes.filter(value => value === 'failed').length
    };
}

module.exports = { enqueue, finishStore, progress, key, queueName };
