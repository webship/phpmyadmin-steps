-- The made-up test data of the pack: two databases, made up for the tests only.
-- Names, addresses and figures are invented; the mail addresses use example.com.
SET NAMES utf8mb4;

DROP DATABASE IF EXISTS webship_shop;
CREATE DATABASE webship_shop CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE webship_shop;

CREATE TABLE customers (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL,
  city VARCHAR(60) NOT NULL,
  created_at DATE NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY email (email)
) ENGINE=InnoDB COMMENT='Customers of the made-up shop';

CREATE TABLE products (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  sku VARCHAR(20) NOT NULL,
  name VARCHAR(100) NOT NULL,
  category ENUM('Books','Garden','Kitchen','Toys') NOT NULL,
  price DECIMAL(8,2) NOT NULL,
  stock INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY sku (sku)
) ENGINE=InnoDB COMMENT='Products of the made-up shop';

CREATE TABLE orders (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  customer_id INT UNSIGNED NOT NULL,
  product_id INT UNSIGNED NOT NULL,
  quantity INT NOT NULL,
  ordered_at DATE NOT NULL,
  PRIMARY KEY (id),
  KEY customer_id (customer_id),
  KEY product_id (product_id),
  CONSTRAINT orders_customer FOREIGN KEY (customer_id) REFERENCES customers (id),
  CONSTRAINT orders_product FOREIGN KEY (product_id) REFERENCES products (id)
) ENGINE=InnoDB COMMENT='Orders of the made-up shop';

INSERT INTO customers (name, email, city, created_at) VALUES
  ('Amal Haddad', 'amal.haddad@example.com', 'Amman', '2026-01-01'),
  ('Bilal Novak', 'bilal.novak@example.com', 'Lisbon', '2026-02-03'),
  ('Carla Silva', 'carla.silva@example.com', 'Lyon', '2026-03-05'),
  ('Dina Moreau', 'dina.moreau@example.com', 'Oslo', '2026-04-07'),
  ('Elias Berg', 'elias.berg@example.com', 'Porto', '2026-05-09'),
  ('Farah Costa', 'farah.costa@example.com', 'Graz', '2026-06-11'),
  ('Georg Weber', 'georg.weber@example.com', 'Turin', '2026-07-13'),
  ('Hana Rossi', 'hana.rossi@example.com', 'Split', '2026-08-15'),
  ('Ivo Kovac', 'ivo.kovac@example.com', 'Malmo', '2026-09-17'),
  ('Jana Lindqvist', 'jana.lindqvist@example.com', 'Lagos', '2026-10-19'),
  ('Karim Okafor', 'karim.okafor@example.com', 'Osaka', '2026-11-21'),
  ('Lina Tanaka', 'lina.tanaka@example.com', 'Ghent', '2026-12-23');

INSERT INTO products (sku, name, category, price, stock) VALUES
  ('B-001', 'Atlas of Rivers', 'Books', 44.50, 25),
  ('B-002', 'Garden Notes', 'Books', 86.00, 4),
  ('B-003', 'Night Recipes', 'Books', 71.00, 23),
  ('B-004', 'Paper Boats', 'Books', 77.00, 58),
  ('B-005', 'Quiet Hills', 'Books', 67.50, 2),
  ('B-006', 'Stone Paths', 'Books', 14.95, 26),
  ('B-007', 'Winter Tales', 'Books', 11.50, 5),
  ('B-008', 'Yellow Kites', 'Books', 73.95, 3),
  ('G-009', 'Copper Trowel', 'Garden', 75.00, 60),
  ('G-010', 'Cedar Planter', 'Garden', 31.00, 36),
  ('G-011', 'Linen Gloves', 'Garden', 77.95, 3),
  ('G-012', 'Rain Barrel', 'Garden', 31.00, 35),
  ('G-013', 'Seed Tray', 'Garden', 20.90, 26),
  ('G-014', 'Twine Spool', 'Garden', 21.00, 36),
  ('G-015', 'Watering Can', 'Garden', 42.50, 6),
  ('K-016', 'Ash Board', 'Kitchen', 77.50, 23),
  ('K-017', 'Clay Bowl', 'Kitchen', 15.00, 36),
  ('K-018', 'Iron Pan', 'Kitchen', 10.50, 31),
  ('K-019', 'Oak Spoon', 'Kitchen', 90.95, 49),
  ('K-020', 'Steel Kettle', 'Kitchen', 43.95, 37),
  ('K-021', 'Tea Tin', 'Kitchen', 61.90, 19),
  ('K-022', 'Glass Jar', 'Kitchen', 34.50, 44),
  ('K-023', 'Salt Cellar', 'Kitchen', 34.00, 36),
  ('T-024', 'Kite Kit', 'Toys', 41.95, 56),
  ('T-025', 'Marble Run', 'Toys', 46.95, 18),
  ('T-026', 'Puzzle Cube', 'Toys', 80.00, 7),
  ('T-027', 'Rope Swing', 'Toys', 68.95, 10),
  ('T-028', 'Spinning Top', 'Toys', 46.50, 59),
  ('T-029', 'Wooden Train', 'Toys', 65.95, 2),
  ('T-030', 'Yo-yo', 'Toys', 88.00, 48);

INSERT INTO orders (customer_id, product_id, quantity, ordered_at) VALUES
  (1, 1, 1, '2026-03-01'),
  (6, 8, 2, '2026-04-04'),
  (11, 15, 3, '2026-05-07'),
  (4, 22, 1, '2026-06-10'),
  (9, 29, 2, '2026-07-13'),
  (2, 6, 3, '2026-08-16'),
  (7, 13, 1, '2026-09-19'),
  (12, 20, 2, '2026-10-22');

CREATE VIEW stock_by_category AS
  SELECT category, COUNT(*) AS products, SUM(stock) AS stock FROM products GROUP BY category;

DROP DATABASE IF EXISTS webship_library;
CREATE DATABASE webship_library CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE webship_library;

CREATE TABLE books (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  title VARCHAR(150) NOT NULL,
  author VARCHAR(100) NOT NULL,
  published SMALLINT NOT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB COMMENT='Books of the made-up library';

INSERT INTO books (title, author, published) VALUES
  ('The Lantern Road', 'Mira Osei', 2019),
  ('Salt and Cedar', 'Tomas Erling', 2021),
  ('A Map of Small Rooms', 'Noor Halabi', 2017),
  ('Five Bridges', 'Ines Varga', 2023),
  ('The Clockmaker''s Garden', 'Pavel Ruzic', 2020);
