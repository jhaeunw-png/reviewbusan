import json
from contextlib import closing
import sqlite3
import time
from pathlib import Path

CACHE_PATH = Path(__file__).resolve().parents[1] / '.cache' / 'diagnosis.sqlite3'


def get_cached(key):
    if not CACHE_PATH.exists():
        return None
    with closing(sqlite3.connect(CACHE_PATH, timeout=10)) as connection, connection:
        connection.execute('CREATE TABLE IF NOT EXISTS answers (key TEXT PRIMARY KEY, expires REAL NOT NULL, payload TEXT NOT NULL)')
        row = connection.execute('SELECT payload FROM answers WHERE key = ? AND expires > ?', (key, time.time())).fetchone()
    return json.loads(row[0]) if row else None


def put_cached(key, payload, ttl):
    CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(CACHE_PATH, timeout=10)) as connection, connection:
        connection.execute('CREATE TABLE IF NOT EXISTS answers (key TEXT PRIMARY KEY, expires REAL NOT NULL, payload TEXT NOT NULL)')
        connection.execute('DELETE FROM answers WHERE expires <= ?', (time.time(),))
        connection.execute('INSERT OR REPLACE INTO answers VALUES (?, ?, ?)',
                           (key, time.time() + ttl, json.dumps(payload, ensure_ascii=False)))
        connection.execute('DELETE FROM answers WHERE key NOT IN (SELECT key FROM answers ORDER BY expires DESC LIMIT 256)')
