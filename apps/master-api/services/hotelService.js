const { reserve, positiveCount, stayNights } = require('./bookingUtils');
const literalSearch = require('../../../libs/utils/literalSearch');
const Hotel = require('../../../libs/database/Hotel');
const HotelBooking = require('../../../libs/database/HotelBooking');

const searchHotels = async ({ query, location, amenity, availableOnly, maxPrice }) => {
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
                { $or: [{ name: qRegex }, { amenities: qRegex }] }
            ];
            delete filter.$or;
        } else {
            filter.$or = [
                { name: qRegex },
                { amenities: qRegex },
                { city: qRegex }
            ];
        }
    }

    if (amenity && amenity !== 'ALL') {
        filter.amenities = literalSearch(amenity);
    }

    if (availableOnly) {
        filter.availableRooms = { $gt: 0 };
    }

    if (maxPrice) {
        filter.pricePerNight = { $lte: Number(maxPrice) };
    }

    return await Hotel.find(filter).sort({ rating: -1, availableRooms: -1 });
};

const bookHotelRoom = async ({ userId, hotelId, checkIn, checkOut, guests, rooms }) => {
    const count = positiveCount(rooms ?? 1, 'rooms');
    const people = positiveCount(guests ?? 2, 'guests');
    const start = checkIn ?? new Date().toISOString().slice(0, 10);
    const end = checkOut ?? new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const nights = stayNights(start, end);
    return reserve(Hotel, hotelId, 'availableRooms', count, async hotel => {
        const booking = await HotelBooking.create({
            userId, hotelId, hotelName: hotel.name, checkIn: start, checkOut: end,
            guests: people, rooms: count, totalPrice: hotel.pricePerNight * count * nights
        });
        return { booking, remainingRooms: hotel.availableRooms };
    });
};

const getUserHotelBookings = async (userId) => {
    return await HotelBooking.find({ userId }).sort({ createdAt: -1 });
};

module.exports = {
    searchHotels,
    bookHotelRoom,
    getUserHotelBookings
};
