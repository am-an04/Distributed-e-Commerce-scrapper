const router = require('express').Router();
const { initiateSearch, getLatestResults } = require('../services/searchService');
const { getRedisClient } = require('../../../libs/redis/client');
const { progress } = require('../../../libs/redis/searchQueue');

router.post('/search', async (req, res) => {
    const term = req.body?.productName;
    if (typeof term !== 'string' || !term.trim() || term.trim().length > 150) {
        return res.status(400).json({ error: 'Enter a product name between 1 and 150 characters.' });
    }
    try {
        const info = await initiateSearch(term.trim());
        res.status(202).json({
            message: `Search initiated for ${term.trim()}`,
            searchId: info.searchId,
            active_tasks: info.count,
            dispatched_stores: info.stores
        });
    } catch (error) {
        console.error('Dispatch failed:', error.message);
        res.status(503).json({ error: 'Search queue unavailable. Please retry.' });
    }
});

router.get('/results', async (req, res) => {
    const { searchId } = req.query;
    if (typeof searchId !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(searchId)) {
        return res.status(400).json({ error: 'A valid searchId is required.' });
    }
    try {
        res.set('Cache-Control', 'no-store');
        if (req.query.progress !== '1') return res.json(await getLatestResults(searchId));
        // Read progress first so a final response includes all committed products.
        const status = await progress(getRedisClient(), searchId);
        if (!status) return res.status(410).json({ error: 'Search expired. Please search again.' });
        // The worker commits a batch before marking its store complete.
        if (status.completed < status.total && req.query.since === String(status.completed)) {
            return res.json({ progress: status });
        }
        res.json({ progress: status, products: await getLatestResults(searchId) });
    } catch (error) {
        console.error('Results unavailable:', error.message);
        res.status(503).json({ error: 'Could not retrieve results.' });
    }
});

module.exports = router;
