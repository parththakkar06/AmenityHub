const express = require('express')
const routes = express.Router()
const fileController = require('../controllers/FileController')
const authMiddleware = require('../middlewares/authMiddleware')
const isAdmin = require('../middlewares/isAdmin')

routes.get("/files",authMiddleware,isAdmin,fileController.getAllFiles)

module.exports = routes