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

// Saved URL → public_id, e.g.
// https://res.cloudinary.com/demo/image/upload/v1733212345/Events/SubCategory/abc123.jpg → "Events/SubCategory/abc123"
// Returns null when it is not a Cloudinary upload URL.
const publicIdFromUrl = (url) => {
    const match = /res\.cloudinary\.com\/[^/]+\/image\/upload\/(?:[^/]*,[^/]*\/)?(?:v\d+\/)?(.+)\.[a-z0-9]+$/i.exec(url || '');
    return match ? match[1] : null;
};

// Delete an image by its saved URL. Never throws: a failed cleanup must not
// break the save / delete that already happened in the database.
const deleteImageByUrl = async (url) => {
    const publicId = publicIdFromUrl(url);
    if (!publicId) return;
    if (!process.env.CLOUDINARY_API_SECRET) {
        console.warn('Cloudinary keys missing in server/.env — image not deleted:', publicId);
        return;
    }
    try {
        const result = await cloudinary.uploader.destroy(publicId);
        if (result.result !== 'ok' && result.result !== 'not found') {
            console.warn('Cloudinary delete:', publicId, result.result);
        }
    } catch (err) {
        console.error('Cloudinary delete failed:', publicId, err.message);
    }
};

module.exports = { uploadImage, deleteImage, publicIdFromUrl, deleteImageByUrl };