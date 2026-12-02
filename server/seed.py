"""
Seed demo data for Prep OS.
Only inserts when the problems table is empty (unless --force is used).

Usage (from server/):
    python seed.py                      # seed the default DB if empty
    python seed.py --db demo_test.db    # seed a separate test DB
"""
import argparse
from datetime import date, timedelta

import db


def day(offset):
    return (date.today() + timedelta(days=offset)).isoformat()


# (title, platform, topic, subtopic, difficulty, minutes, status,
#  attempts, confidence, hints, mistake_type, days_ago)
PROBLEMS = [
    ("Two Sum", "LeetCode", "Arrays", "Hash Map", "Easy", 12, "Solved", 1, 5, 0, None, 0),
    ("Best Time to Buy and Sell Stock", "LeetCode", "Arrays", "Sliding Window", "Easy", 15, "Solved", 1, 4, 0, None, 1),
    ("Product of Array Except Self", "LeetCode", "Arrays", "Prefix Sum", "Medium", 32, "Solved", 2, 3, 1, "Edge Case", 2),
    ("Valid Palindrome", "LeetCode", "Strings", "Two Pointer", "Easy", 10, "Solved", 1, 5, 0, None, 3),
    ("Longest Substring Without Repeating", "LeetCode", "Strings", "Sliding Window", "Medium", 40, "Attempted", 2, 2, 2, "Logic / Conceptual", 5),
    ("Group Anagrams", "LeetCode", "Strings", "Hash Map", "Medium", 28, "Solved", 1, 4, 0, None, 6),
    ("Number of Islands", "LeetCode", "Graphs", "BFS / DFS", "Medium", 45, "Attempted", 2, 2, 1, "Off-by-one", 8),
   ("Course Schedule", "LeetCode", "Graphs", "Topological Sort", "Medium", 50, "Review Needed", 1, 2, 2, "Logic / Conceptual", 10),
    ("Clone Graph", "LeetCode", "Graphs", "BFS / DFS", "Medium", 38, "Solved", 1, 3, 1, None, 12),
    ("Kth Largest Element in an Array", "LeetCode", "Heap / Priority Queue", "Top K", "Medium", 25, "Solved", 1, 4, 0, None, 14),
    ("Merge k Sorted Lists", "LeetCode", "Heap / Priority Queue", "K-way Merge", "Hard", 55, "Attempted", 3, 2, 3, "Time Limit Exceeded", 16),
    ("Watermelon", "Codeforces", "Arrays", "Math", "Easy", 8, "Solved", 1, 5, 0, None, 18),
    ("Theatre Square", "Codeforces", "Arrays", "Math", "Easy", 14, "Solved", 1, 4, 0, "Syntax", 20),
    ("Word Break", "LeetCode", "Strings", "DP", "Medium", 48, "Review Needed", 2, 2, 2, "Misread Spec", 22),
    ("Rotate Array", "LeetCode", "Arrays", "Two Pointer", "Medium", 22, "Solved", 1, 4, 0, None, 25),
]

# (problem index, due offset in days, stage, completed, outcome)
# Offsets: negative = past, 0 = due today, positive = upcoming
REVISIONS = [
    # Completed history
    (4, -9, 0, 1, "struggled"),
    (6, -6, 0, 1, "success"),
    (7, -5, 0, 1, "struggled"),
    (10, -4, 0, 1, "success"),
    (10, -1, 1, 1, "struggled"),
    # Due now (today or overdue)
    (4, 0, 0, 0, None),
    (7, 0, 0, 0, None),
    (13, -2, 0, 0, None),
    # Upcoming
    (6, 1, 1, 0, None),
    (10, 1, 0, 0, None),
    (2, 3, 1, 0, None),
    (8, 6, 2, 0, None),
    (14, 12, 3, 0, None),
]


def seed(force=False):
    conn = db.get_connection()
    cur = conn.cursor()
    cur.execute("SELECT COUNT(*) FROM problems")
    if cur.fetchone()[0] > 0 and not force:
        print("problems table already has data, skipping seed.")
        conn.close()
        return False

    ids = []
    for (title, platform, topic, sub, diff, mins, status, attempts,
         conf, hints, mistake, days_ago) in PROBLEMS:
        cur.execute(
            """INSERT INTO problems
               (title, platform, topic, subtopic, difficulty, time_taken_min,
                status, attempts, confidence, hints_used, mistake_type, date_logged)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""",
            (title, platform, topic, sub, diff, mins, status, attempts,
             conf, hints, mistake, day(-days_ago)),
        )
        ids.append(cur.lastrowid)

    for idx, offset, stage, completed, outcome in REVISIONS:
        completed_at = f"{day(offset)}T10:00:00" if completed else None
        cur.execute(
            """INSERT INTO revisions
               (problem_id, due_date, interval_stage, completed, completed_at, outcome)
               VALUES (?,?,?,?,?,?)""",
            (ids[idx], day(offset), stage, completed, completed_at, outcome),
        )

    conn.commit()
    conn.close()
    print(f"Seeded {len(PROBLEMS)} problems and {len(REVISIONS)} revisions.")
    return True


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--db", help="path to a separate SQLite file (for testing)")
    parser.add_argument("--force", action="store_true", help="seed even if data exists")
    args = parser.parse_args()
    if args.db:
        db.DB_PATH = args.db
    db.init_db()
    seed(force=args.force)