DROP TABLE IF EXISTS messages, rooms;

CREATE TABLE rooms (
  room     text   PRIMARY KEY,
  last_seq bigint NOT NULL DEFAULT 0
);

CREATE TABLE messages (
  room      text        NOT NULL,
  seq       bigint      NOT NULL,   -- 1, 2, 3 ... inside each room
  client_id text        NOT NULL,   -- chosen by the sender's device
  sender    text        NOT NULL,
  body      text        NOT NULL,
  sent_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (room, seq),
  UNIQUE (room, client_id)
);
