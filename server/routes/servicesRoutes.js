// server/routes/servicesRoutes.js
// Everything under /api/services — public, no login needed
const express = require('express');
const { getPublicFoods } = require('../controllers/servicesController');

const router = express.Router();

router.get('/food', getPublicFoods); // GET /api/services/food

module.exports = router;
