import crypto from 'node:crypto';
import createError from 'http-errors';
import * as store from '../services/store.js';

/* ---------- password hashing (SHA-256, 64 hex chars, same as SQL sha2(x, 256)) ---------- */

export function hashPassword(plain) {
  return crypto.createHash('sha256').update(plain, 'utf8').digest('hex');
}

/** Constant-time comparison of a plain password against a stored SHA-256 hex hash. */
export function passwordMatches(plain, storedHash) {
  const a = Buffer.from(hashPassword(plain));
  const b = Buffer.from(String(storedHash ?? '').toLowerCase());
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/* ---------- session helpers ---------- */

export const regenerateSession = (req) =>
  new Promise((resolve, reject) => req.session.regenerate((e) => (e ? reject(e) : resolve())));

export const saveSession = (req) =>
  new Promise((resolve, reject) => req.session.save((e) => (e ? reject(e) : resolve())));

/** One-time message shown on the next page (survives a redirect). */
export function flash(req, type, text) {
  req.session.flash = { type, text };
}

/* ---------- middleware ---------- */

/** Moves a pending flash message into res.locals so templates can show it once. */
export function loadFlash(req, res, next) {
  res.locals.flash = req.session.flash || null;
  delete req.session.flash;
  next();
}

/** Cart badge in the header for logged-in customers. */
export async function loadCartCount(req, res, next) {
  res.locals.cartCount = 0;
  if (req.session.user?.role === 'customer') {
    res.locals.cartCount = await store.getCartCount(req.session.user.id);
  }
  next();
}

/** CSRF protection: every POST must carry the per-session token from its form. */
export function csrfProtection(req, res, next) {
  if (!req.session.csrf) req.session.csrf = crypto.randomBytes(24).toString('hex');
  res.locals.csrfToken = req.session.csrf;

  if (req.method === 'POST') {
    const sent = req.body?._csrf;
    const ok =
      typeof sent === 'string' &&
      sent.length === req.session.csrf.length &&
      crypto.timingSafeEqual(Buffer.from(sent), Buffer.from(req.session.csrf));
    if (!ok) {
      return next(createError(403, 'Your form expired or was invalid. Go back, refresh the page and try again.'));
    }
  }
  next();
}

/** Only logged-in customers. Guests go to the customer login; employees are refused. */
export function requireCustomer(req, res, next) {
  const u = req.session.user;
  if (!u) {
    flash(req, 'error', 'Please log in first.');
    return res.redirect('/login');
  }
  if (u.role !== 'customer') return next(createError(403, 'This page is for customers only.'));
  next();
}

/** Only logged-in employees (they may still owe a password reset). */
export function requireEmployee(req, res, next) {
  const u = req.session.user;
  if (!u) {
    flash(req, 'error', 'Please log in first.');
    return res.redirect('/employee/login');
  }
  if (u.role !== 'employee') return next(createError(403, 'This page is for employees only.'));
  next();
}

/** Employees who have already replaced their temporary password. */
export function requireEmployeeReady(req, res, next) {
  requireEmployee(req, res, (err) => {
    if (err) return next(err);
    if (res.headersSent) return;
    if (req.session.user?.mustReset) return res.redirect('/employee/reset-password');
    next();
  });
}
