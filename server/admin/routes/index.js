// server/admin/routes/index.js
// Everything under /api/admin
const express = require('express');
const { protectAdmin } = require('../middleware/protectAdmin');
const { uploadImage } = require('../middleware/uploadImage');
const { login } = require('../controllers/authController');
const { getUsers } = require('../controllers/usersController');
const { addCategories, getCategories, updateCategory, deleteCategory } = require('../controllers/categoriesController');
const { addFood, getFoods } = require('../controllers/foodController');
const {
  addSubcategory,
  getSubcategories,
  updateSubcategory,
  deleteSubcategory,
} = require('../controllers/subCategoriesController');
const router = express.Router();


//======================== MANI =========================//

//=======================POST==================================
// Public: admin login
router.post('/auth/login', login); // POST /api/admin/auth/login
router.post('/addcategories',addCategories);

// Categories (admin only)
router.post('/updatecategories/:id', updateCategory); // POST /api/admin/updatecategories/:id
router.post('/deletecategories/:id', deleteCategory); // POST /api/admin/deletecategories/:id



//=======================GET=====================================
router.get('/getcategories',getCategories);
router.get('/users', getUsers); // GET /api/admin/users



//============================MIDDLEWARE========================
// Every route below this line needs an admin token
router.use(protectAdmin);

// Sub-categories (admin only — the client sends the admin token)
router.post('/addsubcategory', addSubcategory);            // POST /api/admin/addsubcategory
router.get('/getsubcategories', getSubcategories);         // GET  /api/admin/getsubcategories?page=1&limit=5
router.post('/updatesubcategory/:id', updateSubcategory);  // POST /api/admin/updatesubcategory/:id
router.post('/deletesubcategory/:id', deleteSubcategory);  // POST /api/admin/deletesubcategory/:id




//========================= KABILAN ==========================//

//=======================POST==================================//

router.post('/foods', uploadImage, addFood); // POST /api/admin/foods (form + image file)


//=========================GET==============================//

router.get('/foods', getFoods); // GET  /api/admin/foods

module.exports = router;
