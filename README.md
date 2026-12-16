# Husky Store (CS3425 Phase 2, Express)
Setup: `npm install`, copy `.env.example` to `.env` (fill DB_USER / DB_PASSWORD), run `npm run dev`, open http://localhost:3000.
Requires the Phase 1B tables, data and procedures (createTable.sql, createPSM.sql, insertdata.sql) in your classdb database.

- `router.js` routes; `controllers/customer.js`, `controllers/employee.js` page logic; `services/store.js` all SQL (prepared statements);
  `lib/auth.js` hashing, CSRF, role checks; `views/` EJS templates.
- Customer: `/`  Employee: `/employee/login`
- Passwords: SHA-256 hex. Employees must reset a temporary password on first login (`must_reset_pw`).

If testing this, use the classdb database 'antmarti'.
