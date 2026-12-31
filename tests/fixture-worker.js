// Replace only live site access. Exercise the real Redis loop and MongoDB writes.
const engine = require.resolve('../apps/worker-node/engine/scraper');
require.cache[engine] = {
    loaded: true,
    exports: async (url, name, config, limit) => {
        if (name === 'amazon') return null;
        if (url.toLowerCase().includes('phone')) {
            const cases = Array.from({ length: 8 }, (_, i) => ({
                title: 'iPhone 15 case', price: '₹199', url: '/case-' + i
            }));
            return [...cases,
                { title: 'Wireless headphones', price: '₹499', url: '/headphones' },
                { title: 'Samsung Galaxy S24 5G', price: '₹45,000', url: '/s24' }
            ].slice(0, limit);
        }
        return [
            { title: url, price: '₹1,200', url: '/item' },
            { title: url, price: '₹500', url: '/cheap' }
        ];
    }
};
require('../apps/worker-node/index');
