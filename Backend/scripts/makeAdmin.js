// Gives a registered user the ADMIN role: npm run make-admin -- user@example.com
require('dotenv').config()
const mongoose = require('mongoose')
const userModel = require('../models/UserModel')
const roleModel = require('../models/RoleModel')

const makeAdmin = async (email) => {
    if (!email) {
        throw new Error('Usage: npm run make-admin -- user@example.com')
    }
    await mongoose.connect(process.env.MONGODB_URI)
    const role = await roleModel.findOneAndUpdate({ role: 'ADMIN' }, {}, { upsert: true, returnDocument: 'after' })
    const user = await userModel.findOneAndUpdate({ email }, { roleId: role._id })
    if (!user) {
        throw new Error(`No user found with email ${email}`)
    }
    console.log(`${email} is now an admin. They need to log in again.`)
}

makeAdmin(process.argv[2])
    .catch((error) => {
        console.error(error.message)
        process.exitCode = 1
    })
    .finally(() => mongoose.disconnect())
