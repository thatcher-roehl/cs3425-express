import * as store from '../services/store.js';
import {
  hashPassword, passwordMatches, regenerateSession, saveSession, flash,
} from '../lib/auth.js';

const asText = (v) => (typeof v === 'string' ? v.trim() : '');
const parseId = (v) => (typeof v === 'string' && /^\d{1,9}$/.test(v.trim()) ? Number(v) : null);

/** Money: digits with at most 2 decimals, e.g. "4.5", "12", "0.99". */
const parsePrice = (v) => (typeof v === 'string' && /^\d{1,8}(\.\d{1,2})?$/.test(v.trim()) ? v.trim() : null);
/** Whole number >= 0. */
const parseCount = (v) => (typeof v === 'string' && /^\d{1,9}$/.test(v.trim()) ? Number(v) : null);

/* ======================= login + forced password reset ======================= */

export function getLogin(req, res) {
  if (req.session.user?.role === 'employee') return res.redirect('/employee');
  res.render('employee/login', { title: 'Employee login', username: '' });
}

export async function postLogin(req, res) {
  const username = asText(req.body?.username);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  const emp = username ? await store.findEmployeeByUsername(username) : null;
  if (!emp || !passwordMatches(password, emp.password)) {
    res.locals.flash = { type: 'error', text: 'Wrong username or password.' };
    return res.status(401).render('employee/login', { title: 'Employee login', username });
  }

  await regenerateSession(req);
  req.session.user = {
    id: emp.emp_id,
    username: emp.username,
    name: emp.username,
    role: 'employee',
    mustReset: Boolean(emp.must_reset_pw), // checked by requireEmployeeReady on every employee page
  };
  await saveSession(req);
  res.redirect(emp.must_reset_pw ? '/employee/reset-password' : '/employee');
}

export function getResetPassword(req, res) {
  if (!req.session.user.mustReset) return res.redirect('/employee');
  res.render('employee/reset', { title: 'Set your new password' });
}

export async function postResetPassword(req, res) {
  if (!req.session.user.mustReset) return res.redirect('/employee');
  const next = typeof req.body?.password === 'string' ? req.body.password : '';
  const confirm = typeof req.body?.confirm === 'string' ? req.body.confirm : '';

  const fail = (text) => {
    res.locals.flash = { type: 'error', text };
    return res.status(400).render('employee/reset', { title: 'Set your new password' });
  };

  if (next.length < 8 || next.length > 100) return fail('New password must be 8-100 characters long.');
  if (next !== confirm) return fail('The two passwords do not match.');

  const emp = await store.getEmployeeById(req.session.user.id);
  if (passwordMatches(next, emp.password)) {
    return fail('Choose a password different from the temporary one.');
  }

  await store.setEmployeePassword(emp.emp_id, hashPassword(next)); // also clears must_reset_pw
  await regenerateSession(req); // force a fresh login with the new password
  flash(req, 'ok', 'Password updated. Please log in with your new password.');
  res.redirect('/employee/login');
}

/* ======================= main page ======================= */

export async function getMain(req, res) {
  const products = await store.getAllProducts();
  const selectedId = parseId(String(req.query.p ?? ''));
  const selected = selectedId === null ? null : products.find((p) => p.p_id === selectedId) || null;

  let stockHistory = [];
  let priceHistory = [];
  if (selected) {
    stockHistory = (await store.getStockHistory(selected.p_id)).map((h) => ({
      ...h,
      change: h.old_stock === null ? Number(h.new_stock) : Number(h.new_stock) - Number(h.old_stock),
    }));
    priceHistory = (await store.getPriceHistory(selected.p_id)).map((h) => {
      const oldP = h.old_price === null ? null : Number(h.old_price);
      const newP = Number(h.new_price);
      return { ...h, pct: oldP && oldP > 0 ? ((newP - oldP) / oldP) * 100 : null };
    });
  }
  const categories = await store.getCategories();
  res.render('employee/main', {
    title: 'Employee main page', products, selected, stockHistory, priceHistory, categories, form: {},
  });
}

/* ======================= price change / restock ======================= */

export async function postPrice(req, res) {
  const pId = parseId(req.body?.p_id);
  const price = parsePrice(req.body?.price);
  const back = pId === null ? '/employee' : `/employee?p=${pId}`;

  const product = pId === null ? null : await store.getProduct(pId);
  if (!product) {
    flash(req, 'error', 'Select a product first.');
    return res.redirect('/employee');
  }
  if (price === null) {
    flash(req, 'error', 'Enter a valid price, e.g. 4.50 (no negatives, at most 2 decimals).');
    return res.redirect(back);
  }
  if (Number(price) === Number(product.price)) {
    flash(req, 'error', 'That is already the current price. Nothing was changed.');
    return res.redirect(back);
  }
  await store.updateProduct(pId, price, null, req.session.user.id);
  flash(req, 'ok', `Price of ${product.name} changed from $${Number(product.price).toFixed(2)} to $${Number(price).toFixed(2)}.`);
  res.redirect(back);
}

export async function postRestock(req, res) {
  const pId = parseId(req.body?.p_id);
  const stock = parseCount(req.body?.stock);
  const back = pId === null ? '/employee' : `/employee?p=${pId}`;

  const product = pId === null ? null : await store.getProduct(pId);
  if (!product) {
    flash(req, 'error', 'Select a product first.');
    return res.redirect('/employee');
  }
  if (stock === null) {
    flash(req, 'error', 'Enter the new stock quantity as a whole number (0 or more).');
    return res.redirect(back);
  }
  if (stock === product.act_stock) {
    flash(req, 'error', 'That is already the current stock. Nothing was changed.');
    return res.redirect(back);
  }
  await store.updateProduct(pId, null, stock, req.session.user.id);
  flash(req, 'ok', `Stock of ${product.name} set to ${stock} (was ${product.act_stock}).`);
  res.redirect(back);
}

/* ======================= optional: insert a new product ======================= */

export async function postNewProduct(req, res) {
  const b = req.body ?? {};
  const form = {
    name: asText(b.name), desc: asText(b.desc), price: asText(b.price),
    threshold: asText(b.threshold), stock: asText(b.stock),
    imgName: asText(b.img_name), catName: asText(b.cat_name),
  };
  const categories = await store.getCategories();
  const fail = async (text) => {
    res.locals.flash = { type: 'error', text };
    return res.status(400).render('employee/main', {
      title: 'Employee main page', products: await store.getAllProducts(), selected: null,
      stockHistory: [], priceHistory: [], categories, form,
    });
  };

  const price = parsePrice(form.price);
  const threshold = parseCount(form.threshold);
  const stock = parseCount(form.stock);
  if (!form.name || form.name.length > 50) return fail('Product name is required (50 characters max).');
  if (form.desc.length > 256) return fail('Description is too long (256 characters max).');
  if (price === null) return fail('Enter a valid price, e.g. 4.50.');
  if (threshold === null || stock === null) return fail('Threshold and stock must be whole numbers (0 or more).');
  if (form.imgName.length > 100) return fail('Image name is too long.');
  if (!categories.some((c) => c.cat_name === form.catName)) return fail('Choose a category.');

  const pId = await store.insertProduct({
    name: form.name, desc: form.desc || null, price, threshold, stock,
    imgName: form.imgName || null, catName: form.catName,
  }, req.session.user.id);
  flash(req, 'ok', `Product "${form.name}" was added (id ${pId}).`);
  res.redirect(`/employee?p=${pId}`);
}
