const express = require('express')
const routes = express.Router()
const roleController = require('../controllers/RoleController')
const authMiddleware = require('../middlewares/authMiddleware')
const isAdmin = require('../middlewares/isAdmin')

routes.post('/create-role',authMiddleware,isAdmin,roleController.createRole)
routes.get('/roles',authMiddleware,isAdmin,roleController.getAllRoles)


module.exports = routes