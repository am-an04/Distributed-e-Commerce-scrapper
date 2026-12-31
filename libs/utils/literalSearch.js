module.exports = function literalSearch(value) {
    if (typeof value !== 'string' || value.length > 200) throw new Error('Invalid search filter');
    return new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
};
