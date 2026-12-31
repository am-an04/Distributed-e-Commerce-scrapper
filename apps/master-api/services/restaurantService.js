const { reserve, positiveCount } = require('./bookingUtils');
const literalSearch = require('../../../libs/utils/literalSearch');
const Restaurant = require('../../../libs/database/Restaurant');
const Reservation = require('../../../libs/database/Reservation');

const searchRestaurants = async ({ query, location, cuisine, availableOnly, maxPrice }) => {
    let filter = {};

    if (location && location.trim()) {
        const locRegex = literalSearch(location.trim());
        filter.$or = [
            { city: locRegex },
            { area: locRegex },
            { address: locRegex },
            { name: locRegex }
        ];
    }

    if (query && query.trim()) {
        const qRegex = literalSearch(query.trim());
        if (filter.$or) {
            filter.$and = [
                { $or: filter.$or },
                { $or: [{ name: qRegex }, { cuisine: qRegex }, { features: qRegex }] }
            ];
            delete filter.$or;
        } else {
            filter.$or = [
                { name: qRegex },
                { cuisine: qRegex },
                { features: qRegex },
                { city: qRegex }
            ];
        }
    }

    if (cuisine && cuisine !== 'ALL') {
        filter.cuisine = literalSearch(cuisine);
    }

    if (availableOnly) {
        filter.availableTables = { $gt: 0 };
    }

    if (maxPrice) {
        filter.priceForTwo = { $lte: Number(maxPrice) };
    }

    return await Restaurant.find(filter).sort({ rating: -1, availableTables: -1 });
};

const createReservation = async ({ userId, restaurantId, date, time, guests }) => {
    const people = positiveCount(guests ?? 2, 'guests');
    return reserve(Restaurant, restaurantId, 'availableTables', 1, async restaurant => {
        const reservation = await Reservation.create({
            userId, restaurantId, restaurantName: restaurant.name,
            date: date || new Date().toISOString().slice(0, 10),
            time: time || '08:00 PM', guests: people
        });
        return { reservation, remainingTables: restaurant.availableTables };
    });
};

const getUserReservations = async (userId) => {
    return await Reservation.find({ userId }).sort({ createdAt: -1 });
};

module.exports = {
    searchRestaurants,
    createReservation,
    getUserReservations
};
