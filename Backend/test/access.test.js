const { test, before, after } = require('node:test')
const assert = require('node:assert/strict')
const { start, stop, request, newId, cookieFor, sentMail, mailServer } = require('./helpers')
const userModel = require('../models/UserModel')
const roleModel = require('../models/RoleModel')

before(start)
after(stop)

const adminCookie = cookieFor(newId(), 'ADMIN')
const residentId = newId()
const residentCookie = cookieFor(residentId, 'USER')

const register = (email, extra) => request('POST', '/user/register', {
    body: { name: 'Test', email, phone: '9876543210', block: 'A', flat: '1', password: 'old-password', ...extra }
})

const login = async (email) => {
    const password = await request('POST', '/user/login', { body: { email, password: 'old-password' } })
    assert.equal(password.status, 201)
    const mail = sentMail.findLast((message) => message.to === email)
    const otp = mail.subject.match(/\d{6}/)[0]
    return request('POST', '/user/verify-otp', { body: { email, otp } })
}

const adminRoutes = [
    ['POST', '/amenity/amenities'],
    ['PUT', `/amenity/amenities/${newId()}`],
    ['DELETE', `/amenity/amenities/${newId()}`],
    ['GET', '/amenity/getamenitycount'],
    ['GET', '/amenity/amenitysummary'],
    ['GET', '/amenity/trends'],
    ['GET', '/booking/bookings'],
    ['GET', '/booking/getbookingscount'],
    ['GET', '/booking/getrevenue'],
    ['GET', '/booking/approvedcount'],
    ['GET', '/booking/rejectedcount'],
    ['GET', '/booking/pendingcount'],
    ['GET', '/booking/revenuebyamenity'],
    ['PUT', `/booking/status/${newId()}`],
    ['GET', '/file/files'],
    ['GET', '/role/roles'],
    ['POST', '/role/create-role'],
    ['GET', '/transaction/transactions'],
    ['POST', '/transaction/transactions'],
    ['GET', '/user/users']
]

for (const [method, path] of adminRoutes) {
    test(`${method} ${path.replace(/[0-9a-f]{24}/, ':id')} is for admins only`, async () => {
        const body = method === 'GET' ? undefined : {}
        assert.equal((await request(method, path, { body })).status, 401)
        assert.equal((await request(method, path, { body, cookie: residentCookie })).status, 403)
        const asAdmin = await request(method, path, { body, cookie: adminCookie })
        assert.ok(![401, 403].includes(asAdmin.status), `admin got ${asAdmin.status}`)
    })
}

const personalRoutes = [
    ['GET', '/booking/bookings/'],
    ['POST', '/booking/bookings/'],
    ['GET', '/booking/pastbookings/'],
    ['GET', '/user/users/'],
    ['PUT', '/user/changepassword/']
]

for (const [method, path] of personalRoutes) {
    test(`${method} ${path}:id refuses another resident`, async () => {
        const body = method === 'GET' ? undefined : {}
        assert.equal((await request(method, path + residentId, { body })).status, 401)
        const other = await request(method, path + newId(), { body, cookie: residentCookie })
        assert.equal(other.status, 403)
        const own = await request(method, path + residentId, { body, cookie: residentCookie })
        assert.ok(![401, 403].includes(own.status), `owner got ${own.status}`)
    })
}

test('residents can list amenities', async () => {
    assert.equal((await request('GET', '/amenity/amenities', { cookie: residentCookie })).status, 200)
})

test('signing up as ADMIN still creates a normal user', async () => {
    await register('sneaky@example.com', { role: 'ADMIN' })
    const session = await login('sneaky@example.com')
    assert.equal(session.body.user.role, 'USER')
    assert.equal((await request('GET', '/user/users', { cookie: session.cookie })).status, 403)
})

test('a real admin login can use admin routes, and passwords are not returned', async () => {
    await register('admin@example.com')
    const role = await roleModel.findOneAndUpdate({ role: 'ADMIN' }, {}, { upsert: true, returnDocument: 'after' })
    await userModel.updateOne({ email: 'admin@example.com' }, { roleId: role._id })

    const session = await login('admin@example.com')
    const users = await request('GET', '/user/users', { cookie: session.cookie })
    assert.equal(users.status, 201)
    assert.ok(users.body.data.length > 0)
    assert.ok(users.body.data.every((user) => !('password' in user)))
})

test('changing the password of a deleted account replies once', async (t) => {
    const errors = t.mock.method(console, 'error', () => {})
    const response = await request('PUT', `/user/changepassword/${residentId}`, {
        cookie: residentCookie,
        body: { oldPass: 'old-password', newPass: 'new-password', confirmNewPass: 'new-password' }
    })
    assert.equal(response.status, 400)
    assert.equal(response.body.message, 'No User Found')
    // A second reply would fail and be logged here
    assert.equal(errors.mock.callCount(), 0)
})

test('a resident can change their own password', async () => {
    await register('change@example.com')
    const session = await login('change@example.com')
    const change = (oldPass) => request('PUT', `/user/changepassword/${session.body.user.id}`, {
        cookie: session.cookie,
        body: { oldPass, newPass: 'new-password', confirmNewPass: 'new-password' }
    })
    assert.equal((await change('wrong-password')).status, 400)
    assert.equal((await change('old-password')).status, 200)

    const signIn = (password) => request('POST', '/user/login', { body: { email: 'change@example.com', password } })
    assert.equal((await signIn('old-password')).status, 401)
    assert.equal((await signIn('new-password')).status, 201)
})

test('signing up and changing a password never return the hash', async () => {
    const signUp = await register('hash@example.com')
    assert.equal(signUp.status, 201)
    assert.equal(signUp.body.data.email, 'hash@example.com')
    assert.ok(!('password' in signUp.body.data))

    const session = await login('hash@example.com')
    const change = await request('PUT', `/user/changepassword/${session.body.user.id}`, {
        cookie: session.cookie,
        body: { oldPass: 'old-password', newPass: 'new-password', confirmNewPass: 'new-password' }
    })
    assert.equal(change.status, 200)
    assert.equal(change.body.data.email, 'hash@example.com')
    assert.ok(!('password' in change.body.data))
})

test('login codes are emailed but not logged', async (t) => {
    const logs = t.mock.method(console, 'log', () => {})
    await register('quiet@example.com')
    assert.equal((await login('quiet@example.com')).status, 200)

    const code = sentMail.findLast((message) => message.to === 'quiet@example.com').subject.match(/\d{6}/)[0]
    const logged = logs.mock.calls.flatMap((call) => call.arguments).join(' ')
    assert.ok(!logged.includes(code))
})

test('login reports a failed email and the server keeps running', async (t) => {
    t.mock.method(console, 'error', () => {})
    t.after(() => { mailServer.down = false })
    const email = 'nomail@example.com'
    const signIn = () => request('POST', '/user/login', { body: { email, password: 'old-password' } })
    await register(email)
    await signIn()
    const code = sentMail.findLast((message) => message.to === email).subject.match(/\d{6}/)[0]

    mailServer.down = true
    const failed = await signIn()
    assert.equal(failed.status, 503)
    assert.match(failed.body.message, /Couldn't send your code/)

    // The code from the email that did arrive still works
    assert.equal((await request('POST', '/user/verify-otp', { body: { email, otp: code } })).status, 200)

    mailServer.down = false
    assert.equal((await signIn()).status, 201)
})
