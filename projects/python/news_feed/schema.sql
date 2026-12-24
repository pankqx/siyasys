DROP TABLE IF EXISTS deliveries, posts, follows, users;

CREATE TABLE users (
  id        bigint  PRIMARY KEY,
  followers integer NOT NULL DEFAULT 0,
  star      boolean NOT NULL DEFAULT false   -- once a star, always a star
);

CREATE TABLE follows (
  reader bigint NOT NULL REFERENCES users,
  author bigint NOT NULL REFERENCES users,
  PRIMARY KEY (reader, author)               -- "whom do I follow?"
);
CREATE INDEX follows_by_author ON follows (author, reader);   -- "who follows me?"

CREATE TABLE posts (
  id         bigserial   PRIMARY KEY,
  author     bigint      NOT NULL REFERENCES users,
  body       text        NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX posts_by_author ON posts (author, id DESC);

-- Posts that still have to be put into the feeds of the followers.
CREATE TABLE deliveries (post_id bigint PRIMARY KEY REFERENCES posts);
