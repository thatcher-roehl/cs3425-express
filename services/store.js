// All SQL lives here. Every query uses `?` placeholders (prepared statements),
// so user input is never concatenated into SQL text.
import db from '../db.js';

/* ======================= categories & products ======================= */

export async function getCategories() {
  const [rows] = await db.execute('SELECT cat_name, cat_desc FROM category ORDER BY cat_name');
  return rows;
}

/** Active (not discontinued) products in a category. */
export async function getActiveProducts(catName) {
  const [rows] = await db.execute(
    `SELECT p_id, name, p_desc, price, act_stock
       FROM product_info
      WHERE cat_name = ? AND discontinued = FALSE
      ORDER BY name`,
    [catName]
  );
  return rows;
}

export async function getProduct(pId) {
  const [rows] = await db.execute(
    `SELECT p_id, name, p_desc, price, threshold, act_stock, discontinued, cat_name
       FROM product_info WHERE p_id = ?`,
    [pId]
  );
  return rows[0] || null;
}

/* ======================= customers ======================= */

export async function findCustomerByUsername(username) {
  const [rows] = await db.execute(
    'SELECT c_id, username, pass, fname, lname FROM cust_info WHERE username = ?',
    [username]
  );
  return rows[0] || null;
}

export async function getCustomerById(cId) {
  const [rows] = await db.execute(
    'SELECT c_id, username, pass, fname, lname FROM cust_info WHERE c_id = ?',
    [cId]
  );
  return rows[0] || null;
}

/** Throws an error with code ER_DUP_ENTRY when the username already exists. */
export async function createCustomer({ username, passHash, fname, lname, email, address }) {
  const [result] = await db.execute(
    `INSERT INTO cust_info (username, pass, fname, lname, email, address)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [username, passHash, fname, lname, email, address]
  );
  return result.insertId;
}

export async function updateCustomerPassword(cId, passHash) {
  await db.execute('UPDATE cust_info SET pass = ? WHERE c_id = ?', [passHash, cId]);
}

/* ======================= shopping cart ======================= */

export async function getCartCount(cId) {
  const [rows] = await db.execute(
    'SELECT COALESCE(SUM(qty), 0) AS n FROM cart_item WHERE c_id = ?',
    [cId]
  );
  return Number(rows[0].n);
}

export async function getCart(cId) {
  const [rows] = await db.execute(
    `SELECT ci.p_id, p.name, p.price, ci.qty, p.act_stock, p.discontinued
       FROM cart_item ci
       JOIN product_info p ON p.p_id = ci.p_id
      WHERE ci.c_id = ?
      ORDER BY p.name`,
    [cId]
  );
  return rows;
}

/** Adds to the quantity if the product is already in the cart. Stock is NOT checked here. */
export async function addToCart(cId, pId, qty) {
  await db.execute(
    `INSERT INTO cart_item (c_id, p_id, qty) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE qty = LEAST(qty + ?, 100000)`,
    [cId, pId, qty, qty]
  );
}

export async function setCartQuantity(cId, pId, qty) {
  const [result] = await db.execute(
    'UPDATE cart_item SET qty = ? WHERE c_id = ? AND p_id = ?',
    [qty, cId, pId]
  );
  return result.affectedRows;
}

export async function removeFromCart(cId, pId) {
  const [result] = await db.execute(
    'DELETE FROM cart_item WHERE c_id = ? AND p_id = ?',
    [cId, pId]
  );
  return result.affectedRows;
}

/**
 * Checkout = the Phase 1B stored procedure `checkout`. It runs as ONE transaction
 * (order, order items, stock decrease, history rows, cart clear) and rolls
 * everything back if any item is short or discontinued.
 *
 * OUT parameters are user variables, so the CALL and the SELECT that reads them
 * must run on the same connection.
 */
export async function checkout(cId) {
  const conn = await db.getConnection();
  try {
    await conn.execute('CALL checkout(?, @order_id, @oos_product)', [cId]);
    const [rows] = await conn.query('SELECT @order_id AS orderId, @oos_product AS outOfStockId');
    return {
      orderId: rows[0].orderId === null ? null : Number(rows[0].orderId),
      outOfStockId: rows[0].outOfStockId === null ? null : Number(rows[0].outOfStockId),
    };
  } finally {
    conn.release();
  }
}

/* ======================= orders ======================= */

/** All orders (including cancelled) with their items, newest first. */
export async function getOrdersWithItems(cId) {
  const [orders] = await db.execute(
    `SELECT o_id, o_date, status, total
       FROM order_info WHERE c_id = ?
      ORDER BY o_date DESC, o_id DESC`,
    [cId]
  );
  const [items] = await db.execute(
    `SELECT oi.o_id, oi.p_id, p.name, oi.price_at_order, oi.qty
       FROM order_item oi
       JOIN order_info o   ON o.o_id = oi.o_id
       JOIN product_info p ON p.p_id = oi.p_id
      WHERE o.c_id = ?
      ORDER BY oi.o_id, oi.p_id`,
    [cId]
  );
  const byOrder = new Map(orders.map((o) => [o.o_id, { ...o, items: [] }]));
  for (const it of items) byOrder.get(it.o_id)?.items.push(it);
  return [...byOrder.values()];
}

/* ======================= employees ======================= */

export async function findEmployeeByUsername(username) {
  const [rows] = await db.execute(
    'SELECT emp_id, username, password, must_reset_pw FROM employee WHERE username = ?',
    [username]
  );
  return rows[0] || null;
}

export async function getEmployeeById(empId) {
  const [rows] = await db.execute(
    'SELECT emp_id, username, password, must_reset_pw FROM employee WHERE emp_id = ?',
    [empId]
  );
  return rows[0] || null;
}

/** New password + clear the "must reset" flag in a single statement. */
export async function setEmployeePassword(empId, passHash) {
  await db.execute(
    'UPDATE employee SET password = ?, must_reset_pw = FALSE WHERE emp_id = ?',
    [passHash, empId]
  );
}

/** Every product (including discontinued) for the employee table. */
export async function getAllProducts() {
  const [rows] = await db.execute(
    `SELECT p_id, name, cat_name, price, act_stock, threshold, discontinued
       FROM product_info ORDER BY p_id`
  );
  return rows;
}

/**
 * Employee price change / restock. The Phase 1B procedure `update_product`
 * updates the product and writes the history row in one transaction.
 * Pass null for the value that should stay unchanged.
 */
export async function updateProduct(pId, newPrice, newStock, empId) {
  await db.execute('CALL update_product(?, ?, ?, ?)', [pId, newPrice, newStock, empId]);
}

/** Phase 1B procedure `insert_product` (product row + INSERT history row, one transaction). */
export async function insertProduct({ name, desc, price, threshold, stock, imgName, catName }, empId) {
  const conn = await db.getConnection();
  try {
    await conn.execute('CALL insert_product(?, ?, ?, ?, ?, ?, ?, ?, @new_pid)', [
      name, desc, price, threshold, stock, imgName, catName, empId,
    ]);
    const [rows] = await conn.query('SELECT @new_pid AS pId');
    return Number(rows[0].pId);
  } finally {
    conn.release();
  }
}

const HISTORY_JOINS = `
  FROM product_history h
  LEFT JOIN employee  e ON e.emp_id = h.emp_id
  LEFT JOIN cust_info c ON c.c_id   = h.c_id`;

/** Every change to a product's stock (restocks, customer purchases, cancellations). */
export async function getStockHistory(pId) {
  const [rows] = await db.execute(
    `SELECT h.h_id, h.changed_at, h.action_type, h.old_stock, h.new_stock, h.o_id,
            e.username AS emp_name, c.username AS cust_name
     ${HISTORY_JOINS}
      WHERE h.p_id = ? AND h.new_stock IS NOT NULL
      ORDER BY h.changed_at, h.h_id`,
    [pId]
  );
  return rows;
}

/** Every price the product has had, with who changed it. */
export async function getPriceHistory(pId) {
  const [rows] = await db.execute(
    `SELECT h.h_id, h.changed_at, h.action_type, h.old_price, h.new_price,
            e.username AS emp_name
     ${HISTORY_JOINS}
      WHERE h.p_id = ? AND h.new_price IS NOT NULL
      ORDER BY h.changed_at, h.h_id`,
    [pId]
  );
  return rows;
}
