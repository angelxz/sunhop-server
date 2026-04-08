const mongoose = require('mongoose');

const TripSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    destination: { type: String, required: true, immutable: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date },
    notes: { type: String },
    createdAt: { type: Date, default: Date.now, immutable: true },
});

module.exports = mongoose.model('Trip', TripSchema);