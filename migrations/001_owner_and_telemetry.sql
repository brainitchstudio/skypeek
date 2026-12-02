CREATE TABLE IF NOT EXISTS owner_security (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  enrolled_once BOOLEAN NOT NULL DEFAULT FALSE,
  recovery_hash BINARY(32) NULL,
  recovery_id CHAR(8) CHARACTER SET ascii COLLATE ascii_bin NULL,
  recovery_until DATETIME(3) NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT owner_security_singleton CHECK (id = 1)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS owner_passkeys (
  credential_id VARCHAR(512) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
  public_key VARBINARY(2048) NOT NULL,
  sign_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
  transports JSON NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  last_used_at DATETIME(3) NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS owner_challenges (
  token_hash BINARY(32) NOT NULL PRIMARY KEY,
  purpose ENUM('register', 'authenticate') NOT NULL,
  challenge VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  expires_at DATETIME(3) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX owner_challenges_expiry (expires_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS owner_audit (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  action VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  occurred_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  detail VARCHAR(255) NULL,
  INDEX owner_audit_time (occurred_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS usage_events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  occurred_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  event_name VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  event_detail VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
  app_version VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  ephemeral_session BINARY(16) NULL,
  INDEX usage_events_time (occurred_at),
  INDEX usage_events_name_time (event_name, occurred_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS usage_daily (
  day DATE NOT NULL,
  event_name VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  event_detail VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT '',
  event_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (day, event_name, event_detail)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS operational_counters (
  hour_start DATETIME NOT NULL,
  source_name VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  outcome VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  request_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
  elapsed_ms_sum BIGINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (hour_start, source_name, outcome)
) ENGINE=InnoDB;
