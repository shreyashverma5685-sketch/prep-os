import sqlite3
import pytest
from datetime import datetime, timedelta
import db

def test_revision_auto_scheduling(client):
    # Solved with high confidence -> no revision scheduled
    client.post("/problems", json={
        "title": "Easy Problem",
        "topic": "Arrays",
        "difficulty": "Easy",
        "time_taken_min": 10,
        "status": "Solved",
        "confidence": 5,
        "mistake_type": "None"
    })

    conn = db.get_connection()
    c = conn.cursor()
    c.execute("SELECT COUNT(*) FROM revisions")
    count_before = c.fetchone()[0]
    conn.close()
    assert count_before == 0

    # Low confidence -> auto revision scheduled in database
    client.post("/problems", json={
        "title": "Hard Problem",
        "topic": "DP",
        "difficulty": "Hard",
        "time_taken_min": 40,
        "status": "Attempted",
        "confidence": 2,
        "mistake_type": "Logic error"
    })

    conn = db.get_connection()
    c = conn.cursor()
    c.execute("SELECT COUNT(*) FROM revisions")
    count_after = c.fetchone()[0]
    conn.close()
    assert count_after == 1

def test_complete_revision_outcomes(client):
    # Create problem that triggers auto-revision
    res_prob = client.post("/problems", json={
        "title": "LRU Cache",
        "topic": "Design",
        "difficulty": "Hard",
        "time_taken_min": 60,
        "status": "Attempted",
        "confidence": 1
    })

    # Set due_date = today for testing due revisions
    today_str = datetime.now().strftime('%Y-%m-%d')
    conn = db.get_connection()
    c = conn.cursor()
    c.execute("UPDATE revisions SET due_date = ?", (today_str,))
    conn.commit()
    conn.close()

    res_due = client.get("/revisions/due")
    due_list = res_due.json()["revisions_due"]
    assert len(due_list) == 1
    rev = due_list[0]
    rev_id = rev["revision_id"]

    # Test completing revision with outcome="success"
    res_comp_success = client.post(f"/revisions/{rev_id}/complete?outcome=success")
    assert res_comp_success.status_code == 200
    data = res_comp_success.json()
    assert data["outcome"] == "success"
    assert data["next_revision_scheduled"]["interval_stage"] == 1  # stage 1 (3 days)

    # Update next revision's due_date to today for testing outcome="struggled"
    new_rev_id = data["next_revision_scheduled"]["id"]
    conn = db.get_connection()
    c = conn.cursor()
    c.execute("UPDATE revisions SET due_date = ? WHERE id = ?", (today_str, new_rev_id))
    conn.commit()
    conn.close()

    res_comp_struggled = client.post(f"/revisions/{new_rev_id}/complete?outcome=struggled")
    assert res_comp_struggled.status_code == 200
    data2 = res_comp_struggled.json()
    assert data2["outcome"] == "struggled"
    assert data2["next_revision_scheduled"]["interval_stage"] == 0  # reset to stage 0 (1 day)

def test_generate_daily_plan(client):
    # Log problem
    client.post("/problems", json={
        "title": "Kth Largest Element",
        "topic": "Heaps",
        "difficulty": "Medium",
        "time_taken_min": 25,
        "status": "Attempted",
        "confidence": 2
    })

    res_plan = client.get("/plan")
    assert res_plan.status_code == 200
    plan = res_plan.json()
    assert "date" in plan
    assert plan["todays_focus"]["primary_weak_topic"] == "Heaps"
    assert len(plan["recommended_action_plan"]) > 0


def test_revisions_migration_idempotent_from_old_schema(tmp_path):
    legacy_db = str(tmp_path / "legacy_prep_os.db")
    conn = sqlite3.connect(legacy_db)
    cursor = conn.cursor()
    cursor.execute("""
        CREATE TABLE problems (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT,
            platform TEXT,
            topic TEXT NOT NULL,
            subtopic TEXT,
            difficulty TEXT NOT NULL,
            time_taken_min INTEGER NOT NULL,
            status TEXT NOT NULL,
            attempts INTEGER DEFAULT 1,
            confidence INTEGER,
            hints_used INTEGER DEFAULT 0,
            mistake_type TEXT,
            date_logged TEXT DEFAULT CURRENT_DATE
        )
    """)
    cursor.execute("""
        CREATE TABLE revisions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            problem_id INTEGER NOT NULL,
            due_date TEXT NOT NULL,
            interval_stage INTEGER DEFAULT 0,
            completed INTEGER DEFAULT 0,
            FOREIGN KEY (problem_id) REFERENCES problems (id)
        )
    """)
    cursor.execute(
        "INSERT INTO problems (title, topic, difficulty, time_taken_min, status) VALUES (?, ?, ?, ?, ?)",
        ("Legacy Problem", "Arrays", "Easy", 15, "Attempted")
    )
    prob_id = cursor.lastrowid
    cursor.execute(
        "INSERT INTO revisions (problem_id, due_date, interval_stage, completed) VALUES (?, ?, ?, 1)",
        (prob_id, "2026-01-01", 0)
    )
    conn.commit()
    conn.close()

    original_db_path = db.DB_PATH
    try:
        db.DB_PATH = legacy_db
        # Run init_db twice to verify idempotency
        db.init_db()
        db.init_db()

        conn = db.get_connection()
        c = conn.cursor()
        c.execute("PRAGMA table_info(revisions)")
        cols = {row[1] for row in c.fetchall()}
        assert "completed_at" in cols
        assert "outcome" in cols

        c.execute("SELECT completed, completed_at, outcome FROM revisions WHERE problem_id = ?", (prob_id,))
        rev_row = c.fetchone()
        assert rev_row["completed"] == 1
        assert rev_row["completed_at"] is None
        assert rev_row["outcome"] is None
        conn.close()
    finally:
        db.DB_PATH = original_db_path


def test_complete_revision_records_outcome_and_completed_at(client):
    res_prob = client.post("/problems", json={
        "title": "Merge Intervals",
        "topic": "Arrays",
        "subtopic": "Intervals",
        "difficulty": "Medium",
        "time_taken_min": 30,
        "status": "Attempted",
        "confidence": 2
    })
    prob_id = res_prob.json()["id"]
    today_str = datetime.now().strftime('%Y-%m-%d')

    conn = db.get_connection()
    c = conn.cursor()
    c.execute("SELECT id FROM revisions WHERE problem_id = ?", (prob_id,))
    rev1_id = c.fetchone()["id"]
    conn.close()

    res_success = client.post(f"/revisions/{rev1_id}/complete?outcome=success")
    assert res_success.status_code == 200
    rev2_id = res_success.json()["next_revision_scheduled"]["id"]

    res_struggled = client.post(f"/revisions/{rev2_id}/complete?outcome=struggled")
    assert res_struggled.status_code == 200

    conn = db.get_connection()
    c = conn.cursor()
    c.execute("SELECT completed, completed_at, outcome FROM revisions WHERE id = ?", (rev1_id,))
    r1 = c.fetchone()
    assert r1["completed"] == 1
    assert r1["outcome"] == "success"
    assert r1["completed_at"].startswith(today_str)

    c.execute("SELECT completed, completed_at, outcome FROM revisions WHERE id = ?", (rev2_id,))
    r2 = c.fetchone()
    assert r2["completed"] == 1
    assert r2["outcome"] == "struggled"
    assert r2["completed_at"].startswith(today_str)
    conn.close()


def test_upcoming_and_history_endpoints(client):
    today = datetime.now().date()
    today_str = today.strftime('%Y-%m-%d')
    tomorrow_str = (today + timedelta(days=1)).strftime('%Y-%m-%d')
    five_days_str = (today + timedelta(days=5)).strftime('%Y-%m-%d')
    fourteen_days_str = (today + timedelta(days=14)).strftime('%Y-%m-%d')

    p1 = client.post("/problems", json={
        "title": "Binary Search",
        "topic": "Binary Search",
        "subtopic": "Lower Bound",
        "difficulty": "Easy",
        "time_taken_min": 15,
        "status": "Solved",
        "confidence": 5
    }).json()["id"]

    p2 = client.post("/problems", json={
        "title": "Course Schedule",
        "topic": "Graphs",
        "subtopic": "Topological Sort",
        "difficulty": "Medium",
        "time_taken_min": 35,
        "status": "Solved",
        "confidence": 5
    }).json()["id"]

    conn = db.get_connection()
    c = conn.cursor()
    # Due today (should NOT appear in upcoming)
    c.execute("INSERT INTO revisions (problem_id, due_date, interval_stage, completed) VALUES (?, ?, 0, 0)", (p1, today_str))
    # Upcoming: 14 days, 1 day, 5 days (intentionally out of order)
    c.execute("INSERT INTO revisions (problem_id, due_date, interval_stage, completed) VALUES (?, ?, 3, 0)", (p2, fourteen_days_str))
    c.execute("INSERT INTO revisions (problem_id, due_date, interval_stage, completed) VALUES (?, ?, 0, 0)", (p1, tomorrow_str))
    c.execute("INSERT INTO revisions (problem_id, due_date, interval_stage, completed) VALUES (?, ?, 2, 0)", (p2, five_days_str))
    # Legacy completed row (NULL completed_at and outcome)
    c.execute("INSERT INTO revisions (problem_id, due_date, interval_stage, completed) VALUES (?, ?, 0, 1)", (p1, "2026-01-10"))
    # Newer completed rows
    c.execute(
        "INSERT INTO revisions (problem_id, due_date, interval_stage, completed, completed_at, outcome) VALUES (?, ?, 1, 1, ?, ?)",
        (p1, "2026-02-01", "2026-02-01T10:00:00", "struggled")
    )
    c.execute(
        "INSERT INTO revisions (problem_id, due_date, interval_stage, completed, completed_at, outcome) VALUES (?, ?, 2, 1, ?, ?)",
        (p2, "2026-02-05", "2026-02-05T12:00:00", "success")
    )
    conn.commit()
    conn.close()

    res_up = client.get("/revisions/upcoming")
    assert res_up.status_code == 200
    upcoming = res_up.json()["upcoming_revisions"]
    assert len(upcoming) == 3
    assert [u["days_until"] for u in upcoming] == [1, 5, 14]
    assert upcoming[0]["title"] == "Binary Search"
    assert upcoming[0]["topic"] == "Binary Search"
    assert upcoming[0]["subtopic"] == "Lower Bound"
    assert upcoming[0]["difficulty"] == "Easy"
    assert upcoming[0]["interval_stage"] == 0
    assert upcoming[0]["due_date"] == tomorrow_str

    res_hist = client.get("/revisions/history")
    assert res_hist.status_code == 200
    history = res_hist.json()["revision_history"]
    assert len(history) == 3
    # Newest first, legacy null row last
    assert history[0]["outcome"] == "success"
    assert history[0]["completed_at"] == "2026-02-05T12:00:00"
    assert history[0]["title"] == "Course Schedule"
    assert history[1]["outcome"] == "struggled"
    assert history[2]["completed_at"] is None
    assert history[2]["outcome"] is None


def test_plan_reason_pluralization(client):
    client.post("/problems", json={
        "title": "Single Mistake Problem",
        "topic": "Tries",
        "difficulty": "Medium",
        "time_taken_min": 25,
        "status": "Attempted",
        "confidence": 2,
        "mistake_type": "Edge Case"
    })

    res_one = client.get("/plan")
    assert res_one.status_code == 200
    assert "1 logged mistake requiring review" in res_one.json()["todays_focus"]["reason"]

    client.post("/problems", json={
        "title": "Second Mistake Problem",
        "topic": "Tries",
        "difficulty": "Medium",
        "time_taken_min": 25,
        "status": "Attempted",
        "confidence": 2,
        "mistake_type": "Logic / Conceptual"
    })

    res_two = client.get("/plan")
    assert res_two.status_code == 200
    assert "2 logged mistakes requiring review" in res_two.json()["todays_focus"]["reason"]
