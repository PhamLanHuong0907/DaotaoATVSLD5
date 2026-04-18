"""Practical (skill) exam — graded by checklist criteria, not multiple choice.

Used for "thi nâng bậc thợ" / hands-on safety drills where the proctor
walks through a checklist of expected actions and assigns scores.
"""
from beanie import Document
from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime, timezone

from app.models.enums import ExamPeriodStatus


class PracticalCriterion(BaseModel):
    code: str            # e.g. "C1", "C2"
    title: str           # short name
    description: Optional[str] = None
    max_score: float = 10.0
    weight: float = 1.0  # multiplier for weighted total


class PracticalExam(Document):
    name: str
    description: Optional[str] = None
    occupation: str
    skill_level: int

    criteria: list[PracticalCriterion] = []
    passing_score: float = 5.0  # on 0-10 scale (after weighting)

    department_id: Optional[str] = None
    exam_period_id: Optional[str] = None

    occupation_id: Optional[str] = None
    certificate_type_id: Optional[str] = None
    scheduled_start: Optional[datetime] = None
    scheduled_end: Optional[datetime] = None
    location: Optional[str] = None

    status: ExamPeriodStatus = ExamPeriodStatus.DRAFT
    created_by: str

    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "practical_exams"
        indexes = [
            "occupation", "skill_level", "department_id", "status",
            "occupation_id", "certificate_type_id", "scheduled_start",
        ]


class CriterionScore(BaseModel):
    code: str
    score: float
    note: Optional[str] = None


class PracticalSubmission(Document):
    practical_exam_id: str
    user_id: str
    employee_id: str
    full_name: str

    scores: list[CriterionScore] = []
    total_score: float = 0.0          # weighted total (0-10)
    is_passed: bool = False
    overall_note: Optional[str] = None

    media_urls: list[str] = []        # uploaded photos/videos of the candidate

    graded_at: Optional[datetime] = None
    graded_by: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "practical_submissions"
        indexes = ["practical_exam_id", "user_id", "graded_at"]
