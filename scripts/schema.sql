-- Product Inventory Tracker Database Schema
-- PostgreSQL 18.x

-- Drop table if exists (for development reset)
DROP TABLE IF EXISTS products CASCADE;

-- Create products table
CREATE TABLE products (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    sku VARCHAR(50) UNIQUE NOT NULL,
    description TEXT,
    category VARCHAR(100) NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    price DECIMAL(10, 2) NOT NULL CHECK (price >= 0),
    version INTEGER NOT NULL DEFAULT 1,  -- For optimistic locking
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Index for category filtering and reporting
CREATE INDEX idx_products_category ON products(category);

-- Index for SKU lookups
CREATE INDEX idx_products_sku ON products(sku);

-- Index for pagination performance
CREATE INDEX idx_products_created_at ON products(created_at DESC);

-- Function to auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Trigger to auto-update updated_at on row update
CREATE TRIGGER update_products_updated_at
    BEFORE UPDATE ON products
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Sample seed data
INSERT INTO products (name, sku, description, category, quantity, price) VALUES
-- Electronics
('MacBook Pro 14"', 'ELEC-001', 'Apple M3 Pro chip, 18GB RAM, 512GB SSD', 'Electronics', 25, 1999.99),
('iPhone 15 Pro', 'ELEC-002', 'A17 Pro chip, 256GB, Natural Titanium', 'Electronics', 50, 1099.00),
('Sony WH-1000XM5', 'ELEC-003', 'Wireless Noise Cancelling Headphones', 'Electronics', 100, 349.99),
('Samsung 65" OLED TV', 'ELEC-004', '4K Smart TV with AI Upscaling', 'Electronics', 15, 2499.00),
('iPad Air M2', 'ELEC-005', '11-inch, 256GB, Space Gray', 'Electronics', 40, 749.00),
('Dell XPS 15', 'ELEC-006', 'Intel Core i7, 16GB RAM, 512GB SSD', 'Electronics', 30, 1599.99),
('AirPods Pro 2', 'ELEC-007', 'Active Noise Cancellation, USB-C', 'Electronics', 75, 249.00),

-- Clothing
('Nike Air Max 90', 'CLTH-001', 'Classic sneakers, Multiple sizes', 'Clothing', 200, 129.99),
('Levi''s 501 Jeans', 'CLTH-002', 'Original fit, Dark wash', 'Clothing', 150, 89.50),
('North Face Puffer Jacket', 'CLTH-003', 'Thermoball Eco, Black', 'Clothing', 60, 229.00),
('Ralph Lauren Polo Shirt', 'CLTH-004', 'Classic fit, Navy Blue', 'Clothing', 120, 98.00),
('Adidas Ultraboost 22', 'CLTH-005', 'Running shoes, Cloud white', 'Clothing', 80, 189.99),
('Calvin Klein T-Shirt Pack', 'CLTH-006', '3-pack, Cotton, White', 'Clothing', 300, 45.00),

-- Food & Beverages
('Organic Coffee Beans', 'FOOD-001', 'Single origin, 1kg bag', 'Food & Beverages', 500, 24.99),
('Premium Green Tea', 'FOOD-002', 'Japanese Matcha, 100g tin', 'Food & Beverages', 250, 34.99),
('Dark Chocolate Bar', 'FOOD-003', '85% Cacao, Organic', 'Food & Beverages', 400, 8.99),
('Olive Oil Extra Virgin', 'FOOD-004', 'Cold pressed, 750ml', 'Food & Beverages', 180, 19.99),
('Manuka Honey', 'FOOD-005', 'UMF 15+, 250g', 'Food & Beverages', 100, 89.00),

-- Home & Garden
('Dyson V15 Vacuum', 'HOME-001', 'Cordless, Laser detect technology', 'Home & Garden', 35, 749.99),
('Philips Hue Starter Kit', 'HOME-002', '4 smart bulbs with bridge', 'Home & Garden', 90, 199.99),
('KitchenAid Stand Mixer', 'HOME-003', 'Artisan Series, 5-Quart', 'Home & Garden', 45, 449.99),
('Nest Learning Thermostat', 'HOME-004', '3rd Gen, Stainless Steel', 'Home & Garden', 55, 249.00),
('Weber Gas Grill', 'HOME-005', 'Spirit II E-310, 3 burners', 'Home & Garden', 20, 549.00),
('Roomba i7+ Robot Vacuum', 'HOME-006', 'Self-emptying, Smart mapping', 'Home & Garden', 40, 799.00),

-- Sports & Outdoors
('Trek Mountain Bike', 'SPRT-001', 'Marlin 7, 29" wheels', 'Sports & Outdoors', 12, 1299.00),
('Yoga Mat Premium', 'SPRT-002', 'Non-slip, 6mm thick', 'Sports & Outdoors', 200, 49.99),
('Camping Tent 4-Person', 'SPRT-003', 'Waterproof, Quick setup', 'Sports & Outdoors', 65, 189.99),
('Fitbit Charge 6', 'SPRT-004', 'Fitness tracker with GPS', 'Sports & Outdoors', 110, 159.95),
('Wilson Tennis Racket', 'SPRT-005', 'Pro Staff RF97, Unstrung', 'Sports & Outdoors', 30, 269.00),
('Yeti Cooler 45', 'SPRT-006', 'Tundra, Bear-resistant', 'Sports & Outdoors', 25, 349.99);

-- Verify seed data
SELECT 
    category, 
    COUNT(*) as product_count, 
    SUM(quantity) as total_quantity,
    ROUND(SUM(quantity * price)::numeric, 2) as total_value
FROM products 
GROUP BY category 
ORDER BY total_value DESC;
