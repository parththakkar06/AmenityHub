const crypto = require('crypto')
const bookingLockModel = require('../models/BookingLockModel')

const LOCK_MS = 30 * 1000 // a crashed server's lock is freed after this
const WAIT_MS = 5 * 1000
const DUPLICATE_KEY = 11000

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const tryLock = async (amenityId, token) => {
    const now = Date.now()
    try {
        // Takes over an expired lock or creates a new one. If another request
        // holds it, the upsert hits the existing _id and fails.
        await bookingLockModel.findOneAndUpdate(
            { _id: amenityId, expiresAt: { $lt: new Date(now) } },
            { $set: { token, expiresAt: new Date(now + LOCK_MS) } },
            { upsert: true }
        )
        return true
    } catch (error) {
        if (error.code === DUPLICATE_KEY) return false
        throw error
    }
}

// Runs work() while no other request can change this amenity's bookings, so
// checking for an overlap and saving the booking act as one step.
const withBookingLock = async (amenityId, work) => {
    const token = crypto.randomUUID()
    const deadline = Date.now() + WAIT_MS

    while (!(await tryLock(amenityId, token))) {
        if (Date.now() > deadline) {
            const error = new Error('This amenity is busy right now. Please try again.')
            error.status = 503
            throw error
        }
        await sleep(20 + Math.random() * 40)
    }

    try {
        return await work()
    } finally {
        // If this fails, the lock still expires by itself
        await bookingLockModel.deleteOne({ _id: amenityId, token }).catch((error) => {
            console.error('Could not release booking lock:', error.message)
        })
    }
}

module.exports = withBookingLock
