
const parsePrice = (priceString) => {
    if (typeof priceString === 'number') return Number.isFinite(priceString) && priceString > 0 ? Math.round(priceString) : 0;
    if (!priceString) return 0;

    // Extract numbers like 499, 1,299 etc.
    const cleanStr = String(priceString).replace(/,/g, '');
    const match = cleanStr.match(/\d+(\.\d+)?/);

    if (!match) return 0;

    return Math.round(parseFloat(match[0]));
};

const parseRating = (ratingVal) => {
    if (!ratingVal) return null;
    if (typeof ratingVal === 'number') return ratingVal >= 0 && ratingVal <= 5 ? ratingVal : null;
    const match = String(ratingVal).match(/\d+(\.\d+)?/);
    if (!match) return null;
    const val = parseFloat(match[0]);
    return val <= 5 ? val : null;
};

function webUrl(value, baseUrl) {
    if (typeof value !== 'string' || !value.trim()) return '';
    try {
        const url = new URL(value.trim(), baseUrl);
        return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
    } catch {
        return '';
    }
}

const calculateDiscount = (price, originalPrice) => {
    if (!price || !originalPrice || originalPrice <= price) return 0;
    return Math.round(((originalPrice - price) / originalPrice) * 100);
};

module.exports = { parsePrice, parseRating, webUrl, calculateDiscount };
