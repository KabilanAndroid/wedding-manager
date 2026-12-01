const multer = require('multer');

const upload = multer({
  storage: multer.memoryStorage(),          // keep the file in memory as req.file.buffer
  limits: { fileSize: 10 * 1024 * 1024 },   // 10 MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);                       // accept
    } else {
      const error = new Error('Only image files are allowed.');
      error.code = 'NOT_AN_IMAGE';
      cb(error);                            // refuse
    }
  },
});

// Reads the form field named "image" into req.file.
// If something is wrong with the file, reply 400 with JSON instead of an HTML error page.
const uploadImage = (req, res, next) => {
  upload.single('image')(req, res, (error) => {
    if (!error) return next(); // file is fine (or there was no file), carry on to the controller

    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ message: 'Image must be 10 MB or smaller.' });
    }
    if (error.code === 'NOT_AN_IMAGE') {
      return res.status(400).json({ message: error.message });
    }
    console.error('uploadImage error:', error);
    return res.status(400).json({ message: 'Could not read the uploaded file.' });
  });
};

module.exports = { uploadImage };