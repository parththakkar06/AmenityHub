// Shared setup: starts the real app on a free port with its own temporary database.
process.env.SECRET_KEY = 'test-secret'

const nodemailer = require('nodemailer')
const mongoose = require('mongoose')
const jwt = require('jsonwebtoken')

// Replaced before the app loads, so no test can send a real email
const sentMail = []
const mailServer = { down: false }
nodemailer.createTransport = () => ({
    sendMail: async (message) => {
        if (mailServer.down) throw new Error('Mail server is down')
        sentMail.push(message)
        return { messageId: 'test' }
    }
})

const app = require('../app')

const SERVER = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017'
let server
let baseUrl

const start = async () => {
    // The controllers log a lot; keep the test output readable
    console.log = () => {}
    await mongoose.connect(SERVER, {
        dbName: `amenityhub_test_${process.pid}_${Date.now()}`,
        serverSelectionTimeoutMS: 5000
    })
    await Promise.all(Object.values(mongoose.models).map((model) => model.init()))
    server = app.listen(0)
    await new Promise((resolve) => server.once('listening', resolve))
    baseUrl = `http://127.0.0.1:${server.address().port}`
}

const stop = async () => {
    if (server) {
        server.closeAllConnections()
        await new Promise((resolve) => server.close(resolve))
    }
    if (mongoose.connection.readyState === 1) {
        await mongoose.connection.dropDatabase()
    }
    await mongoose.disconnect()
}

const request = async (method, path, { cookie, body } = {}) => {
    const response = await fetch(baseUrl + path, {
        method,
        headers: { 'content-type': 'application/json', ...(cookie && { cookie }) },
        body: body && JSON.stringify(body)
    })
    return {
        status: response.status,
        body: await response.json(),
        cookie: response.headers.get('set-cookie')?.split(';')[0]
    }
}

const newId = () => new mongoose.Types.ObjectId().toString()

// A signed-in cookie without going through login
const cookieFor = (id, role) => `token=${jwt.sign({ id, role }, process.env.SECRET_KEY)}`

module.exports = { start, stop, request, newId, cookieFor, sentMail, mailServer }
