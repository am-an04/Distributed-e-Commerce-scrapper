const mongoose = require('mongoose');

const ProductSchema = new mongoose.Schema({
    searchId: { type: String, required: true, index: true },
    title: String,
    price: Number,
    originalPrice: Number,
    discount: Number,
    rating: Number,
    image: String,
    imageAlternates: [String],
    store: String,
    url: { type: String },
    description: String,
    lastScraped: { type: Date, default: Date.now, expires: 3600 }
});

// Compound unique index on url and searchId
ProductSchema.index({ url: 1, searchId: 1 }, { unique: true });

module.exports = mongoose.model('Product', ProductSchema);
