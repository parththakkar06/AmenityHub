const { test, before, after, beforeEach } = require('node:test')
const assert = require('node:assert/strict')
const { start, stop, request, newId, cookieFor, mailServer } = require('./helpers')
const amenityModel = require('../models/AmenityModel')
const bookingModel = require('../models/BookingModel')
const bookingLockModel = require('../models/BookingLockModel')
const userModel = require('../models/UserModel')
const transactionModel = require('../models/TransactionsModel')

before(start)
after(stop)

const adminCookie = cookieFor(newId(), 'ADMIN')
let amenityId

beforeEach(async () => {
    // Written directly, so each test has an amenity of its own
    const { insertedId } = await amenityModel.collection.insertOne({
        name: `Pool ${newId()}`,
        availibility: { openingTime: 6 * 60, closingTime: 22 * 60 }
    })
    amenityId = insertedId.toString()
})

const tomorrow = () => {
    const date = new Date()
    date.setDate(date.getDate() + 1)
    const pad = (number) => String(number).padStart(2, '0')
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

// Each booking comes from a different resident
const book = (startTime, endTime) => {
    const userId = newId()
    return request('POST', `/booking/bookings/${userId}`, {
        cookie: cookieFor(userId, 'USER'),
        body: { date: tomorrow(), startTime, endTime, bookingAmount: 100, amenityName: { _id: amenityId } }
    })
}

const setStatus = (id, body) => request('PUT', `/booking/status/${id}`, { cookie: adminCookie, body })
const activeBookings = () => bookingModel.countDocuments({ amenityId, status: { $ne: 'Rejected' } })
const count = (results, status) => results.filter((result) => result.status === status).length

test('an overlapping booking is refused', async () => {
    assert.equal((await book('10:00', '11:00')).status, 201)
    assert.equal((await book('10:30', '11:30')).status, 400)
    assert.equal(await activeBookings(), 1)
})

test('a booking outside opening hours is refused', async () => {
    assert.equal((await book('05:00', '06:30')).status, 400)
    assert.equal(await activeBookings(), 0)
})

test('only one of 30 simultaneous overlapping requests gets the slot', async () => {
    const results = await Promise.all(Array.from({ length: 30 }, (_, i) => (
        i % 2 ? book('10:00', '11:00') : book('10:30', '11:30')
    )))
    assert.equal(count(results, 201), 1)
    assert.equal(count(results, 400), 29)
    assert.equal(await activeBookings(), 1)

    const { _id } = await bookingModel.findOne({ amenityId })
    assert.equal(await transactionModel.countDocuments({ bookingId: _id }), 1)
})

test('different slots requested at the same time are all booked', async () => {
    const results = await Promise.all(['07', '08', '09', '10', '11', '12'].map((hour) => book(`${hour}:00`, `${hour}:50`)))
    assert.equal(count(results, 201), 6)
})

test('a rejected booking frees its slot and cannot be re-accepted once it is taken', async () => {
    const first = (await book('10:00', '11:00')).body.data.booking
    await setStatus(first._id, { status: 'Rejected', cancelReason: 'Maintenance' })
    assert.equal((await book('10:00', '11:00')).status, 201)

    assert.equal((await setStatus(first._id, { status: 'Accepted' })).status, 409)
    assert.equal((await bookingModel.findById(first._id)).status, 'Rejected')
})

test('a rejected booking can be re-accepted while its slot is free', async () => {
    const { _id } = (await book('10:00', '11:00')).body.data.booking
    await setStatus(_id, { status: 'Rejected' })
    assert.equal((await setStatus(_id, { status: 'Accepted' })).status, 200)
})

test('changing the status cannot change the time or price', async () => {
    const booking = (await book('10:00', '11:00')).body.data.booking
    await setStatus(booking._id, { status: 'Accepted', startTime: '2040-01-01', bookingAmount: 0 })
    const saved = await bookingModel.findById(booking._id)
    assert.equal(saved.status, 'Accepted')
    assert.equal(saved.startTime.toISOString(), booking.startTime)
    assert.equal(saved.bookingAmount, 100)
})

test('a lock left by a crashed server is taken over once it expires', async () => {
    await bookingLockModel.create({ _id: amenityId, token: 'crashed', expiresAt: new Date(Date.now() - 1) })
    assert.equal((await book('10:00', '11:00')).status, 201)
    assert.equal(await bookingLockModel.countDocuments({ _id: amenityId }), 0)
})

test('a booking gives up with 503 while another request keeps the lock', async () => {
    await bookingLockModel.create({ _id: amenityId, token: 'busy', expiresAt: new Date(Date.now() + 60000) })
    assert.equal((await book('10:00', '11:00')).status, 503)
    assert.equal(await activeBookings(), 0)
    assert.equal((await bookingLockModel.findById(amenityId)).token, 'busy')
})

test('approving and rejecting still work when email is down', async (t) => {
    const errors = t.mock.method(console, 'error', () => {})
    t.after(() => { mailServer.down = false })
    const booking = (await book('10:00', '11:00')).body.data.booking
    // The email goes to the resident, so this booking needs a real user
    await userModel.collection.insertOne({
        _id: (await bookingModel.findById(booking._id)).userId,
        email: 'resident@example.com'
    })

    mailServer.down = true
    assert.equal((await setStatus(booking._id, { status: 'Accepted' })).status, 200)
    assert.equal((await setStatus(booking._id, { status: 'Rejected' })).status, 200)
    assert.equal((await bookingModel.findById(booking._id)).status, 'Rejected')

    // Both emails are sent after the reply, so wait for them to fail
    const deadline = Date.now() + 2000
    while (errors.mock.callCount() < 2 && Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 10))
    }
    assert.equal(errors.mock.callCount(), 2)
})
