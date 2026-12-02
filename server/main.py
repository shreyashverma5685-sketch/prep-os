import os
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from datetime import datetime, timedelta
from typing import Literal
from db import get_connection, init_db
from seed import seed
from models import ProblemCreate, Problem
from recommender import (
    calculate_2factor_topic_score,
    calculate_2factor_problem_score,
    calculate_5factor_topic_score,
    calculate_5factor_problem_score
)
from scheduler import (
    auto_schedule_problem_if_needed,
    schedule_revision,
    get_due_revisions,
    get_upcoming_revisions,
    get_revision_history,
    complete_revision
)

app = FastAPI()

origins = [
    o.strip().rstrip("/")
    for o in os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    ).split(",")
    if o.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

init_db()

if os.getenv("SEED_DEMO") == "1":
    seed()


@app.post("/problems", response_model=Problem)
def create_problem(problem: ProblemCreate):
    conn = get_connection()
    cursor = conn.cursor()

    cursor.execute("""
        INSERT INTO problems
            (title, platform, topic, subtopic, difficulty,
             time_taken_min, status, attempts, confidence,
             hints_used, mistake_type)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        problem.title, problem.platform, problem.topic, problem.subtopic,
        problem.difficulty, problem.time_taken_min, problem.status,
        problem.attempts, problem.confidence, problem.hints_used,
        problem.mistake_type
    ))
    conn.commit()

    new_id = cursor.lastrowid
    cursor.execute("SELECT * FROM problems WHERE id = ?", (new_id,))
    row = cursor.fetchone()
    conn.close()

    prob_dict = dict(row)
    # Auto-schedule spaced repetition revision if problem needs practice
    auto_schedule_problem_if_needed(new_id, prob_dict)

    return prob_dict


@app.get("/problems", response_model=list[Problem])
def list_problems():
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM problems ORDER BY id DESC")
    rows = cursor.fetchall()
    conn.close()

    return [dict(row) for row in rows]


@app.delete("/problems/{problem_id}")
def delete_problem(problem_id: int):
    conn = get_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("SELECT id FROM problems WHERE id = ?", (problem_id,))
        if not cursor.fetchone():
            raise HTTPException(status_code=404, detail=f"Problem #{problem_id} not found")

        cursor.execute("DELETE FROM revisions WHERE problem_id = ?", (problem_id,))
        revisions_deleted = cursor.rowcount
        cursor.execute("DELETE FROM problems WHERE id = ?", (problem_id,))
        conn.commit()
    except HTTPException:
        conn.rollback()
        raise
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()

    return {
        "deleted": True,
        "problem_id": problem_id,
        "revisions_deleted": revisions_deleted
    }


@app.get("/stats/summary")
def get_stats_summary():
    conn = get_connection()
    cursor = conn.cursor()

    cursor.execute("SELECT COUNT(*) FROM problems")
    total_problems = cursor.fetchone()[0]

    cursor.execute("SELECT difficulty, COUNT(*) FROM problems GROUP BY difficulty")
    diff_rows = cursor.fetchall()
    difficulty_breakdown = {"Easy": 0, "Medium": 0, "Hard": 0}
    for row in diff_rows:
        if row[0] in difficulty_breakdown:
            difficulty_breakdown[row[0]] = row[1]

    cursor.execute("SELECT topic, COUNT(*) FROM problems GROUP BY topic ORDER BY COUNT(*) DESC")
    topic_rows = cursor.fetchall()
    topic_breakdown = {row[0]: row[1] for row in topic_rows}

    cursor.execute("SELECT AVG(confidence) FROM problems WHERE confidence IS NOT NULL")
    avg_conf_row = cursor.fetchone()[0]
    avg_confidence = round(avg_conf_row, 2) if avg_conf_row is not None else 0.0

    cursor.execute("SELECT AVG(time_taken_min) FROM problems")
    avg_time_row = cursor.fetchone()[0]
    avg_time_min = round(avg_time_row, 1) if avg_time_row is not None else 0.0

    cursor.execute("SELECT status, COUNT(*) FROM problems GROUP BY status")
    status_rows = cursor.fetchall()
    status_breakdown = {row[0]: row[1] for row in status_rows}

    conn.close()

    return {
        "total_problems": total_problems,
        "difficulty_breakdown": difficulty_breakdown,
        "topic_breakdown": topic_breakdown,
        "avg_confidence": avg_confidence,
        "avg_time_min": avg_time_min,
        "status_breakdown": status_breakdown
    }


@app.get("/stats/consistency")
def get_consistency_metrics():
    conn = get_connection()
    cursor = conn.cursor()

    cursor.execute("SELECT DISTINCT date_logged FROM problems WHERE date_logged IS NOT NULL ORDER BY date_logged ASC")
    dates = [r[0] for r in cursor.fetchall()]

    total_active_days = len(dates)
    current_streak = 0
    longest_streak = 0

    if dates:
        parsed_dates = []
        for d_str in dates:
            try:
                parsed_dates.append(datetime.strptime(str(d_str).split('T')[0].split(' ')[0], '%Y-%m-%d').date())
            except Exception:
                pass

        parsed_dates = sorted(list(set(parsed_dates)))

        if parsed_dates:
            temp_streak = 1
            max_s = 1
            for i in range(1, len(parsed_dates)):
                if parsed_dates[i] == parsed_dates[i-1] + timedelta(days=1):
                    temp_streak += 1
                elif parsed_dates[i] > parsed_dates[i-1] + timedelta(days=1):
                    temp_streak = 1
                max_s = max(max_s, temp_streak)
            longest_streak = max_s

            today = datetime.now().date()
            yesterday = today - timedelta(days=1)

            if parsed_dates[-1] in (today, yesterday):
                curr = 1
                idx = len(parsed_dates) - 1
                while idx > 0 and parsed_dates[idx] == parsed_dates[idx-1] + timedelta(days=1):
                    curr += 1
                    idx -= 1
                current_streak = curr
            else:
                current_streak = 0

    now_date = datetime.now().date()
    seven_days_ago = (now_date - timedelta(days=7)).strftime('%Y-%m-%d')
    fourteen_days_ago = (now_date - timedelta(days=14)).strftime('%Y-%m-%d')

    cursor.execute("SELECT COUNT(*) FROM problems WHERE date_logged >= ?", (seven_days_ago,))
    last_7_days_count = cursor.fetchone()[0]

    cursor.execute("SELECT COUNT(*) FROM problems WHERE date_logged >= ? AND date_logged < ?", (fourteen_days_ago, seven_days_ago))
    prev_7_days_count = cursor.fetchone()[0]

    conn.close()

    return {
        "current_streak": current_streak,
        "longest_streak": longest_streak,
        "total_active_days": total_active_days,
        "last_7_days_count": last_7_days_count,
        "prev_7_days_count": prev_7_days_count,
        "velocity_trend": "up" if last_7_days_count >= prev_7_days_count else "down"
    }


@app.get("/stats/mistakes")
def get_mistake_stats():
    conn = get_connection()
    cursor = conn.cursor()

    cursor.execute("""
        SELECT mistake_type, COUNT(*) as count 
        FROM problems 
        WHERE mistake_type IS NOT NULL AND mistake_type != '' AND mistake_type != 'None'
        GROUP BY mistake_type 
        ORDER BY count DESC
    """)
    mistake_rows = cursor.fetchall()
    mistake_distribution = {row[0]: row[1] for row in mistake_rows}

    total_mistakes_logged = sum(mistake_distribution.values())
    top_mistake_reason = mistake_rows[0][0] if mistake_rows else "None"

    cursor.execute("""
        SELECT topic, COUNT(*) as total, AVG(confidence) as avg_conf,
               SUM(CASE WHEN mistake_type IS NOT NULL AND mistake_type != '' AND mistake_type != 'None' THEN 1 ELSE 0 END) as mistake_count
        FROM problems
        GROUP BY topic
        ORDER BY (avg_conf IS NULL) ASC, avg_conf ASC, mistake_count DESC
    """)
    topic_rows = cursor.fetchall()

    weak_topics = []
    for r in topic_rows:
        weak_topics.append({
            "topic": r[0],
            "total_problems": r[1],
            "avg_confidence": round(r[2], 2) if r[2] is not None else 0.0,
            "mistake_count": r[3]
        })

    conn.close()

    return {
        "mistake_distribution": mistake_distribution,
        "total_mistakes_logged": total_mistakes_logged,
        "top_mistake_reason": top_mistake_reason,
        "weak_topics": weak_topics
    }


@app.get("/stats/weakness-2factor")
def get_two_factor_weakness():
    conn = get_connection()
    cursor = conn.cursor()

    cursor.execute("""
        SELECT topic, COUNT(*) as total, AVG(confidence) as avg_conf,
               SUM(CASE WHEN mistake_type IS NOT NULL AND mistake_type != '' AND mistake_type != 'None' THEN 1 ELSE 0 END) as mistake_count
        FROM problems
        GROUP BY topic
    """)
    rows = cursor.fetchall()
    conn.close()

    topic_scores = []
    for r in rows:
        topic_name = r[0]
        total = r[1]
        avg_conf = r[2]
        mistake_cnt = r[3]

        score = calculate_2factor_topic_score(avg_conf, mistake_cnt, total)
        topic_scores.append({
            "topic": topic_name,
            "total_problems": total,
            "avg_confidence": round(avg_conf, 2) if avg_conf is not None else None,
            "mistake_count": mistake_cnt,
            "weakness_score": score
        })

    topic_scores.sort(key=lambda x: x["weakness_score"], reverse=True)
    return {"topics": topic_scores}


@app.get("/stats/weakness-5factor")
def get_five_factor_weakness():
    conn = get_connection()
    cursor = conn.cursor()

    cursor.execute("""
        SELECT topic, 
               COUNT(*) as total, 
               AVG(confidence) as avg_conf,
               SUM(CASE WHEN mistake_type IS NOT NULL AND mistake_type != '' AND mistake_type != 'None' THEN 1 ELSE 0 END) as mistake_count,
               AVG(time_taken_min) as avg_time,
               AVG(attempts) as avg_attempts,
               AVG(hints_used) as avg_hints,
               MAX(date_logged) as last_logged
        FROM problems
        GROUP BY topic
    """)
    rows = cursor.fetchall()
    conn.close()

    today = datetime.now().date()
    topic_scores = []
    for r in rows:
        topic_name = r[0]
        total = r[1]
        avg_conf = r[2]
        mistake_cnt = r[3]
        avg_time = r[4] or 0.0
        avg_attempts = r[5] or 1.0
        avg_hints = r[6] or 0.0
        last_logged_str = r[7]

        days_since = 0
        if last_logged_str:
            try:
                ld = datetime.strptime(str(last_logged_str).split('T')[0].split(' ')[0], '%Y-%m-%d').date()
                days_since = (today - ld).days
            except Exception:
                days_since = 0

        score = calculate_5factor_topic_score(
            avg_confidence=avg_conf,
            mistake_count=mistake_cnt,
            total_problems=total,
            avg_time_min=avg_time,
            avg_attempts=avg_attempts,
            avg_hints=avg_hints,
            days_since_practice=days_since
        )
        topic_scores.append({
            "topic": topic_name,
            "total_problems": total,
            "avg_confidence": round(avg_conf, 2) if avg_conf is not None else None,
            "mistake_count": mistake_cnt,
            "avg_time_min": round(avg_time, 1),
            "days_since_practice": days_since,
            "weakness_score_5factor": score
        })

    topic_scores.sort(key=lambda x: x["weakness_score_5factor"], reverse=True)
    return {"topics": topic_scores}


@app.post("/revisions/schedule/{problem_id}")
def schedule_problem_revision(problem_id: int, interval_stage: int = 0):
    return schedule_revision(problem_id, interval_stage)


@app.get("/revisions/due")
def list_due_revisions():
    return {"revisions_due": get_due_revisions()}


@app.get("/revisions/upcoming")
def list_upcoming_revisions():
    return {"upcoming_revisions": get_upcoming_revisions()}


@app.get("/revisions/history")
def list_revision_history():
    return {"revision_history": get_revision_history()}


@app.post("/revisions/{revision_id}/complete")
def complete_problem_revision(revision_id: int, outcome: Literal["success", "struggled"] = "success"):
    return complete_revision(revision_id, outcome)


@app.get("/plan")
def generate_daily_plan():
    today_str = datetime.now().strftime('%Y-%m-%d')
    due_revisions = get_due_revisions()
    weakness_resp = get_five_factor_weakness()
    topics = weakness_resp.get("topics", [])

    todays_focus = None
    if topics:
        top_topic = topics[0]
        reason_parts = []
        if top_topic.get("avg_confidence") is not None and top_topic["avg_confidence"] < 3.5:
            reason_parts.append(f"Low confidence rating ({top_topic['avg_confidence']}/5)")
        if top_topic.get("mistake_count", 0) > 0:
            mc = top_topic["mistake_count"]
            reason_parts.append(f"{mc} logged {'mistake' if mc == 1 else 'mistakes'} requiring review")
        if top_topic.get("days_since_practice", 0) > 7:
            dsp = top_topic["days_since_practice"]
            reason_parts.append(f"{dsp} {'day' if dsp == 1 else 'days'} since last practice")
        
        reason = " | ".join(reason_parts) if reason_parts else "Highest calculated weakness priority"
        
        todays_focus = {
            "primary_weak_topic": top_topic["topic"],
            "weakness_score": top_topic["weakness_score_5factor"],
            "total_problems": top_topic["total_problems"],
            "avg_confidence": top_topic["avg_confidence"],
            "mistake_count": top_topic["mistake_count"],
            "reason": reason
        }

    action_plan = []
    priority = 1

    for rev in due_revisions:
        action_plan.append({
            "priority": priority,
            "type": "REVISION",
            "title": f"Revise: {rev.get('title') or ('Problem #' + str(rev['problem_id']))}",
            "topic": rev.get("topic", "General"),
            "problem_id": rev["problem_id"],
            "revision_id": rev["revision_id"],
            "action": f"Complete spaced repetition review (Stage {rev.get('interval_stage', 0)})"
        })
        priority += 1

    for top in topics[:3]:
        action_plan.append({
            "priority": priority,
            "type": "NEW_PRACTICE",
            "title": f"Practice Focus: {top['topic']}",
            "topic": top["topic"],
            "action": f"Solve 2 Medium/Hard problems in {top['topic']} to reduce weakness score ({top['weakness_score_5factor']}/100)"
        })
        priority += 1

    return {
        "date": today_str,
        "todays_focus": todays_focus,
        "revisions_due_count": len(due_revisions),
        "revisions_due": due_revisions,
        "top_weak_topics": topics[:5],
        "recommended_action_plan": action_plan
    }

@app.get("/stats/topic-performance")
def get_topic_performance():
    conn = get_connection()
    cursor = conn.cursor()

    cursor.execute("""
        SELECT topic,
               COUNT(*) as total,
               SUM(CASE WHEN status = 'Solved' THEN 1 ELSE 0 END) as solved
        FROM problems
        GROUP BY topic
        ORDER BY topic ASC
    """)
    rows = cursor.fetchall()
    conn.close()

    topics = []
    for r in rows:
        topic_name, total, solved = r[0], r[1], r[2]
        accuracy_pct = round((solved / total) * 100.0, 1) if total > 0 else 0.0
        topics.append({
            "topic": topic_name,
            "total_problems": total,
            "solved_count": solved,
            "accuracy_pct": accuracy_pct
        })

    topics.sort(key=lambda t: t["accuracy_pct"])
    return {"topics": topics}

@app.get("/problems/history-groups")
def get_problem_history_groups():
    conn = get_connection()
    cursor = conn.cursor()

    cursor.execute("""
        SELECT title, topic, id, time_taken_min, status, confidence, date_logged
        FROM problems
        WHERE title IS NOT NULL AND title != ''
        ORDER BY title ASC, date_logged ASC, id ASC
    """)
    rows = cursor.fetchall()
    conn.close()

    grouped = {}
    for r in rows:
        title = r[0]
        grouped.setdefault(title, []).append({
            "id": r[2],
            "topic": r[1],
            "time_taken_min": r[3],
            "status": r[4],
            "confidence": r[5],
            "date_logged": r[6],
        })

    result = []
    for title, attempts in grouped.items():
        if len(attempts) < 2:
            continue
        for i, a in enumerate(attempts, start=1):
            a["attempt_number"] = i
        first_time = attempts[0]["time_taken_min"]
        latest_time = attempts[-1]["time_taken_min"]
        result.append({
            "title": title,
            "topic": attempts[0]["topic"],
            "attempt_count": len(attempts),
            "first_attempt_time": first_time,
            "latest_attempt_time": latest_time,
            "improvement_min": first_time - latest_time,
            "attempts": attempts
        })

    result.sort(key=lambda g: g["title"])
    return {"groups": result}