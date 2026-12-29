const express = require('express')
const routes = express.Router()
const transactionController = require("../controllers/TransactionsController")
const authMiddleware = require('../middlewares/authMiddleware')
const isAdmin = require('../middlewares/isAdmin')

routes.get("/transactions",authMiddleware,isAdmin,transactionController.getAllTransactions)
routes.post("/transactions",authMiddleware,isAdmin,transactionController.createTransaction)

module.exports = routes