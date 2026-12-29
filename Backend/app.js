require('dotenv').config()
const express = require("express")
const { default: mongoose } = require("mongoose")
const app = express()
const cors = require('cors')
const cookieParser = require('cookie-parser')

const corsOptions = {
    origin: 'http://localhost:4200',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true
}

app.use(cors(corsOptions))
app.use(cookieParser())
app.use(express.json())


const roleRoutes = require('./routes/RoleRoutes')
app.use('/role', roleRoutes)

const userRoutes = require('./routes/UserRoutes')
app.use('/user', userRoutes)

const amenityRoutes = require('./routes/AmenitiesRoutes')
app.use('/amenity', amenityRoutes)

const fileRoutes = require("./routes/FileRoutes")
app.use('/file', fileRoutes)

const transactionRoutes = require('./routes/TransactionsRoutes')
app.use('/transaction', transactionRoutes)

const bookingRoutes = require('./routes/BookingRoutes')
app.use('/booking', bookingRoutes)

const connectDb = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI)
        console.log("Database Connected Successfully")
    } catch (error) {
        console.error("Error ... ", error.message)
    }
}


const PORT = 3000

// Tests load the app without starting the server
if (require.main === module) {
    connectDb()
    app.listen(PORT, () => {
        console.log("Server running on port ....", PORT)
    })
}

module.exports = app
