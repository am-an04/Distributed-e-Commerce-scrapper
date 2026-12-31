const { test } = require('node:test');
const assert = require('node:assert/strict');
const { stayNights, positiveCount, reserve } = require('../apps/master-api/services/bookingUtils');
const { webUrl, parsePrice, parseRating, calculateDiscount } = require('../libs/utils/parser');
const literalSearch = require('../libs/utils/literalSearch');

test('prices, ratings and discounts', () => {
    assert.equal(parsePrice('₹1,29,999'), 129999);
    assert.equal(parsePrice(Infinity), 0);
    assert.equal(parseRating('4.5 out of 5'), 4.5);
    assert.equal(parseRating(7), null);
    assert.equal(calculateDiscount(750, 1000), 25);
});
test('product links must resolve to web URLs', () => {
    assert.equal(webUrl('/item', 'https://shop.test/search'), 'https://shop.test/item');
    assert.equal(webUrl('javascript:void(0)'), '');
    assert.equal(webUrl(null), '');
});
test('search treats punctuation literally', () => {
    assert.ok(literalSearch('[A.*').test('[a.*'));
    assert.ok(!literalSearch('A.*').test('abc'));
});
test('stay spans month boundaries and invalid dates fail', () => {
    assert.equal(stayNights('2028-02-28', '2028-03-01'), 2);
    assert.throws(() => stayNights('2027-02-29', '2027-03-02'));
    assert.throws(() => stayNights('2027-03-02', '2027-03-02'));
});
test('inventory quantities must be positive integers', () => {
    for (const n of [0, -1, 1.3, '2', NaN]) assert.throws(() => positiveCount(n, 'rooms'));
});
test('inventory restored when booking insert fails', async () => {
    let restored;
    const model = {
        findOneAndUpdate: async () => ({}),
        updateOne: async (_, update) => { restored = update.$inc.rooms; }
    };
    await assert.rejects(reserve(model, 'id', 'rooms', 2, async () => { throw Error('write'); }), /write/);
    assert.equal(restored, 2);
});
