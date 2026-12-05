// server/models/Services.js
// Public (customer website) reads of categories and sub-categories — active rows only.
const { pool } = require('../db');

// "DJ And Events" → "dj-and-events" (used in the URL /services/<slug>)
const slugify = (name) =>
    String(name)
        .toLowerCase()
        .replace(/&/g, ' and ')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');

// Every active category + how many active sub-categories it has
const modelGetPublicCategories = async () => {
    const [rows] = await pool.query(
        `SELECT c.id, c.name, c.description, c.image_url AS image,
                (SELECT COUNT(*) FROM sub_categories s
                  WHERE s.category_id = c.id AND s.status = 'active') AS count
           FROM categories c
          WHERE c.status = 'active'
          ORDER BY c.id`
    );
    return rows.map((c) => ({ ...c, slug: slugify(c.name), count: Number(c.count) }));
};

// The active category whose slug matches, or null
const modelFindCategoryBySlug = async (slug) => {
    const categories = await modelGetPublicCategories();
    return categories.find((c) => c.slug === slug) || null;
};

const SortSql = {
    priceLow: 's.price ASC, s.id ASC',
    priceHigh: 's.price DESC, s.id ASC',
    newest: 's.id DESC',
};

// Active sub-categories of one category (one page) + total count
const modelGetPublicSubCategories = async ({ categoryId, sort = 'priceLow', limit = 50, offset = 0 }) => {
    const orderBy = SortSql[sort] || SortSql.priceLow;
    const [rows] = await pool.query(
        `SELECT s.id, s.name, s.description, s.price, s.image_url AS image
           FROM sub_categories s
          WHERE s.category_id = ? AND s.status = 'active'
          ORDER BY ${orderBy}
          LIMIT ? OFFSET ?`,
        [categoryId, limit, offset]
    );
    const [[{ total }]] = await pool.query(
        "SELECT COUNT(*) AS total FROM sub_categories WHERE category_id = ? AND status = 'active'",
        [categoryId]
    );
    return { rows, total };
};

module.exports = { slugify, modelGetPublicCategories, modelFindCategoryBySlug, modelGetPublicSubCategories };
