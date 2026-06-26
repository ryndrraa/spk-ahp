CREATE TABLE IF NOT EXISTS criteria (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  type ENUM('cost', 'benefit') NOT NULL DEFAULT 'benefit',
  normalization ENUM('standard', 'direct') NOT NULL DEFAULT 'standard',
  unit VARCHAR(30) NOT NULL DEFAULT '',
  description VARCHAR(255) NOT NULL DEFAULT '',
  position INT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS alternatives (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  processor_name VARCHAR(100) NOT NULL DEFAULT '',
  marketplace_url VARCHAR(500) NOT NULL DEFAULT '',
  specification_url VARCHAR(500) NOT NULL DEFAULT '',
  notes VARCHAR(255) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS pairwise_comparisons (
  criterion_a_id INT UNSIGNED NOT NULL,
  criterion_b_id INT UNSIGNED NOT NULL,
  value DECIMAL(14, 8) NOT NULL,
  PRIMARY KEY (criterion_a_id, criterion_b_id),
  CONSTRAINT fk_pairwise_a FOREIGN KEY (criterion_a_id) REFERENCES criteria(id) ON DELETE CASCADE,
  CONSTRAINT fk_pairwise_b FOREIGN KEY (criterion_b_id) REFERENCES criteria(id) ON DELETE CASCADE,
  CONSTRAINT chk_pairwise_order CHECK (criterion_a_id < criterion_b_id),
  CONSTRAINT chk_pairwise_value CHECK (value > 0)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS alternative_values (
  alternative_id INT UNSIGNED NOT NULL,
  criterion_id INT UNSIGNED NOT NULL,
  value DECIMAL(18, 6) NOT NULL DEFAULT 0,
  PRIMARY KEY (alternative_id, criterion_id),
  CONSTRAINT fk_value_alternative FOREIGN KEY (alternative_id) REFERENCES alternatives(id) ON DELETE CASCADE,
  CONSTRAINT fk_value_criterion FOREIGN KEY (criterion_id) REFERENCES criteria(id) ON DELETE CASCADE
) ENGINE=InnoDB;
