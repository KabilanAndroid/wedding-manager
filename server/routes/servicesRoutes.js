// server/routes/servicesRoutes.js
// Everything under /api/services — public, no login needed
const express = require('express');
const { getPublicFoods, getPublicCategories, getPublicSubCategories } = require('../controllers/servicesController');

const router = express.Router();

router.get('/food', getPublicFoods); // GET /api/services/food
router.get('/categories', getPublicCategories); // GET /api/services/categories
router.get('/categories/:slug/subcategories', getPublicSubCategories); // GET /api/services/categories/snacks/subcategories

module.exports = router;
