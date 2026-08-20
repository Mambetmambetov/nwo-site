-- Одна строка на человека, а не на событие: так таблица сразу читается глазами
-- и выгружается в Excel без сборки. Прогресс дописывается в ту же строку.
CREATE TABLE IF NOT EXISTS visits (
  sid           TEXT PRIMARY KEY,      -- случайный id визита, генерится в браузере
  first_ts      INTEGER NOT NULL,      -- когда открыл (мс, серверное время)
  last_ts       INTEGER NOT NULL,      -- последнее действие
  started       INTEGER DEFAULT 0,     -- нажал «Начать разбор»
  max_step      INTEGER DEFAULT 0,     -- до какого вопроса дошёл
  completed     INTEGER DEFAULT 0,     -- увидел разбор
  clicked       INTEGER DEFAULT 0,     -- нажал кнопку WhatsApp
  owner         TEXT,                  -- кому из фаундеров ушёл лид
  segment       TEXT,
  verdict       TEXT,
  branch        TEXT,                  -- отрасль
  role          TEXT,
  size          TEXT,
  turnover      TEXT,
  pains         TEXT,                  -- что болит, через запятую
  without_you   TEXT,                  -- что будет без владельца
  spent         TEXT,                  -- на что уже тратили
  budget        TEXT,
  utm_source    TEXT,
  utm_medium    TEXT,
  utm_campaign  TEXT,
  utm_content   TEXT,
  device        TEXT,                  -- mobile | desktop
  country       TEXT
);
CREATE INDEX IF NOT EXISTS idx_visits_first_ts ON visits(first_ts);
CREATE INDEX IF NOT EXISTS idx_visits_owner    ON visits(owner);
