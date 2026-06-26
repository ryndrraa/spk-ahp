INSERT INTO criteria (id, code, name, type, normalization, unit, description, position) VALUES
  (1, 'C1', 'Harga', 'cost', 'standard', 'Rp', 'Harga beli handphone. Semakin rendah semakin baik.', 1),
  (2, 'C2', 'RAM', 'benefit', 'standard', 'GB', 'Kapasitas RAM untuk kebutuhan multitasking mahasiswa.', 2),
  (3, 'C3', 'Storage', 'benefit', 'standard', 'GB', 'Kapasitas penyimpanan internal.', 3),
  (4, 'C4', 'Prosesor', 'benefit', 'standard', 'skor', 'Skor prosesor sesuai data utama pada Excel.', 4),
  (5, 'C5', 'Kamera', 'benefit', 'standard', 'skor', 'Skor kamera sesuai data utama pada Excel.', 5),
  (6, 'C6', 'Rating', 'benefit', 'standard', 'bintang', 'Rating Shopee sesuai data utama pada Excel.', 6)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  type = VALUES(type),
  normalization = VALUES(normalization),
  unit = VALUES(unit),
  description = VALUES(description),
  position = VALUES(position);

INSERT INTO pairwise_comparisons (criterion_a_id, criterion_b_id, value) VALUES
  (1, 2, 2), (1, 3, 3), (1, 4, 2), (1, 5, 5), (1, 6, 4),
  (2, 3, 2), (2, 4, 0.5), (2, 5, 4), (2, 6, 2),
  (3, 4, 0.33333333), (3, 5, 3), (3, 6, 2),
  (4, 5, 5), (4, 6, 3),
  (5, 6, 0.5)
ON DUPLICATE KEY UPDATE value = VALUES(value);

INSERT INTO alternatives (id, code, name, processor_name, marketplace_url, specification_url, notes) VALUES
  (1, 'A1', 'Redmi 14C', 'MediaTek Helio G81-Ultra', 'https://shopee.co.id/search?keyword=Redmi%2014C%208GB%20256GB', 'https://www.mi.co.id/id/product/redmi-14-c/specs/', 'Harga/rating contoh; cek ulang toko Shopee'),
  (2, 'A2', 'Samsung Galaxy A05s', 'Snapdragon 680', 'https://shopee.co.id/search?keyword=Samsung%20Galaxy%20A05s%206GB%20128GB', 'https://www.samsung.com/id/smartphones/galaxy-a/galaxy-a05s-silver-128gb-sm-a057fzshxid/', 'Harga/rating contoh; cek ulang toko Shopee'),
  (3, 'A3', 'Infinix Hot 50 Pro', 'MediaTek Helio G100', 'https://shopee.co.id/search?keyword=Infinix%20Hot%2050%20Pro%208GB%20256GB', 'https://wap.id.infinixmobility.com/specs/hot-50-pro', 'Harga/rating contoh; cek ulang toko Shopee'),
  (4, 'A4', 'realme C75', 'MediaTek Helio G92 Max', 'https://shopee.co.id/search?keyword=realme%20C75%208GB%20256GB', 'https://www.realme.com/id/realme-c75/specs', 'Harga/rating contoh; cek ulang toko Shopee'),
  (5, 'A5', 'OPPO A60', 'Snapdragon 680', 'https://shopee.co.id/search?keyword=OPPO%20A60%208GB%20256GB', 'https://www.oppo.com/id/', 'Harga/rating contoh; cek ulang toko Shopee'),
  (6, 'A6', 'vivo Y28', 'MediaTek Helio G85', 'https://shopee.co.id/search?keyword=vivo%20Y28%208GB%20256GB', 'https://www.vivo.com/id/products/y28', 'Harga/rating contoh; cek ulang toko Shopee'),
  (7, 'A7', 'POCO C65', 'MediaTek Helio G85', 'https://shopee.co.id/search?keyword=POCO%20C65%208GB%20256GB', 'https://www.po.co/global/', 'Harga/rating contoh; cek ulang toko Shopee'),
  (8, 'A8', 'Samsung Galaxy A06', 'MediaTek Helio G85', 'https://shopee.co.id/search?keyword=Samsung%20Galaxy%20A06%204GB%20128GB', 'https://www.samsung.com/id/smartphones/galaxy-a/galaxy-a06-light-blue-128gb-sm-a065flbgxid/', 'Harga/rating contoh; cek ulang toko Shopee')
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  processor_name = VALUES(processor_name),
  marketplace_url = VALUES(marketplace_url),
  specification_url = VALUES(specification_url),
  notes = VALUES(notes);

INSERT INTO alternative_values (alternative_id, criterion_id, value) VALUES
  (1, 1, 1599000), (1, 2, 8), (1, 3, 256), (1, 4, 6.5), (1, 5, 6.8), (1, 6, 4.8),
  (2, 1, 1899000), (2, 2, 6), (2, 3, 128), (2, 4, 7.0), (2, 5, 7.0), (2, 6, 4.8),
  (3, 1, 2199000), (3, 2, 8), (3, 3, 256), (3, 4, 8.5), (3, 5, 8.0), (3, 6, 4.8),
  (4, 1, 2499000), (4, 2, 8), (4, 3, 256), (4, 4, 7.5), (4, 5, 7.2), (4, 6, 4.8),
  (5, 1, 2499000), (5, 2, 8), (5, 3, 256), (5, 4, 7.0), (5, 5, 7.5), (5, 6, 4.9),
  (6, 1, 2499000), (6, 2, 8), (6, 3, 256), (6, 4, 6.8), (6, 5, 7.5), (6, 6, 4.8),
  (7, 1, 1699000), (7, 2, 8), (7, 3, 256), (7, 4, 6.8), (7, 5, 6.8), (7, 6, 4.8),
  (8, 1, 1599000), (8, 2, 4), (8, 3, 128), (8, 4, 6.8), (8, 5, 7.0), (8, 6, 4.7)
ON DUPLICATE KEY UPDATE value = VALUES(value);
