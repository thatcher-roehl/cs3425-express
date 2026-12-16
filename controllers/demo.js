// Presenter page for the TA demo: talking points + live, read-only database views.
// Not linked from the site. Only reachable from the same machine (localhost).
import fs from 'node:fs';
import mysql from 'mysql2/promise';
import db, { connectionConfig } from '../db.js';

// Fixed queries only (no user input is ever put into them).
const VIEWS = [
  { id: 'customers', title: 'Customers (newest first)', note: 'After registering: the new row, with its 64-char SHA-256 hash.',
    sql: 'SELECT c_id, username, pass, fname, lname, email FROM cust_info ORDER BY c_id DESC LIMIT 6' },
  { id: 'cart', title: 'Shopping carts', note: 'Add / remove / update: refresh to see the saved values.',
    sql: `SELECT ci.c_id, c.username, ci.p_id, p.name, ci.qty, p.act_stock
            FROM cart_item ci JOIN cust_info c ON c.c_id = ci.c_id JOIN product_info p ON p.p_id = ci.p_id
           ORDER BY ci.c_id, p.name` },
  { id: 'products', title: 'Products', note: 'Stock and price before / after checkout, restock and price change.',
    sql: 'SELECT p_id, name, cat_name, price, act_stock, threshold, discontinued FROM product_info ORDER BY p_id' },
  { id: 'orders', title: 'Orders (newest 6)', note: 'A failed checkout adds nothing here; a successful one adds a row.',
    sql: `SELECT o.o_id, o.c_id, c.username, o.o_date, o.status, o.total
            FROM order_info o JOIN cust_info c ON c.c_id = o.c_id ORDER BY o.o_id DESC LIMIT 6` },
  { id: 'items', title: 'Order items (newest 10)', note: 'Items of the newest orders; price_at_order is frozen at purchase time.',
    sql: `SELECT oi.o_id, oi.p_id, p.name, oi.qty, oi.price_at_order
            FROM order_item oi JOIN product_info p ON p.p_id = oi.p_id ORDER BY oi.o_id DESC, oi.p_id LIMIT 10` },
  { id: 'history', title: 'Product history (newest 14)', note: 'Checkout writes stock rows (c_id + o_id); employee actions write emp_id rows.',
    sql: `SELECT h_id, p_id, action_type, changed_at, emp_id, c_id, o_id, old_price, new_price, old_stock, new_stock
            FROM product_history ORDER BY h_id DESC LIMIT 14` },
  { id: 'employees', title: 'Employees', note: 'must_reset_pw = 1 means the next login forces a password reset.',
    sql: 'SELECT emp_id, username, email, must_reset_pw, password FROM employee ORDER BY emp_id' },
];

const LOCAL = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

export async function getDemo(req, res, next) {
  if (!LOCAL.has(req.socket.remoteAddress)) return next(); // everyone else gets a normal 404
  const views = [];
  for (const v of VIEWS) {
    const [rows] = await db.query(v.sql);
    views.push({ ...v, rows, cols: rows.length ? Object.keys(rows[0]) : [] });
  }
  res.render('demo', {
    views,
    generatedAt: new Date().toLocaleTimeString(),
    resetDone: req.query.reset === 'ok',
  });
}

/**
 * Reset button: reloads the sample data (sql/reset_sample_data.sql, same as insertdata.sql).
 * POST only (CSRF-checked by app.js), localhost only. Needs its own connection because the
 * script is several statements and sets the @reset_sample_data session variable that the
 * product_before_delete trigger looks for.
 */
export async function postDemoReset(req, res, next) {
  if (!LOCAL.has(req.socket.remoteAddress)) return next();
  const script = fs.readFileSync(new URL('../sql/reset_sample_data.sql', import.meta.url), 'utf8');
  const conn = await mysql.createConnection({ ...connectionConfig, multipleStatements: true });
  try {
    await conn.query(script);
  } finally {
    await conn.end();
  }
  res.redirect('/demo?reset=ok');
}
