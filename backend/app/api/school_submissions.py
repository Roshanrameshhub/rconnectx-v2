"""Homework and assignment submission + grading endpoints."""

from __future__ import annotations

import uuid
from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.dependencies.auth import get_current_user
from app.models.school import (
    AssignmentSubmission,
    Classroom,
    ClassroomAssignment,
    ClassroomMember,
    Homework,
    HomeworkSubmission,
    School,
)
from app.models.user import User
from app.services.school_permissions import (
    can_manage_classroom,
    is_student_in_classroom,
    require_classroom_manager,
    require_institution_verified,
)
from app.services.school_queries import assignment_active, homework_active

router = APIRouter(prefix="/schools", tags=["school-submissions"])


def _parse_uuid(value: object, field_name: str) -> UUID:
    if value is None or value == "":
        raise HTTPException(status_code=400, detail=f"{field_name} is required")
    try:
        return UUID(str(value))
    except (ValueError, TypeError):
        raise HTTPException(status_code=400, detail=f"Invalid {field_name}")


def _serialize_homework_submission(
    sub: HomeworkSubmission,
    *,
    homework: Homework | None = None,
    student: User | None = None,
) -> dict:
    payload = {
        "id": str(sub.id),
        "homework_id": str(sub.homework_id),
        "student_id": str(sub.student_id),
        "content": sub.content or "",
        "attachments": sub.attachments or [],
        "status": sub.status,
        "marks": sub.marks,
        "max_marks": sub.max_marks,
        "feedback": sub.feedback,
        "submitted_at": sub.submitted_at.isoformat() if sub.submitted_at else None,
        "graded_at": sub.graded_at.isoformat() if sub.graded_at else None,
        "graded_by": str(sub.graded_by) if sub.graded_by else None,
    }
    if homework:
        payload["homework"] = {
            "id": str(homework.id),
            "title": homework.title,
            "classroom_id": str(homework.classroom_id),
            "due_date": homework.due_date.isoformat() if homework.due_date else None,
        }
    if student:
        payload["student"] = {
            "id": str(student.id),
            "name": student.name,
            "email": student.email,
        }
    return payload


def _serialize_assignment_submission(
    sub: AssignmentSubmission,
    *,
    assignment: ClassroomAssignment | None = None,
    student: User | None = None,
) -> dict:
    payload = {
        "id": str(sub.id),
        "assignment_id": str(sub.assignment_id),
        "student_id": str(sub.student_id),
        "content": sub.content or "",
        "attachments": sub.attachments or [],
        "status": sub.status,
        "marks": sub.marks,
        "max_marks": sub.max_marks,
        "feedback": sub.feedback,
        "submitted_at": sub.submitted_at.isoformat() if sub.submitted_at else None,
        "graded_at": sub.graded_at.isoformat() if sub.graded_at else None,
        "graded_by": str(sub.graded_by) if sub.graded_by else None,
    }
    if assignment:
        payload["assignment"] = {
            "id": str(assignment.id),
            "title": assignment.title,
            "classroom_id": str(assignment.classroom_id),
            "due_date": assignment.due_date.isoformat() if assignment.due_date else None,
        }
    if student:
        payload["student"] = {
            "id": str(student.id),
            "name": student.name,
            "email": student.email,
        }
    return payload


async def _get_homework_or_404(db: AsyncSession, homework_id: str) -> Homework:
    hw_uuid = _parse_uuid(homework_id, "homework_id")
    result = await db.execute(
        select(Homework).where(Homework.id == hw_uuid, homework_active())
    )
    hw = result.scalar_one_or_none()
    if not hw:
        raise HTTPException(status_code=404, detail="Homework not found")
    return hw


async def _get_assignment_or_404(db: AsyncSession, assignment_id: str) -> ClassroomAssignment:
    a_uuid = _parse_uuid(assignment_id, "assignment_id")
    result = await db.execute(
        select(ClassroomAssignment).where(ClassroomAssignment.id == a_uuid, assignment_active())
    )
    item = result.scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Assignment not found")
    return item


async def _require_verified_school(db: AsyncSession, school_id: UUID) -> School:
    school = await db.get(School, school_id)
    if not school:
        raise HTTPException(status_code=404, detail="School not found")
    await require_institution_verified(school)
    return school


# ─── Student: submit & view ──────────────────────────────────────────

@router.post("/homework/{homework_id}/submit")
async def submit_homework(
    homework_id: str,
    data: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    hw = await _get_homework_or_404(db, homework_id)
    if not await is_student_in_classroom(db, hw.classroom_id, current_user.id):
        raise HTTPException(status_code=403, detail="You are not enrolled in this classroom")
    if hw.school_id:
        await _require_verified_school(db, hw.school_id)

    content = (data.get("content") or "").strip()
    if not content:
        raise HTTPException(status_code=400, detail="Submission content is required")

    existing = await db.execute(
        select(HomeworkSubmission).where(
            HomeworkSubmission.homework_id == hw.id,
            HomeworkSubmission.student_id == current_user.id,
        )
    )
    sub = existing.scalar_one_or_none()
    if sub:
        sub.content = content
        sub.attachments = data.get("attachments") or []
        sub.status = "submitted"
        sub.submitted_at = datetime.utcnow()
        sub.marks = None
        sub.feedback = None
        sub.graded_at = None
        sub.graded_by = None
    else:
        sub = HomeworkSubmission(
            id=uuid.uuid4(),
            homework_id=hw.id,
            student_id=current_user.id,
            content=content,
            attachments=data.get("attachments") or [],
            status="submitted",
            submitted_at=datetime.utcnow(),
        )
        db.add(sub)
    await db.commit()
    await db.refresh(sub)
    return {"message": "Homework submitted", "submission": _serialize_homework_submission(sub)}


@router.post("/assignments/{assignment_id}/submit")
async def submit_assignment(
    assignment_id: str,
    data: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    assignment = await _get_assignment_or_404(db, assignment_id)
    if not await is_student_in_classroom(db, assignment.classroom_id, current_user.id):
        raise HTTPException(status_code=403, detail="You are not enrolled in this classroom")
    await _require_verified_school(db, assignment.school_id)

    content = (data.get("content") or "").strip()
    if not content:
        raise HTTPException(status_code=400, detail="Submission content is required")

    existing = await db.execute(
        select(AssignmentSubmission).where(
            AssignmentSubmission.assignment_id == assignment.id,
            AssignmentSubmission.student_id == current_user.id,
        )
    )
    sub = existing.scalar_one_or_none()
    if sub:
        sub.content = content
        sub.attachments = data.get("attachments") or []
        sub.status = "submitted"
        sub.submitted_at = datetime.utcnow()
        sub.marks = None
        sub.feedback = None
        sub.graded_at = None
        sub.graded_by = None
    else:
        sub = AssignmentSubmission(
            id=uuid.uuid4(),
            assignment_id=assignment.id,
            student_id=current_user.id,
            content=content,
            attachments=data.get("attachments") or [],
            status="submitted",
            submitted_at=datetime.utcnow(),
        )
        db.add(sub)
    await db.commit()
    await db.refresh(sub)
    return {"message": "Assignment submitted", "submission": _serialize_assignment_submission(sub)}


@router.get("/my-submissions/homework")
async def my_homework_submissions(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(HomeworkSubmission, Homework)
        .join(Homework, Homework.id == HomeworkSubmission.homework_id)
        .where(
            HomeworkSubmission.student_id == current_user.id,
            homework_active(),
        )
        .order_by(HomeworkSubmission.submitted_at.desc())
    )
    return {
        "submissions": [
            _serialize_homework_submission(sub, homework=hw)
            for sub, hw in result.all()
        ]
    }


@router.get("/my-submissions/assignments")
async def my_assignment_submissions(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(AssignmentSubmission, ClassroomAssignment)
        .join(ClassroomAssignment, ClassroomAssignment.id == AssignmentSubmission.assignment_id)
        .where(
            AssignmentSubmission.student_id == current_user.id,
            assignment_active(),
        )
        .order_by(AssignmentSubmission.submitted_at.desc())
    )
    return {
        "submissions": [
            _serialize_assignment_submission(sub, assignment=a)
            for sub, a in result.all()
        ]
    }


@router.get("/my-classrooms/assignments")
async def my_classroom_assignments(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    memberships = (
        await db.execute(
            select(ClassroomMember.classroom_id).where(ClassroomMember.student_id == current_user.id)
        )
    ).scalars().all()
    if not memberships:
        return {"assignments": []}

    result = await db.execute(
        select(ClassroomAssignment)
        .where(
            ClassroomAssignment.classroom_id.in_(memberships),
            assignment_active(),
        )
        .order_by(ClassroomAssignment.created_at.desc())
    )
    assignments = result.scalars().all()
    assignment_ids = [a.id for a in assignments]

    subs_map: dict[UUID, AssignmentSubmission] = {}
    if assignment_ids:
        subs = (
            await db.execute(
                select(AssignmentSubmission).where(
                    AssignmentSubmission.assignment_id.in_(assignment_ids),
                    AssignmentSubmission.student_id == current_user.id,
                )
            )
        ).scalars().all()
        subs_map = {s.assignment_id: s for s in subs}

    return {
        "assignments": [
            {
                "id": str(a.id),
                "title": a.title,
                "description": a.description,
                "due_date": a.due_date.isoformat() if a.due_date else None,
                "classroom_id": str(a.classroom_id),
                "created_at": a.created_at.isoformat() if a.created_at else None,
                "submission": _serialize_assignment_submission(subs_map[a.id])
                if a.id in subs_map
                else None,
            }
            for a in assignments
        ]
    }


# ─── Teacher: list submissions & grade ─────────────────────────────────

@router.get("/homework/{homework_id}/submissions")
async def list_homework_submissions(
    homework_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    hw = await _get_homework_or_404(db, homework_id)
    classroom = await db.get(Classroom, hw.classroom_id)
    if not classroom:
        raise HTTPException(status_code=404, detail="Classroom not found")
    if not await can_manage_classroom(db, classroom, current_user):
        raise HTTPException(status_code=403, detail="Not authorized")

    result = await db.execute(
        select(HomeworkSubmission, User)
        .join(User, User.id == HomeworkSubmission.student_id)
        .where(HomeworkSubmission.homework_id == hw.id)
        .order_by(HomeworkSubmission.submitted_at.desc())
    )
    return {
        "submissions": [
            _serialize_homework_submission(sub, student=user)
            for sub, user in result.all()
        ]
    }


@router.get("/assignments/{assignment_id}/submissions")
async def list_assignment_submissions(
    assignment_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    assignment = await _get_assignment_or_404(db, assignment_id)
    classroom = await db.get(Classroom, assignment.classroom_id)
    if not classroom:
        raise HTTPException(status_code=404, detail="Classroom not found")
    if not await can_manage_classroom(db, classroom, current_user):
        raise HTTPException(status_code=403, detail="Not authorized")

    result = await db.execute(
        select(AssignmentSubmission, User)
        .join(User, User.id == AssignmentSubmission.student_id)
        .where(AssignmentSubmission.assignment_id == assignment.id)
        .order_by(AssignmentSubmission.submitted_at.desc())
    )
    return {
        "submissions": [
            _serialize_assignment_submission(sub, student=user)
            for sub, user in result.all()
        ]
    }


@router.post("/homework/submissions/{submission_id}/grade")
async def grade_homework_submission(
    submission_id: str,
    data: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    sub_uuid = _parse_uuid(submission_id, "submission_id")
    result = await db.execute(
        select(HomeworkSubmission, Homework)
        .join(Homework, Homework.id == HomeworkSubmission.homework_id)
        .where(HomeworkSubmission.id == sub_uuid)
    )
    row = result.one_or_none()
    if not row:
        raise HTTPException(status_code=404, detail="Submission not found")
    sub, hw = row
    classroom = await db.get(Classroom, hw.classroom_id)
    if not classroom or not await can_manage_classroom(db, classroom, current_user):
        raise HTTPException(status_code=403, detail="Not authorized")

    marks = data.get("marks")
    if marks is None:
        raise HTTPException(status_code=400, detail="marks is required")
    try:
        marks_int = int(marks)
    except (TypeError, ValueError):
        raise HTTPException(status_code=400, detail="marks must be a number")

    sub.marks = marks_int
    sub.max_marks = int(data["max_marks"]) if data.get("max_marks") is not None else sub.max_marks
    sub.feedback = (data.get("feedback") or "").strip() or None
    sub.status = "graded"
    sub.graded_at = datetime.utcnow()
    sub.graded_by = current_user.id
    await db.commit()
    await db.refresh(sub)
    return {"message": "Homework graded", "submission": _serialize_homework_submission(sub)}


@router.post("/assignments/submissions/{submission_id}/grade")
async def grade_assignment_submission(
    submission_id: str,
    data: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    sub_uuid = _parse_uuid(submission_id, "submission_id")
    result = await db.execute(
        select(AssignmentSubmission, ClassroomAssignment)
        .join(ClassroomAssignment, ClassroomAssignment.id == AssignmentSubmission.assignment_id)
        .where(AssignmentSubmission.id == sub_uuid)
    )
    row = result.one_or_none()
    if not row:
        raise HTTPException(status_code=404, detail="Submission not found")
    sub, assignment = row
    classroom = await db.get(Classroom, assignment.classroom_id)
    if not classroom or not await can_manage_classroom(db, classroom, current_user):
        raise HTTPException(status_code=403, detail="Not authorized")

    marks = data.get("marks")
    if marks is None:
        raise HTTPException(status_code=400, detail="marks is required")
    try:
        marks_int = int(marks)
    except (TypeError, ValueError):
        raise HTTPException(status_code=400, detail="marks must be a number")

    sub.marks = marks_int
    sub.max_marks = int(data["max_marks"]) if data.get("max_marks") is not None else sub.max_marks
    sub.feedback = (data.get("feedback") or "").strip() or None
    sub.status = "graded"
    sub.graded_at = datetime.utcnow()
    sub.graded_by = current_user.id
    await db.commit()
    await db.refresh(sub)
    return {"message": "Assignment graded", "submission": _serialize_assignment_submission(sub)}


@router.get("/teacher/pending-grading")
async def teacher_pending_grading(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    classrooms = (
        await db.execute(
            select(Classroom.id).where(Classroom.teacher_id == current_user.id, Classroom.is_active.is_(True))
        )
    ).scalars().all()
    if not classrooms:
        return {"homework_submissions": [], "assignment_submissions": []}

    hw_ids = (
        await db.execute(
            select(Homework.id).where(Homework.classroom_id.in_(classrooms), homework_active())
        )
    ).scalars().all()
    hw_subs = []
    if hw_ids:
        hw_result = await db.execute(
            select(HomeworkSubmission, Homework, User)
            .join(Homework, Homework.id == HomeworkSubmission.homework_id)
            .join(User, User.id == HomeworkSubmission.student_id)
            .where(
                HomeworkSubmission.homework_id.in_(hw_ids),
                HomeworkSubmission.status == "submitted",
            )
            .order_by(HomeworkSubmission.submitted_at.desc())
        )
        hw_subs = [
            _serialize_homework_submission(sub, homework=hw, student=user)
            for sub, hw, user in hw_result.all()
        ]

    a_ids = (
        await db.execute(
            select(ClassroomAssignment.id).where(
                ClassroomAssignment.classroom_id.in_(classrooms), assignment_active()
            )
        )
    ).scalars().all()
    a_subs = []
    if a_ids:
        a_result = await db.execute(
            select(AssignmentSubmission, ClassroomAssignment, User)
            .join(ClassroomAssignment, ClassroomAssignment.id == AssignmentSubmission.assignment_id)
            .join(User, User.id == AssignmentSubmission.student_id)
            .where(
                AssignmentSubmission.assignment_id.in_(a_ids),
                AssignmentSubmission.status == "submitted",
            )
            .order_by(AssignmentSubmission.submitted_at.desc())
        )
        a_subs = [
            _serialize_assignment_submission(sub, assignment=a, student=user)
            for sub, a, user in a_result.all()
        ]

    return {"homework_submissions": hw_subs, "assignment_submissions": a_subs}
