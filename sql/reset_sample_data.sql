-- reset_sample_data.sql (same as insertdata.sql, without `use` and the verify SELECTs)
-- Used by the /demo page "Reset data" button.

-- only allow detele while @reset_sample_data = 1.
set @reset_sample_data = 1;
delete from cart_item;
delete from product_history;
delete from order_item;
delete from order_info;
delete from product_info;
delete from category;
delete from cust_info;
delete from employee;
set @reset_sample_data = 0;

alter table cust_info       auto_increment = 100;
alter table order_info      auto_increment = 1;
alter table product_info    auto_increment = 1;
alter table product_history auto_increment = 1;

-- employees
insert into employee (emp_id, username, email, password, must_reset_pw) values
  (123, 'jsmith', 'johnsmith@email.com', sha2('SH4wlDG1', 256), 0),
  (124, 'tjones', 'thomas.jones@hotmail.com', sha2('temp123', 256), 1);

-- customers
insert into cust_info (c_id, username, pass, fname, lname, email, address) values
  (100, 'thegilb', sha2('GNoO9s2e', 256), 'Gilbert', 'Greeble', 'GilbertGreeble@school.edu', '123 Main St., Houghton, MI 49931'),
  (101, 'greting_it', sha2('Bc8Ojom2', 256), 'Greta', 'Gilmore', 'greta.gil@internet.org', '456 Second Ave, Marquette, MI 49855'),
  (102, 'drgnball', sha2('7dVIm9YQ', 256), 'Goku', 'Son', 'therealgoku@mail.com', '789 Third Blvd, Green Bay, WI 54301');

-- categories
insert into category (cat_name, cat_desc) values
  ('groceries', 'food n stuff'),
  ('electronics', 'you know this one'),
  ('pets', 'pet food, toys, and accessories'),
  ('clothing', 'you put this on your body or something');

-- products
insert into product_info (p_id, name, p_desc, price, threshold, act_stock, img_name, discontinued, cat_name) values
  (1, 'oranges', 'tasty oranges', 3.99, 200, 219, 'orange.jpg', 0, 'groceries'),
  (2, 'ground beef', 'all natural usda pick or whatever ground beef', 7.99, 100, 93, 'beef.jpg', 0, 'groceries'),
  (3, 'bananas', 'gros michel bananas, one in six chance of being bad', 1.49, 75, 72, 'banana.jpg', 1, 'groceries'),
  (101, 'phone', 'shiny new iPhone super max ultra mega plus edition limited release foldable ver.9999', 300.00, 25, 24, 'phone.jpg', 0, 'electronics'),
  (102, 'fan', 'unremarkable box fan', 34.99, 50, 48, 'fan.jpg', 0, 'electronics'),
  (201, 'fish flakes', 'these flakes are for fish not made of fish', 1.99, 300, 294, 'flakes.jpg', 0, 'pets'),
  (202, 'rubber bone', 'for your dog to chew. or you. we don\'t judge', 5.99, 10, 9, 'bone.jpg', 0, 'pets'),
  (301, 'hat', 'the classic blue beanie', 13.99, 15, 11, 'beanie.jpg', 0, 'clothing'),
  (302, 'belt', 'made of questionable quality leather', 45.00, 10, 8, 'belt.jpg', 0, 'clothing'),
  (303, 'sweatshirt', 'warm and comfortable pullover sweatshirt', 23.99, 20, 20, 'sweatshirt.jpg', 0, 'clothing');

-- carts
insert into cart_item (c_id, p_id, qty) values
  (100, 2, 3),
  (100, 101, 1),
  (102, 201, 3),
  (102, 102, 2),
  (102, 302, 1);

-- orders
insert into order_info (o_id, c_id, o_date, status, total) values
  (1, 102, '2025-12-01 10:00:00', 'delivered', 19.42),
  (2, 100, '2026-01-23 15:00:00', 'delivered', 26.44),
  (3, 101, '2026-03-13 03:00:00', 'cancelled', 416.97),
  (4, 101, '2026-06-09 18:00:00', 'delivered', 79.99),
  (5, 102, '2026-10-02 12:00:00', 'delivered', 29.90),
  (6, 100, '2026-10-29 16:00:00', 'delivered', 59.94),
  (7, 101, '2026-11-02 07:00:00', 'shipped', 57.45),
  (8, 102, '2026-11-03 14:00:00', 'shipped', 17.97),
  (9, 100, '2026-11-04 03:00:00', 'processing', 315.96),
  (10, 102, '2026-11-04 21:00:00', 'processing', 56.96);

-- order items
insert into order_item (o_id, p_id, qty, price_at_order) values
  (1, 3, 3, 1.49),
  (1, 2, 1, 8.99),
  (1, 201, 4, 1.49),
  (2, 1, 5, 2.49),
  (2, 301, 1, 13.99),
  (3, 2, 3, 8.99),
  (3, 302, 2, 45.00),
  (3, 101, 1, 300.00),
  (4, 302, 1, 45.00),
  (4, 102, 1, 34.99),
  (5, 1, 10, 2.99),
  (6, 2, 4, 7.99),
  (6, 301, 2, 13.99),
  (7, 1, 2, 3.99),
  (7, 201, 3, 1.49),
  (7, 302, 1, 45.00),
  (8, 201, 2, 1.99),
  (8, 301, 1, 13.99),
  (9, 1, 4, 3.99),
  (9, 101, 1, 300.00),
  (10, 202, 1, 5.99),
  (10, 102, 1, 34.99),
  (10, 2, 2, 7.99);

-- product history
insert into product_history (p_id, action_type, changed_at, emp_id, c_id, o_id, old_price, new_price, old_stock, new_stock) values
  (1, 'INSERT', '2025-11-01 09:00:00', 123, NULL, NULL, NULL, 2.49, NULL, 200),
  (2, 'INSERT', '2025-11-01 09:00:00', 123, NULL, NULL, NULL, 8.99, NULL, 100),
  (3, 'INSERT', '2025-11-01 09:00:00', 123, NULL, NULL, NULL, 1.49, NULL, 75),
  (101, 'INSERT', '2025-11-01 09:00:00', 123, NULL, NULL, NULL, 300.00, NULL, 25),
  (102, 'INSERT', '2025-11-01 09:00:00', 123, NULL, NULL, NULL, 34.99, NULL, 50),
  (201, 'INSERT', '2025-11-01 09:00:00', 123, NULL, NULL, NULL, 1.49, NULL, 303),
  (301, 'INSERT', '2025-11-01 09:00:00', 123, NULL, NULL, NULL, 13.99, NULL, 15),
  (302, 'INSERT', '2025-11-01 09:00:00', 123, NULL, NULL, NULL, 45.00, NULL, 10),
  (303, 'INSERT', '2025-11-01 09:00:00', 123, NULL, NULL, NULL, 23.99, NULL, 20),
  (3, 'UPDATE', '2025-12-01 10:00:00', NULL, 102, 1, NULL, NULL, 75, 72),
  (2, 'UPDATE', '2025-12-01 10:00:00', NULL, 102, 1, NULL, NULL, 100, 99),
  (201, 'UPDATE', '2025-12-01 10:00:00', NULL, 102, 1, NULL, NULL, 303, 299),
  (3, 'DELETE', '2025-12-31 09:00:00', 123, NULL, NULL, NULL, NULL, NULL, NULL),
  (1, 'UPDATE', '2026-01-23 15:00:00', NULL, 100, 2, NULL, NULL, 200, 195),
  (301, 'UPDATE', '2026-01-23 15:00:00', NULL, 100, 2, NULL, NULL, 15, 14),
  (2, 'UPDATE', '2026-03-13 03:00:00', NULL, 101, 3, NULL, NULL, 99, 96),
  (302, 'UPDATE', '2026-03-13 03:00:00', NULL, 101, 3, NULL, NULL, 10, 8),
  (101, 'UPDATE', '2026-03-13 03:00:00', NULL, 101, 3, NULL, NULL, 25, 24),
  (2, 'UPDATE', '2026-03-14 10:00:00', NULL, 101, 3, NULL, NULL, 96, 99),
  (302, 'UPDATE', '2026-03-14 10:00:00', NULL, 101, 3, NULL, NULL, 8, 10),
  (101, 'UPDATE', '2026-03-14 10:00:00', NULL, 101, 3, NULL, NULL, 24, 25),
  (302, 'UPDATE', '2026-06-09 18:00:00', NULL, 101, 4, NULL, NULL, 10, 9),
  (102, 'UPDATE', '2026-06-09 18:00:00', NULL, 101, 4, NULL, NULL, 50, 49),
  (1, 'UPDATE', '2026-10-01 09:00:00', 123, NULL, NULL, 2.49, 2.99, NULL, NULL),
  (1, 'UPDATE', '2026-10-02 12:00:00', NULL, 102, 5, NULL, NULL, 195, 185),
  (2, 'UPDATE', '2026-10-23 09:00:00', 124, NULL, NULL, 8.99, 7.99, NULL, NULL),
  (2, 'UPDATE', '2026-10-29 16:00:00', NULL, 100, 6, NULL, NULL, 99, 95),
  (301, 'UPDATE', '2026-10-29 16:00:00', NULL, 100, 6, NULL, NULL, 14, 12),
  (1, 'UPDATE', '2026-11-01 09:00:00', 123, NULL, NULL, 2.99, 3.99, NULL, NULL),
  (1, 'UPDATE', '2026-11-02 07:00:00', NULL, 101, 7, NULL, NULL, 185, 183),
  (201, 'UPDATE', '2026-11-02 07:00:00', NULL, 101, 7, NULL, NULL, 299, 296),
  (302, 'UPDATE', '2026-11-02 07:00:00', NULL, 101, 7, NULL, NULL, 9, 8),
  (201, 'UPDATE', '2026-11-03 09:00:00', 123, NULL, NULL, 1.49, 1.99, NULL, NULL),
  (1, 'UPDATE', '2026-11-03 10:00:00', 124, NULL, NULL, NULL, NULL, 183, 223),
  (201, 'UPDATE', '2026-11-03 14:00:00', NULL, 102, 8, NULL, NULL, 296, 294),
  (301, 'UPDATE', '2026-11-03 14:00:00', NULL, 102, 8, NULL, NULL, 12, 11),
  (1, 'UPDATE', '2026-11-04 03:00:00', NULL, 100, 9, NULL, NULL, 223, 219),
  (101, 'UPDATE', '2026-11-04 03:00:00', NULL, 100, 9, NULL, NULL, 25, 24),
  (202, 'INSERT', '2026-11-04 08:00:00', 123, NULL, NULL, NULL, 5.99, NULL, 10),
  (202, 'UPDATE', '2026-11-04 21:00:00', NULL, 102, 10, NULL, NULL, 10, 9),
  (102, 'UPDATE', '2026-11-04 21:00:00', NULL, 102, 10, NULL, NULL, 49, 48),
  (2, 'UPDATE', '2026-11-04 21:00:00', NULL, 102, 10, NULL, NULL, 95, 93);

-- verify data
