function positiveCount(value, field) {
    if (!Number.isSafeInteger(value) || value < 1) throw new Error(`Invalid ${field}`);
    return value;
}

function stayNights(start, end) {
    for (const date of [start, end]) {
        if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
            !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) {
            throw new Error('Invalid booking date');
        }
    }
    const nights = (Date.parse(end) - Date.parse(start)) / 86400000;
    if (nights < 1) throw new Error('Check-out must be after check-in');
    return nights;
}

// A conditional decrement prevents two requests claiming the same last unit.
// Standalone MongoDB has no multi-document transactions. Restore on insert failure.
async function reserve(Model, id, field, count, save) {
    const place = await Model.findOneAndUpdate(
        { _id: id, [field]: { $gte: count } },
        { $inc: { [field]: -count } },
        { new: true }
    );
    if (!place) throw new Error('Insufficient availability. Please refresh and try again.');
    try {
        return await save(place);
    } catch (error) {
        await Model.updateOne({ _id: id }, { $inc: { [field]: count } });
        throw error;
    }
}

module.exports = { positiveCount, stayNights, reserve };
