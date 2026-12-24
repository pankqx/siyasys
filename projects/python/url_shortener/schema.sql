DROP TABLE IF EXISTS links, clicks, reader;
DROP SEQUENCE IF EXISTS link_numbers;

CREATE TABLE links (
  code       varchar(32) PRIMARY KEY,
  url        text        NOT NULL,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Each server takes 1,000 numbers at a time.
CREATE SEQUENCE link_numbers INCREMENT 1000;

-- One row for each link and minute, not one row for each click.
CREATE TABLE clicks (
  code   varchar(32) NOT NULL,
  minute timestamptz NOT NULL,
  total  bigint      NOT NULL,
  PRIMARY KEY (code, minute)
);

-- How far the counting program has read. Always exactly one row.
CREATE TABLE reader (last_id text NOT NULL);
INSERT INTO reader VALUES ('0-0');
