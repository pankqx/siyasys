DROP TABLE IF EXISTS seats, orders;

CREATE TABLE orders (
  id         uuid        PRIMARY KEY,
  event      bigint      NOT NULL,
  buyer      text        NOT NULL,
  seats      text[]      NOT NULL,
  cents      integer     NOT NULL,
  state      text        NOT NULL DEFAULT 'held' CHECK (state IN ('held', 'paying', 'paid', 'failed')),
  changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX orders_paying ON orders (changed_at) WHERE state = 'paying';

CREATE TABLE seats (
  event      bigint NOT NULL,
  seat       text   NOT NULL,
  state      text   NOT NULL DEFAULT 'free' CHECK (state IN ('free', 'held', 'paying', 'sold')),
  held_by    uuid,          -- the order
  held_until timestamptz,
  PRIMARY KEY (event, seat)
);

-- Event 1: rows A to E, ten seats each.
INSERT INTO seats (event, seat)
SELECT 1, chr(64 + r) || n FROM generate_series(1, 5) r, generate_series(1, 10) n;
