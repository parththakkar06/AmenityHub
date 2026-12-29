const express = require('express')
const routes = express.Router()
const userController = require('../controllers/UserController')
const authMiddleware = require("../middlewares/authMiddleware")
const isAdmin = require('../middlewares/isAdmin')
const isSelfOrAdmin = require('../middlewares/isSelfOrAdmin')

routes.post("/register",userController.register)
routes.get("/users",authMiddleware,isAdmin,userController.getAllUsers)
routes.post("/login",userController.login)
routes.get("/users/:id",authMiddleware,isSelfOrAdmin,userController.getUserById)
routes.post("/verify-otp",userController.verify)
routes.post("/logout",userController.logout)
routes.put("/changepassword/:id",authMiddleware,isSelfOrAdmin,userController.changepassword)

module.exports = routes