const cloudinary = require('cloudinary')

const uploadToCloud = async(path) => {
    cloudinary.config({
        api_key : process.env.CLOUDINARY_API_KEY,
        cloud_name : process.env.CLOUDINARY_CLOUD_NAME,
        api_secret : process.env.CLOUDINARY_API_SECRET
    })

    const cloudinaryResponse = await cloudinary.uploader.upload(path)
    return cloudinaryResponse
}

module.exports = uploadToCloud