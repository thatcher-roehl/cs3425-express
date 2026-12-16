import express from 'express';
import * as customer from './controllers/customer.js';
import * as employee from './controllers/employee.js';
import * as demo from './controllers/demo.js';
import { requireCustomer, requireEmployee, requireEmployeeReady } from './lib/auth.js';

const router = express.Router();

/* ---------- demo helper page (localhost only, read-only): http://localhost:3000/demo ---------- */
router.get('/demo', demo.getDemo);
router.post('/demo/reset', demo.postDemoReset);

/* ---------- public: browsing, registration, login ---------- */
router.get('/', customer.getShop);
router.get('/register', customer.getRegister);
router.post('/register', customer.postRegister);
router.get('/login', customer.getLogin);
router.post('/login', customer.postLogin);

/* ---------- logout (customers and employees): confirm page, then POST ---------- */
router.get('/logout', customer.getLogout);
router.post('/logout', customer.postLogout);

/* ---------- customer pages (role = customer) ---------- */
router.get('/change-password', requireCustomer, customer.getChangePassword);
router.post('/change-password', requireCustomer, customer.postChangePassword);

router.get('/cart', requireCustomer, customer.getCart);
router.post('/cart/add', requireCustomer, customer.postCartAdd);
router.post('/cart/update', requireCustomer, customer.postCartUpdate);
router.post('/cart/remove', requireCustomer, customer.postCartRemove);
router.post('/cart/checkout', requireCustomer, customer.postCheckout);

router.get('/orders', requireCustomer, customer.getOrders);

/* ---------- employee pages (role = employee) ---------- */
router.get('/employee/login', employee.getLogin);
router.post('/employee/login', employee.postLogin);

// allowed while the temporary password is still active
router.get('/employee/reset-password', requireEmployee, employee.getResetPassword);
router.post('/employee/reset-password', requireEmployee, employee.postResetPassword);

// everything else requires the password to have been reset already
router.get('/employee', requireEmployeeReady, employee.getMain);
router.post('/employee/price', requireEmployeeReady, employee.postPrice);
router.post('/employee/restock', requireEmployeeReady, employee.postRestock);
router.post('/employee/products', requireEmployeeReady, employee.postNewProduct);

export default router;
