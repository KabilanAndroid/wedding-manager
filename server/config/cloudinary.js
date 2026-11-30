const cloudinary = require('cloudinary').v2;

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
});

const uploadImage = (buffer, folder) => {
    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            { folder: folder, resource_type: 'image' },
            (error, result) => {
                if (error) {
                    return reject(error);
                } else {
                    resolve(result);
                }
            }
        );
        stream.end(buffer);
    }
    );
}

const deleteImage = (publicId) => {
    return cloudinary.uploader.destroy(publicId);
}

module.exports = { uploadImage, deleteImage };