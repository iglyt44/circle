import logging
import sqlite3

from sqlalchemy import create_engine, inspect

from app.main import create_database_tables

OLD_SCHEMA = """
CREATE TABLE users (
    id INTEGER PRIMARY KEY,
    username VARCHAR(50) UNIQUE,
    email VARCHAR(255) UNIQUE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE posts (
    id INTEGER PRIMARY KEY, title VARCHAR(200), content TEXT,
    author_id INTEGER, community_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE comments (
    id INTEGER PRIMARY KEY, content TEXT, author_id INTEGER, post_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE notifications (
    id INTEGER PRIMARY KEY,
    recipient_id INTEGER NOT NULL, actor_id INTEGER NOT NULL,
    post_id INTEGER NOT NULL,
    type VARCHAR(20) NOT NULL, message VARCHAR(255) NOT NULL,
    is_read BOOLEAN DEFAULT '0',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_notification_type CHECK (type IN ('comment', 'vote'))
);
INSERT INTO users (username, email) VALUES ('old', 'old@example.com'), ('old2', 'old2@example.com');
INSERT INTO posts (title, content, author_id, community_id) VALUES ('t', 'c', 1, 1);
INSERT INTO notifications (recipient_id, actor_id, post_id, type, message)
VALUES (1, 2, 1, 'comment', 'legacy notification');
"""


def index_names(engine) -> set[str]:
    # SQLAlchemy cannot reflect expression-based indexes, so ask SQLite directly.
    with engine.connect() as connection:
        rows = connection.exec_driver_sql(
            "SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'users'"
        )
        return {name for (name,) in rows}


def make_old_database(tmp_path, extra_sql: str = ""):
    path = tmp_path / "old.db"
    connection = sqlite3.connect(path)
    connection.executescript(OLD_SCHEMA + extra_sql)
    connection.commit()
    connection.close()
    return create_engine(f"sqlite:///{path}")


def test_old_schema_is_upgraded_without_losing_data(tmp_path):
    engine = make_old_database(tmp_path)
    create_database_tables(bind=engine)

    schema = inspect(engine)
    user_columns = {column["name"] for column in schema.get_columns("users")}
    assert {"password_hash", "is_admin"} <= user_columns
    assert "is_deleted" in {column["name"] for column in schema.get_columns("posts")}
    assert "deleted_at" in {column["name"] for column in schema.get_columns("comments")}
    assert {"uq_users_username_lower", "uq_users_email_lower"} <= index_names(engine)

    with engine.connect() as connection:
        rows = connection.exec_driver_sql("SELECT message FROM notifications").fetchall()
        assert rows == [("legacy notification",)]
        # The rebuilt notifications table now accepts the 'follow' type.
        connection.exec_driver_sql(
            "INSERT INTO notifications (recipient_id, actor_id, post_id, type, message) "
            "VALUES (1, 2, NULL, 'follow', 'new follower')"
        )
        assert connection.exec_driver_sql("SELECT COUNT(*) FROM users").scalar() == 2


def test_migration_is_idempotent(tmp_path):
    engine = make_old_database(tmp_path)
    create_database_tables(bind=engine)
    create_database_tables(bind=engine)
    with engine.connect() as connection:
        assert connection.exec_driver_sql("SELECT COUNT(*) FROM notifications").scalar() == 1


def test_existing_case_duplicates_warn_instead_of_crashing(tmp_path, caplog):
    engine = make_old_database(
        tmp_path,
        "INSERT INTO users (username, email) VALUES "
        "('Dup', 'dup1@example.com'), ('dup', 'dup2@example.com');",
    )
    with caplog.at_level(logging.WARNING, logger="circle"):
        create_database_tables(bind=engine)

    assert "differ only by letter case" in caplog.text
    names = index_names(engine)
    assert "uq_users_username_lower" not in names
    # The email index has no conflicts, so it is still created.
    assert "uq_users_email_lower" in names
