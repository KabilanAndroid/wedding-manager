const {pool} = require('../db')

const modelCreatePayment = async ({orderId , paypalOrderId, amount , currency}) =>{
    const [result] = await pool.query(
        `INSERT INTO orders_payment (order_id, paypal_order_id, amount, currency) VALUES (?,?,?,?)`,
        [orderId,paypalOrderId, amount, currency]
    );
    return result.insertId;
}

module.exports = {modelCreatePayment}