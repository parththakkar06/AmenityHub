const mongoose = require('mongoose')

// One document per amenity while its bookings are being changed.
// _id is always unique, so only one request can create it.
const bookingLockModel = new mongoose.Schema({
    _id: mongoose.Schema.Types.ObjectId,
    token: { type: String, required: true },
    expiresAt: { type: Date, required: true }
})

module.exports = mongoose.model('bookinglocks', bookingLockModel)
