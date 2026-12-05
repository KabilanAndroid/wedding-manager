const { pool } = require('../../db');

const modelNameValidation = (name)=>{
    return typeof name === 'string' && name.trim().length > 0;
}
const modelAddCategories = async({name, description, status, image})=>{
 
    const [rows ] = await pool.query("SELECT name FROM categories WHERE name = ?", [name.trim()])
    if(rows.length > 0){
        throw new Error('Category already exists');
    }
    const [result] = await pool.query("INSERT INTO categories (name,description,image_url,status) VALUES (?,?,?,?)",[
     name.trim(), description ?? null, image ?? null, status ?? 'active']
    );
    return result.insertId;
}

// One page of categories + the total count (for "is there more?")
const modelGetCategories = async ({ limit = 5, offset = 0 } = {}) => {
    const [rows] = await pool.query(
        "SELECT id, name, description, image_url AS image, status FROM categories WHERE status = 'active' ORDER BY id LIMIT ? OFFSET ?",
        [limit, offset]
    );
    const [[{ total }]] = await pool.query(
        "SELECT COUNT(*) AS total FROM categories WHERE status = 'active'"
    );
    return { rows, total };
}

// Returns false when no category has this id
const modelUpdateCategory = async (id, { name, description, status, image }) => {
    // another category (not this one) already using the name?
    const [rows] = await pool.query(
        "SELECT id FROM categories WHERE name = ? AND id <> ?",
        [name.trim(), id]
    );
    if (rows.length > 0) {
        throw new Error('Category already exists');
    }
    const [result] = await pool.query(
        "UPDATE categories SET name = ?, description = ?, image_url = ?, status = ? WHERE id = ?",
        [name.trim(), description ?? null, image || null, status ?? 'active', id]
    );
    return result.affectedRows > 0;
}

// Returns false when no category has this id
const modelDeleteCategory = async (id) => {
    const [result] = await pool.query("DELETE FROM categories WHERE id = ?", [id]);
    return result.affectedRows > 0;
}


// Saved image URL of one category; undefined when the id does not exist
const modelGetCategoryImage = async (id) => {
    const [rows] = await pool.query("SELECT image_url FROM categories WHERE id = ?", [id]);
    return rows[0] ? rows[0].image_url : undefined;
}

module.exports = { modelNameValidation, modelAddCategories, modelGetCategories, modelUpdateCategory, modelDeleteCategory, modelGetCategoryImage };


