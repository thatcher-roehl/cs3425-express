import * as store from '../services/store.js';
import {
  hashPassword, passwordMatches, regenerateSession, saveSession, flash,
} from '../lib/auth.js';

const MIN_PW = 8;
const MAX_PW = 100;
const MAX_QTY = 1000;

const asText = (v) => (typeof v === 'string' ? v.trim() : '');

/** Strict positive-integer parser: "3" -> 3, "3.5" / "abc" / "" / "-1" -> null. */
function parseQty(v) {
  if (typeof v !== 'string' || !/^\d{1,6}$/.test(v.trim())) return null;
  const n = Number(v);
  return n >= 1 && n <= MAX_QTY ? n : null;
}

function parseId(v) {
  return typeof v === 'string' && /^\d{1,9}$/.test(v.trim()) ? Number(v) : null;
}

/* ======================= browsing (no login needed) ======================= */

export async function getShop(req, res) {
  const categories = await store.getCategories();
  const selected = asText(req.query.category);
  let products = null;

  if (selected) {
    if (categories.some((c) => c.cat_name === selected)) {
      products = await store.getActiveProducts(selected);
    } else {
      res.locals.flash = { type: 'error', text: 'That category does not exist.' };
    }
  }
  res.render('shop', { title: 'Shop', categories, selected, products });
}

/* ======================= registration ======================= */

export function getRegister(req, res) {
  if (req.session.user) return res.redirect('/');
  res.render('register', { title: 'Create an account', form: {} });
}

export async function postRegister(req, res) {
  if (req.session.user) return res.redirect('/');
  const b = req.body ?? {};
  const form = {
    username: asText(b.username),
    fname: asText(b.fname),
    lname: asText(b.lname),
    email: asText(b.email),
    address: asText(b.address),
  };
  const password = typeof b.password === 'string' ? b.password : '';
  const confirm = typeof b.confirm === 'string' ? b.confirm : '';

  const fail = (text) => {
    res.locals.flash = { type: 'error', text };
    return res.status(400).render('register', { title: 'Create an account', form });
  };

  if (!/^[A-Za-z0-9_.-]{3,30}$/.test(form.username)) {
    return fail('Username must be 3-30 characters: letters, digits, dot, dash or underscore.');
  }
  if (password.length < MIN_PW || password.length > MAX_PW) {
    return fail(`Password must be ${MIN_PW}-${MAX_PW} characters long.`);
  }
  if (password !== confirm) return fail('The two passwords do not match.');
  if (!form.fname || form.fname.length > 30 || !form.lname || form.lname.length > 30) {
    return fail('First and last name are required (30 characters max each).');
  }
  if (form.email.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
    return fail('Please enter a valid email address.');
  }
  if (!form.address || form.address.length > 256) {
    return fail('Shipping address is required (256 characters max).');
  }

  try {
    await store.createCustomer({ ...form, passHash: hashPassword(password) });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return fail('That username is already taken.');
    throw err;
  }
  flash(req, 'ok', 'Your account was created. Please log in.');
  res.redirect('/login');
}

/* ======================= login / logout / password ======================= */

export function getLogin(req, res) {
  if (req.session.user?.role === 'customer') return res.redirect('/');
  res.render('login', { title: 'Customer login', username: '' });
}

export async function postLogin(req, res) {
  const username = asText(req.body?.username);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  const customer = username ? await store.findCustomerByUsername(username) : null;
  if (!customer || !passwordMatches(password, customer.pass)) {
    res.locals.flash = { type: 'error', text: 'Wrong username or password.' };
    return res.status(401).render('login', { title: 'Customer login', username });
  }

  await regenerateSession(req); // new session id on login (prevents session fixation)
  req.session.user = {
    id: customer.c_id,
    username: customer.username,
    name: `${customer.fname} ${customer.lname}`,
    role: 'customer',
  };
  await saveSession(req);
  res.redirect('/');
}

/** Shared by customers and employees: confirmation page, then POST destroys the session. */
export function getLogout(req, res) {
  if (!req.session.user) return res.redirect('/');
  res.render('logout', { title: 'Log out' });
}

export async function postLogout(req, res) {
  const wasEmployee = req.session.user?.role === 'employee';
  await regenerateSession(req); // drops the user, keeps the browser on a fresh anonymous session
  flash(req, 'ok', 'You have been logged out.');
  res.redirect(wasEmployee ? '/employee/login' : '/');
}

export function getChangePassword(req, res) {
  res.render('change-password', { title: 'Change password' });
}

export async function postChangePassword(req, res) {
  const b = req.body ?? {};
  const current = typeof b.current === 'string' ? b.current : '';
  const next = typeof b.password === 'string' ? b.password : '';
  const confirm = typeof b.confirm === 'string' ? b.confirm : '';

  const fail = (text) => {
    res.locals.flash = { type: 'error', text };
    return res.status(400).render('change-password', { title: 'Change password' });
  };

  const customer = await store.getCustomerById(req.session.user.id);
  if (!customer || !passwordMatches(current, customer.pass)) {
    return fail('Your current password is not correct.');
  }
  if (next.length < MIN_PW || next.length > MAX_PW) {
    return fail(`New password must be ${MIN_PW}-${MAX_PW} characters long.`);
  }
  if (next !== confirm) return fail('The two new passwords do not match.');

  await store.updateCustomerPassword(customer.c_id, hashPassword(next));
  flash(req, 'ok', 'Your password was changed.');
  res.redirect('/');
}

/* ======================= shopping cart ======================= */

export async function postCartAdd(req, res) {
  const pId = parseId(req.body?.p_id);
  const qty = parseQty(req.body?.qty);
  const back = '/?category=' + encodeURIComponent(asText(req.body?.category));

  if (pId === null || qty === null) {
    flash(req, 'error', `Please enter a whole quantity between 1 and ${MAX_QTY}.`);
    return res.redirect(back);
  }
  const product = await store.getProduct(pId);
  if (!product || product.discontinued) {
    flash(req, 'error', 'That product is not available.');
    return res.redirect(back);
  }
  await store.addToCart(req.session.user.id, pId, qty);
  flash(req, 'ok', `Added ${qty} × ${product.name} to your cart.`);
  res.redirect(back);
}

/** Cart rows plus the per-row problem label (only after a failed checkout). */
async function renderCart(req, res, { showStock = false, status = 200 } = {}) {
  const items = await store.getCart(req.session.user.id);
  let total = 0;
  for (const it of items) {
    it.subtotal = Number(it.price) * it.qty;
    total += it.subtotal;
    it.problem = null;
    if (it.discontinued) it.problem = 'no longer available';
    else if (showStock && it.act_stock < it.qty) it.problem = `only ${it.act_stock} in stock`;
  }
  res.status(status).render('cart', { title: 'Your shopping cart', items, total });
}

export async function getCart(req, res) {
  await renderCart(req, res);
}

export async function postCartUpdate(req, res) {
  const pId = parseId(req.body?.p_id);
  const qty = parseQty(req.body?.qty);
  if (pId === null || qty === null) {
    flash(req, 'error', `Quantity must be a whole number between 1 and ${MAX_QTY}. Use Remove to delete an item.`);
    return res.redirect('/cart');
  }
  const changed = await store.setCartQuantity(req.session.user.id, pId, qty);
  flash(req, changed ? 'ok' : 'error', changed ? 'The quantity was updated.' : 'That item is not in your cart.');
  res.redirect('/cart');
}

export async function postCartRemove(req, res) {
  const pId = parseId(req.body?.p_id);
  const removed = pId === null ? 0 : await store.removeFromCart(req.session.user.id, pId);
  flash(req, removed ? 'ok' : 'error', removed ? 'The item was removed from your cart.' : 'That item is not in your cart.');
  res.redirect('/cart');
}

export async function postCheckout(req, res) {
  let result;
  try {
    result = await store.checkout(req.session.user.id);
  } catch (err) {
    if (err.sqlState === '45000') {
      // raised by the procedure with SIGNAL, e.g. "The shopping cart is empty"
      flash(req, 'error', err.sqlMessage || err.message);
      return res.redirect('/cart');
    }
    throw err;
  }

  if (result.orderId !== null) {
    flash(req, 'ok', `Thank you! Your order number is ${result.orderId}.`);
    return res.redirect(`/orders?new=${result.orderId}`);
  }

  // The procedure rolled back: it names the first product that is short or discontinued.
  const product = result.outOfStockId !== null ? await store.getProduct(result.outOfStockId) : null;
  let text = 'Checkout failed. Nothing was charged and no order was created.';
  if (product) {
    text = product.discontinued
      ? `${product.name} is no longer available. Please remove this item. Nothing was charged and no order was created.`
      : `Not enough stock for ${product.name}: only ${product.act_stock} left. Please update or remove this item. Nothing was charged and no order was created.`;
  }
  res.locals.flash = { type: 'error', text };
  await renderCart(req, res, { showStock: true });
}

/* ======================= orders ======================= */

export async function getOrders(req, res) {
  const orders = await store.getOrdersWithItems(req.session.user.id);
  const openId = parseId(String(req.query.new ?? ''));
  res.render('orders', { title: 'My orders', orders, openId });
}
