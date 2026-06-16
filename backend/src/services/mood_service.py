from collections import Counter, defaultdict
from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from src.constants.error_codes import ERROR_CODES
from src.constants.log_templates import LOG_TEMPLATES
from src.middlewares.error_handler import AppError
from src.models.mood import Mood
from src.models.user import User
from src.schemas.mood import MoodCreate, MoodStreak, MoodTrendPoint, MoodUpdate
from src.utils.formatters import format_date
from src.utils.logger import app_logger


def list_moods(db: Session, user: User, start_date: date | None = None, end_date: date | None = None) -> list[Mood]:
    app_logger.info(LOG_TEMPLATES["MOOD_LIST"].format(user_id=user.id, start_date=start_date, end_date=end_date))
    query = select(Mood).where(Mood.user_id == user.id).order_by(Mood.record_date.desc(), Mood.id.desc())
    if start_date:
        query = query.where(Mood.record_date >= start_date)
    if end_date:
        query = query.where(Mood.record_date <= end_date)
    return list(db.scalars(query).all())


def create_mood(db: Session, user: User, payload: MoodCreate) -> Mood:
    app_logger.info(
        LOG_TEMPLATES["MOOD_CREATE"].format(
            user_id=user.id,
            mood_level=payload.mood_level,
            mood_tags=",".join(payload.mood_tags),
            record_date=payload.record_date,
        )
    )
    mood = Mood(user_id=user.id, **payload.model_dump())
    db.add(mood)
    db.commit()
    db.refresh(mood)
    return mood


def update_mood(db: Session, user: User, mood_id: int, payload: MoodUpdate) -> Mood:
    mood = db.get(Mood, mood_id)
    if not mood or mood.user_id != user.id:
        raise AppError("MOOD_NOT_FOUND", f"Mood[id={mood_id}] update failed: {ERROR_CODES['MOOD_NOT_FOUND']}", 404)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(mood, field, value)
    app_logger.info(
        LOG_TEMPLATES["MOOD_UPDATE"].format(
            mood_id=mood_id,
            mood_level=mood.mood_level,
            mood_tags=",".join(mood.mood_tags),
        )
    )
    db.commit()
    db.refresh(mood)
    return mood


def delete_mood(db: Session, user: User, mood_id: int) -> None:
    mood = db.get(Mood, mood_id)
    if not mood or mood.user_id != user.id:
        raise AppError("MOOD_NOT_FOUND", f"Mood[id={mood_id}] delete failed: {ERROR_CODES['MOOD_NOT_FOUND']}", 404)
    app_logger.info(LOG_TEMPLATES["MOOD_DELETE"].format(mood_id=mood_id, user_id=user.id))
    db.delete(mood)
    db.commit()


def mood_trend(db: Session, user: User) -> list[MoodTrendPoint]:
    moods = list(db.scalars(select(Mood).where(Mood.user_id == user.id).order_by(Mood.record_date.asc())).all())
    grouped: dict[str, list[Mood]] = defaultdict(list)
    for mood in moods:
        grouped[format_date(mood.record_date)].append(mood)
    points: list[MoodTrendPoint] = []
    for day, day_moods in grouped.items():
        avg = sum(item.mood_level for item in day_moods) / len(day_moods)
        tags = Counter(tag for item in day_moods for tag in item.mood_tags)
        dominant = tags.most_common(1)[0][0] if tags else "calm"
        points.append(MoodTrendPoint(date=day, mood_level=round(avg, 2), dominant_tag=dominant))
    app_logger.info(LOG_TEMPLATES["MOOD_TREND"].format(user_id=user.id, mood_tags=[point.dominant_tag for point in points]))
    return points


def mood_streak(db: Session, user: User) -> MoodStreak:
    today = date.today()
    rows = db.scalars(
        select(Mood.record_date)
        .where(Mood.user_id == user.id)
        .distinct()
        .order_by(Mood.record_date.desc())
    ).all()
    recorded_dates = set(rows)

    today_recorded = today in recorded_dates

    current_streak = 0
    check_date = today if today_recorded else today - timedelta(days=1)
    while check_date in recorded_dates:
        current_streak += 1
        check_date -= timedelta(days=1)

    longest_streak = 0
    if rows:
        sorted_dates = sorted(rows)
        run = 1
        for i in range(1, len(sorted_dates)):
            if sorted_dates[i] - sorted_dates[i - 1] == timedelta(days=1):
                run += 1
            else:
                longest_streak = max(longest_streak, run)
                run = 1
        longest_streak = max(longest_streak, run)

    yesterday = today - timedelta(days=1)
    streak_broken = current_streak == 0 and yesterday not in recorded_dates and len(recorded_dates) > 0

    return MoodStreak(
        current_streak=current_streak,
        longest_streak=longest_streak,
        streak_broken=streak_broken,
        today_recorded=today_recorded,
    )

