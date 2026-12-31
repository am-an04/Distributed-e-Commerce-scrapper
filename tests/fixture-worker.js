// Replace only live site access. Exercise the real Redis loop and MongoDB writes.
const engine = require.resolve('../apps/worker-node/engine/scraper');
require.cache[engine] = {
    loaded: true,
    exports: async (url, name) => name === 'amazon' ? null : [
        { title: url, price: '₹1,200', url: '/item' },
        { title: url, price: '₹500', url: '/cheap' }
    ]
};
require('../apps/worker-node/index');
