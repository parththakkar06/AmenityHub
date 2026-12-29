const express = require('express')
const routes = express.Router()
const amenityController = require('../controllers/AmenityController')
const authMiddleware = require('../middlewares/authMiddleware')
const isAdmin = require('../middlewares/isAdmin')

routes.get("/amenities",authMiddleware,amenityController.getAllAmenities)
routes.post("/amenities",authMiddleware,isAdmin,amenityController.addAmenity)
routes.delete("/amenities/:id",authMiddleware,isAdmin,amenityController.deleteAmenityById)
routes.put("/amenities/:id",authMiddleware,isAdmin,amenityController.updateAmenityById)
routes.get("/getamenitycount",authMiddleware,isAdmin,amenityController.getAmenityCount)
routes.get("/amenitysummary",authMiddleware,isAdmin,amenityController.amenityUtilized)
routes.get("/trends",authMiddleware,isAdmin,amenityController.trend)

module.exports = routes