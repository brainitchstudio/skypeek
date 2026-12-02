ALTER TABLE usage_events
  ADD COLUMN event_id BINARY(16) NULL,
  ADD UNIQUE KEY usage_events_event_id (event_id);

CREATE TABLE usage_ingest_windows (
  window_kind ENUM('minute', 'day') NOT NULL,
  bucket_start DATETIME NOT NULL,
  event_count INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (window_kind, bucket_start)
) ENGINE=InnoDB;
