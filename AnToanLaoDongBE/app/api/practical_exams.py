"""Practical exam (skill checklist) endpoints."""
from datetime import datetime, timezone
from typing import Optional

from beanie import PydanticObjectId
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.api.deps import get_current_user, require_staff
from app.models.enums import ExamPeriodStatus
from app.models.practical_exam import (
    CriterionScore, PracticalCriterion, PracticalExam, PracticalSubmission,
)
from app.models.user import User

router = APIRouter(prefix="/practical-exams", tags=["Practical Exams"])


class PracticalExamCreate(BaseModel):
    name: str
    description: Optional[str] = None
    occupation: str
    skill_level: int
    criteria: list[PracticalCriterion]
    passing_score: float = 5.0
    department_id: Optional[str] = None
    exam_period_id: Optional[str] = None
    occupation_id: Optional[str] = None
    certificate_type_id: Optional[str] = None
    scheduled_start: Optional[datetime] = None
    scheduled_end: Optional[datetime] = None
    location: Optional[str] = None


class PracticalExamUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    criteria: Optional[list[PracticalCriterion]] = None
    passing_score: Optional[float] = None
    status: Optional[ExamPeriodStatus] = None
    department_id: Optional[str] = None
    exam_period_id: Optional[str] = None
    occupation_id: Optional[str] = None
    certificate_type_id: Optional[str] = None
    scheduled_start: Optional[datetime] = None
    scheduled_end: Optional[datetime] = None
    location: Optional[str] = None


class PracticalExamResponse(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    occupation: str
    skill_level: int
    criteria: list[PracticalCriterion]
    passing_score: float
    department_id: Optional[str] = None
    exam_period_id: Optional[str] = None
    occupation_id: Optional[str] = None
    certificate_type_id: Optional[str] = None
    scheduled_start: Optional[datetime] = None
    scheduled_end: Optional[datetime] = None
    location: Optional[str] = None
    status: ExamPeriodStatus
    created_by: str
    created_at: datetime
    updated_at: datetime


def _exam_to_response(e: PracticalExam) -> PracticalExamResponse:
    return PracticalExamResponse(id=str(e.id), **e.model_dump(exclude={"id"}))


@router.post("", response_model=PracticalExamResponse)
async def create_practical_exam(
    data: PracticalExamCreate,
    user: User = Depends(require_staff()),
):
    exam = PracticalExam(**data.model_dump(), created_by=str(user.id))
    await exam.insert()
    return _exam_to_response(exam)


@router.get("", response_model=list[PracticalExamResponse])
async def list_practical_exams(
    occupation: Optional[str] = None,
    skill_level: Optional[int] = None,
    _: User = Depends(get_current_user),
):
    query: dict = {}
    if occupation:
        query["occupation"] = occupation
    if skill_level is not None:
        query["skill_level"] = skill_level
    items = await PracticalExam.find(query).sort("-created_at").to_list()
    return [_exam_to_response(e) for e in items]


@router.get("/{exam_id}", response_model=PracticalExamResponse)
async def get_practical_exam(exam_id: str, _: User = Depends(get_current_user)):
    e = await PracticalExam.get(PydanticObjectId(exam_id))
    if not e:
        raise HTTPException(404, "Not found")
    return _exam_to_response(e)


@router.put("/{exam_id}", response_model=PracticalExamResponse)
async def update_practical_exam(
    exam_id: str,
    data: PracticalExamUpdate,
    _: User = Depends(require_staff()),
):
    e = await PracticalExam.get(PydanticObjectId(exam_id))
    if not e:
        raise HTTPException(404, "Not found")
    update = data.model_dump(exclude_unset=True)
    update["updated_at"] = datetime.now(timezone.utc)
    await e.set(update)
    return _exam_to_response(e)


@router.delete("/{exam_id}")
async def delete_practical_exam(exam_id: str, _: User = Depends(require_staff())):
    e = await PracticalExam.get(PydanticObjectId(exam_id))
    if not e:
        raise HTTPException(404, "Not found")
    await e.delete()
    return {"success": True}


# ---------- Submissions ----------


class PracticalSubmissionCreate(BaseModel):
    user_id: str
    scores: list[CriterionScore]
    overall_note: Optional[str] = None
    media_urls: list[str] = []


class PracticalSubmissionResponse(BaseModel):
    id: str
    practical_exam_id: str
    user_id: str
    employee_id: str
    full_name: str
    scores: list[CriterionScore]
    total_score: float
    is_passed: bool
    overall_note: Optional[str] = None
    media_urls: list[str] = []
    graded_at: Optional[datetime] = None
    graded_by: Optional[str] = None
    created_at: datetime


def _submission_to_response(s: PracticalSubmission) -> PracticalSubmissionResponse:
    return PracticalSubmissionResponse(id=str(s.id), **s.model_dump(exclude={"id"}))


def _compute_total(exam: PracticalExam, scores: list[CriterionScore]) -> float:
    """Weighted average normalized to 0-10."""
    score_map = {s.code: s.score for s in scores}
    total_w = 0.0
    weighted_sum = 0.0
    for c in exam.criteria:
        s = score_map.get(c.code)
        if s is None:
            continue
        # Normalize per-criterion to 0-1 then weight
        normalized = max(0.0, min(s / c.max_score, 1.0))
        weighted_sum += normalized * c.weight
        total_w += c.weight
    if total_w == 0:
        return 0.0
    return round(weighted_sum / total_w * 10, 2)


@router.post("/{exam_id}/grade", response_model=PracticalSubmissionResponse)
async def grade_practical(
    exam_id: str,
    data: PracticalSubmissionCreate,
    grader: User = Depends(require_staff()),
):
    """Proctor records the candidate's checklist scores."""
    exam = await PracticalExam.get(PydanticObjectId(exam_id))
    if not exam:
        raise HTTPException(404, "Practical exam not found")

    try:
        target_user = await User.get(PydanticObjectId(data.user_id))
    except Exception:
        target_user = None
    if not target_user:
        raise HTTPException(404, "Candidate not found")

    total = _compute_total(exam, data.scores)
    is_passed = total >= exam.passing_score

    sub = PracticalSubmission(
        practical_exam_id=exam_id,
        user_id=data.user_id,
        employee_id=target_user.employee_id,
        full_name=target_user.full_name,
        scores=data.scores,
        total_score=total,
        is_passed=is_passed,
        overall_note=data.overall_note,
        media_urls=data.media_urls,
        graded_at=datetime.now(timezone.utc),
        graded_by=str(grader.id),
    )
    await sub.insert()

    # Notify the candidate
    try:
        from app.services.notification_service import create_notification
        from app.models.notification import NotificationType
        await create_notification(
            user_id=data.user_id,
            type=NotificationType.EXAM_RESULT,
            title=f"Có kết quả thi tay nghề: {exam.name}",
            body=f"Điểm: {total}/10 — {'Đạt' if is_passed else 'Không đạt'}",
            link="/exams/history",
        )
    except Exception:
        pass

    return _submission_to_response(sub)


@router.get("/{exam_id}/submissions", response_model=list[PracticalSubmissionResponse])
async def list_submissions(
    exam_id: str,
    _: User = Depends(require_staff()),
):
    items = await PracticalSubmission.find(
        PracticalSubmission.practical_exam_id == exam_id
    ).sort("-created_at").to_list()
    return [_submission_to_response(s) for s in items]


@router.get("/submissions/my", response_model=list[PracticalSubmissionResponse])
async def my_practical_submissions(user: User = Depends(get_current_user)):
    items = await PracticalSubmission.find(
        PracticalSubmission.user_id == str(user.id)
    ).sort("-created_at").to_list()
    return [_submission_to_response(s) for s in items]
