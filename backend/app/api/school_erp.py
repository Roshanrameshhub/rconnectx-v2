"""School ERP endpoints — additive; does not replace existing /schools routes."""

from __future__ import annotations

import logging
import uuid
from datetime import date, datetime, timedelta
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.dependencies.auth import get_current_user
from app.models.school import (
    AcademicYear,
    Classroom,
    ClassroomAnnouncement,
    ClassroomAssignment,
    HomeworkSubmission,
    AssignmentSubmission,
    ClassroomMember,
    ClassroomTransferLog,
    Homework,
    InstitutionRole,
    ROLE_ACADEMIC_COORDINATOR,
    ROLE_ADMIN,
    ROLE_OWNER,
    School,
    SchoolAuditLog,
    Subject,
    TeacherMembership,
    CLASSROOM_STATUS_ACTIVE,
    CLASSROOM_STATUS_ARCHIVED,
    classroom_subjects,
)
from app.models.user import User
from app.services.school_audit import (
    ACTION_ANNOUNCEMENT_POSTED,
    ACTION_ASSIGNMENT_CREATED,
    ACTION_ATTENDANCE_PUBLISHED,
    ACTION_CLASSROOM_ARCHIVED,
    ACTION_CLASSROOM_CREATED,
    ACTION_CLASSROOM_TRANSFERRED,
    ACTION_HOMEWORK_CREATED,
    ACTION_TEACHER_APPROVED,
    ACTION_TEACHER_REJECTED,
    ACTION_TEACHER_REMOVED,
    list_audit_logs,
    log_school_audit,
)
from app.services.school_notifications import (
    list_notifications,
    mark_all_read,
    mark_read,
    unread_count,
)
from app.services.school_permissions import (
    MEMBERSHIP_APPROVED,
    can_manage_classroom,
    can_manage_institution,
    can_view_institution_analytics,
    get_classroom,
    get_teacher_membership,
    is_approved_teacher,
    require_classroom_manager,
    require_owner,
    require_school_admin,
)
from app.services.school_queries import (
    announcement_active,
    assignment_active,
    classroom_active,
    homework_active,
    school_active,
    teacher_membership_active,
)

router = APIRouter(prefix="/schools", tags=["school-erp"])
logger = logging.getLogger(__name__)


def _parse_uuid(value: object, field_name: str) -> UUID:
    if value is None or value == "":
        raise HTTPException(status_code=400, detail=f"{field_name} is required")
    try:
        return UUID(str(value))
    except (ValueError, TypeError):
        raise HTTPException(status_code=400, detail=f"Invalid {field_name}")


def _serialize_audit(entry: SchoolAuditLog) -> dict[str, Any]:
    return {
        "id": str(entry.id),
        "school_id": str(entry.school_id),
        "user_id": str(entry.user_id),
        "action": entry.action,
        "entity": entry.entity,
        "entity_id": entry.entity_id,
        "metadata": entry.audit_metadata or {},
        "created_at": entry.created_at.isoformat() if entry.created_at else None,
    }


def _serialize_academic_year(ay: AcademicYear) -> dict[str, Any]:
    return {
        "id": str(ay.id),
        "school_id": str(ay.school_id),
        "name": ay.name,
        "is_current": ay.is_current,
        "is_archived": ay.is_archived,
        "created_at": ay.created_at.isoformat() if ay.created_at else None,
    }


def _serialize_subject(s: Subject) -> dict[str, Any]:
    return {
        "id": str(s.id),
        "school_id": str(s.school_id),
        "name": s.name,
        "code": s.code,
        "created_at": s.created_at.isoformat() if s.created_at else None,
    }


# ─── Notifications ───────────────────────────────────────────────────

@router.get(
    "/notifications",
    summary="List school notifications for current user",
    description="Paginated in-app notifications. Requires authentication.",
)
async def get_notifications(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    items, total = await list_notifications(db, current_user.id, page=page, limit=limit)
    return {
        "notifications": [
            {
                "id": str(n.id),
                "school_id": str(n.school_id),
                "notification_type": n.notification_type,
                "title": n.title,
                "message": n.message,
                "metadata": n.notification_metadata or {},
                "is_read": n.is_read,
                "created_at": n.created_at.isoformat() if n.created_at else None,
            }
            for n in items
        ],
        "page": page,
        "limit": limit,
        "total": total,
    }


@router.get(
    "/notifications/unread-count",
    summary="Unread notification count",
)
async def get_unread_notification_count(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    return {"unread_count": await unread_count(db, current_user.id)}


@router.post(
    "/notifications/mark-all-read",
    summary="Mark all notifications as read",
)
async def mark_notifications_read(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    count = await mark_all_read(db, current_user.id)
    await db.commit()
    return {"marked": count}


@router.post(
    "/notifications/{notification_id}/read",
    summary="Mark a single notification as read",
)
async def mark_notification_read(
    notification_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    nid = _parse_uuid(notification_id, "notification_id")
    ok = await mark_read(db, current_user.id, nid)
    if not ok:
        raise HTTPException(status_code=404, detail="Notification not found")
    await db.commit()
    return {"message": "Marked as read"}


# ─── Audit logs ──────────────────────────────────────────────────────

@router.get(
    "/{school_id}/audit-logs",
    summary="Institution audit log (admin/owner)",
    description="Paginated audit trail. Filter by action or entity. Requires institution admin.",
    responses={403: {"description": "Institution admin only"}, 404: {"description": "School not found"}},
)
async def get_audit_logs(
    school_id: str,
    action: str | None = None,
    entity: str | None = None,
    page: int = Query(1, ge=1),
    limit: int = Query(25, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    school_uuid = _parse_uuid(school_id, "school_id")
    await require_school_admin(db, school_uuid, current_user)
    items, total = await list_audit_logs(
        db, school_uuid, action=action, entity=entity, page=page, limit=limit
    )
    return {
        "audit_logs": [_serialize_audit(e) for e in items],
        "page": page,
        "limit": limit,
        "total": total,
    }


# ─── Activity timeline ───────────────────────────────────────────────

@router.get(
    "/{school_id}/activity",
    summary="Institution activity timeline",
    description="Recent audit events formatted as a feed. Admin or academic coordinator.",
)
async def get_activity_timeline(
    school_id: str,
    limit: int = Query(30, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    school_uuid = _parse_uuid(school_id, "school_id")
    if not await can_view_institution_analytics(db, school_uuid, current_user.id):
        raise HTTPException(status_code=403, detail="Not authorized to view activity")
    items, _ = await list_audit_logs(db, school_uuid, page=1, limit=limit)
    return {
        "activities": [
            {
                **_serialize_audit(e),
                "label": _activity_label(e),
            }
            for e in items
        ]
    }


def _activity_label(entry: SchoolAuditLog) -> str:
    meta = entry.audit_metadata or {}
    name = meta.get("user_name") or meta.get("title") or entry.entity
    labels = {
        ACTION_TEACHER_APPROVED: f"Teacher {name} was approved",
        ACTION_TEACHER_REJECTED: f"Teacher request rejected",
        ACTION_TEACHER_REMOVED: f"Teacher removed from institution",
        ACTION_HOMEWORK_CREATED: f"Homework created: {meta.get('title', name)}",
        ACTION_ASSIGNMENT_CREATED: f"Assignment created: {meta.get('title', name)}",
        ACTION_ATTENDANCE_PUBLISHED: "Attendance published",
        ACTION_ANNOUNCEMENT_POSTED: f"Announcement: {meta.get('title', name)}",
        ACTION_CLASSROOM_CREATED: f"Classroom created: {meta.get('name', name)}",
        ACTION_CLASSROOM_ARCHIVED: f"Classroom archived: {meta.get('name', name)}",
        ACTION_CLASSROOM_TRANSFERRED: "Classroom ownership transferred",
    }
    return labels.get(entry.action, f"{entry.action} on {entry.entity}")


# ─── Classroom transfer & archive ────────────────────────────────────

@router.post(
    "/classrooms/{classroom_id}/transfer",
    summary="Transfer classroom ownership",
    description="Moves classroom to another approved teacher. History, homework, and students are preserved.",
    responses={
        400: {"description": "Invalid teacher or archived classroom"},
        403: {"description": "Not authorized"},
        404: {"description": "Classroom not found"},
    },
)
async def transfer_classroom(
    classroom_id: str,
    data: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    classroom_uuid = _parse_uuid(classroom_id, "classroom_id")
    new_teacher_uuid = _parse_uuid(data.get("new_teacher_id"), "new_teacher_id")

    classroom = await get_classroom(db, classroom_uuid)
    if not classroom:
        raise HTTPException(status_code=404, detail="Classroom not found")
    if classroom.status == CLASSROOM_STATUS_ARCHIVED:
        raise HTTPException(status_code=400, detail="Cannot transfer an archived classroom")

    await require_classroom_manager(db, classroom, current_user)
    if new_teacher_uuid == classroom.teacher_id:
        raise HTTPException(status_code=400, detail="Teacher already owns this classroom")

    membership = await get_teacher_membership(db, classroom.school_id, new_teacher_uuid)
    if not membership or membership.status != MEMBERSHIP_APPROVED:
        raise HTTPException(status_code=400, detail="New teacher must be an approved institution teacher")

    from_teacher_id = classroom.teacher_id
    classroom.teacher_id = new_teacher_uuid
    log = ClassroomTransferLog(
        id=uuid.uuid4(),
        classroom_id=classroom.id,
        school_id=classroom.school_id,
        from_teacher_id=from_teacher_id,
        to_teacher_id=new_teacher_uuid,
        transferred_by=current_user.id,
        created_at=datetime.utcnow(),
    )
    db.add(log)
    await log_school_audit(
        db,
        school_id=classroom.school_id,
        user_id=current_user.id,
        action=ACTION_CLASSROOM_TRANSFERRED,
        entity="classroom",
        entity_id=classroom.id,
        metadata={
            "classroom_name": classroom.name,
            "from_teacher_id": str(from_teacher_id),
            "to_teacher_id": str(new_teacher_uuid),
        },
    )
    await db.commit()
    return {
        "message": "Classroom transferred",
        "classroom_id": str(classroom.id),
        "teacher_id": str(classroom.teacher_id),
    }


@router.post(
    "/classrooms/{classroom_id}/archive",
    summary="Archive a classroom",
    description="Archived classrooms reject new students and homework but remain visible in history.",
)
async def archive_classroom(
    classroom_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    classroom_uuid = _parse_uuid(classroom_id, "classroom_id")
    classroom = await get_classroom(db, classroom_uuid)
    if not classroom:
        raise HTTPException(status_code=404, detail="Classroom not found")
    await require_classroom_manager(db, classroom, current_user)
    classroom.status = CLASSROOM_STATUS_ARCHIVED
    await log_school_audit(
        db,
        school_id=classroom.school_id,
        user_id=current_user.id,
        action=ACTION_CLASSROOM_ARCHIVED,
        entity="classroom",
        entity_id=classroom.id,
        metadata={"name": classroom.name},
    )
    await db.commit()
    return {"message": "Classroom archived", "status": classroom.status}


@router.post(
    "/classrooms/{classroom_id}/restore",
    summary="Restore an archived classroom",
)
async def restore_classroom(
    classroom_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    classroom_uuid = _parse_uuid(classroom_id, "classroom_id")
    classroom = await get_classroom(db, classroom_uuid)
    if not classroom:
        raise HTTPException(status_code=404, detail="Classroom not found")
    await require_classroom_manager(db, classroom, current_user)
    classroom.status = CLASSROOM_STATUS_ACTIVE
    await db.commit()
    return {"message": "Classroom restored", "status": classroom.status}


# ─── Academic years ──────────────────────────────────────────────────

@router.get("/{school_id}/academic-years")
async def list_academic_years(
    school_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    school_uuid = _parse_uuid(school_id, "school_id")
    school = await db.get(School, school_uuid)
    if not school:
        raise HTTPException(status_code=404, detail="School not found")
    result = await db.execute(
        select(AcademicYear)
        .where(AcademicYear.school_id == school_uuid, AcademicYear.is_active.is_(True))
        .order_by(AcademicYear.created_at.desc())
    )
    return {"academic_years": [_serialize_academic_year(ay) for ay in result.scalars().all()]}


@router.post("/{school_id}/academic-years")
async def create_academic_year(
    school_id: str,
    data: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    school_uuid = _parse_uuid(school_id, "school_id")
    await require_school_admin(db, school_uuid, current_user)
    name = (data.get("name") or "").strip()
    if not name:
        raise HTTPException(status_code=400, detail="name is required")
    is_current = bool(data.get("is_current", False))
    if is_current:
        await db.execute(
            select(AcademicYear).where(AcademicYear.school_id == school_uuid)
        )
        existing = await db.execute(
            select(AcademicYear).where(
                AcademicYear.school_id == school_uuid, AcademicYear.is_current.is_(True)
            )
        )
        for ay in existing.scalars().all():
            ay.is_current = False
    ay = AcademicYear(
        id=uuid.uuid4(),
        school_id=school_uuid,
        name=name,
        is_current=is_current,
        is_archived=False,
        created_at=datetime.utcnow(),
    )
    db.add(ay)
    await db.commit()
    await db.refresh(ay)
    return {"academic_year": _serialize_academic_year(ay)}


@router.post("/{school_id}/academic-years/{year_id}/archive")
async def archive_academic_year(
    school_id: str,
    year_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    school_uuid = _parse_uuid(school_id, "school_id")
    year_uuid = _parse_uuid(year_id, "year_id")
    await require_school_admin(db, school_uuid, current_user)
    ay = await db.get(AcademicYear, year_uuid)
    if not ay or ay.school_id != school_uuid:
        raise HTTPException(status_code=404, detail="Academic year not found")
    ay.is_archived = True
    ay.is_current = False
    await db.commit()
    return {"message": "Academic year archived", "academic_year": _serialize_academic_year(ay)}


# ─── Subjects ────────────────────────────────────────────────────────

@router.get("/{school_id}/subjects")
async def list_subjects(
    school_id: str,
    q: str = "",
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    school_uuid = _parse_uuid(school_id, "school_id")
    stmt = select(Subject).where(Subject.school_id == school_uuid, Subject.is_active.is_(True))
    if q.strip():
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(or_(Subject.name.ilike(pattern), Subject.code.ilike(pattern)))
    total = (await db.execute(select(func.count()).select_from(stmt.subquery()))).scalar() or 0
    offset = (page - 1) * limit
    result = await db.execute(stmt.order_by(Subject.name).offset(offset).limit(limit))
    return {
        "subjects": [_serialize_subject(s) for s in result.scalars().all()],
        "page": page,
        "limit": limit,
        "total": total,
    }


@router.post("/{school_id}/subjects")
async def create_subject(
    school_id: str,
    data: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    school_uuid = _parse_uuid(school_id, "school_id")
    await require_school_admin(db, school_uuid, current_user)
    name = (data.get("name") or "").strip()
    code = (data.get("code") or "").strip().upper()
    if not name or not code:
        raise HTTPException(status_code=400, detail="name and code are required")
    subject = Subject(
        id=uuid.uuid4(),
        school_id=school_uuid,
        name=name,
        code=code,
        created_at=datetime.utcnow(),
    )
    db.add(subject)
    await db.commit()
    await db.refresh(subject)
    return {"subject": _serialize_subject(subject)}


@router.post("/classrooms/{classroom_id}/subjects")
async def assign_classroom_subjects(
    classroom_id: str,
    data: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    classroom_uuid = _parse_uuid(classroom_id, "classroom_id")
    classroom = await get_classroom(db, classroom_uuid)
    if not classroom:
        raise HTTPException(status_code=404, detail="Classroom not found")
    await require_classroom_manager(db, classroom, current_user)
    subject_ids = data.get("subject_ids") or []
    if not isinstance(subject_ids, list):
        raise HTTPException(status_code=400, detail="subject_ids must be a list")
    uuids = [_parse_uuid(sid, "subject_id") for sid in subject_ids]
    result = await db.execute(
        select(Subject).where(Subject.id.in_(uuids), Subject.school_id == classroom.school_id)
    )
    subjects = list(result.scalars().all())
    classroom.subjects = subjects
    await db.commit()
    return {"message": "Subjects updated", "subject_ids": [str(s.id) for s in subjects]}


# ─── Institution roles ───────────────────────────────────────────────

@router.get("/{school_id}/roles")
async def list_institution_roles(
    school_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    school_uuid = _parse_uuid(school_id, "school_id")
    await require_school_admin(db, school_uuid, current_user)
    result = await db.execute(
        select(InstitutionRole, User)
        .join(User, User.id == InstitutionRole.user_id)
        .where(
            InstitutionRole.school_id == school_uuid,
            InstitutionRole.is_active.is_(True),
        )
    )
    return {
        "roles": [
            {
                "id": str(role.id),
                "user_id": str(role.user_id),
                "role": role.role,
                "user": {"id": str(user.id), "name": user.name, "email": user.email},
            }
            for role, user in result.all()
        ]
    }


@router.post("/{school_id}/roles")
async def assign_institution_role(
    school_id: str,
    data: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    school_uuid = _parse_uuid(school_id, "school_id")
    await require_owner(db, school_uuid, current_user)
    user_uuid = _parse_uuid(data.get("user_id"), "user_id")
    role = (data.get("role") or "").strip().upper()
    if role not in {ROLE_OWNER, ROLE_ADMIN, ROLE_ACADEMIC_COORDINATOR}:
        raise HTTPException(status_code=400, detail="Invalid role")
    existing = await db.execute(
        select(InstitutionRole).where(
            InstitutionRole.school_id == school_uuid,
            InstitutionRole.user_id == user_uuid,
        )
    )
    row = existing.scalar_one_or_none()
    if row:
        row.role = role
        row.is_active = True
        row.deleted_at = None
    else:
        row = InstitutionRole(
            id=uuid.uuid4(),
            school_id=school_uuid,
            user_id=user_uuid,
            role=role,
            created_at=datetime.utcnow(),
        )
        db.add(row)
    await db.commit()
    return {"message": "Role assigned", "role": role}


@router.post("/{school_id}/transfer-ownership")
async def transfer_ownership(
    school_id: str,
    data: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    school_uuid = _parse_uuid(school_id, "school_id")
    school = await require_owner(db, school_uuid, current_user)
    new_owner_uuid = _parse_uuid(data.get("new_owner_id"), "new_owner_id")
    school.admin_id = new_owner_uuid
    result = await db.execute(
        select(InstitutionRole).where(
            InstitutionRole.school_id == school_uuid,
            InstitutionRole.user_id == new_owner_uuid,
        )
    )
    row = result.scalar_one_or_none()
    if row:
        row.role = ROLE_OWNER
        row.is_active = True
    else:
        db.add(
            InstitutionRole(
                id=uuid.uuid4(),
                school_id=school_uuid,
                user_id=new_owner_uuid,
                role=ROLE_OWNER,
                created_at=datetime.utcnow(),
            )
        )
    await db.commit()
    return {"message": "Ownership transferred", "admin_id": str(school.admin_id)}


# ─── Analytics ───────────────────────────────────────────────────────

@router.get("/{school_id}/analytics/institution")
async def institution_analytics(
    school_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    school_uuid = _parse_uuid(school_id, "school_id")
    if not await can_view_institution_analytics(db, school_uuid, current_user.id):
        raise HTTPException(status_code=403, detail="Not authorized")
    today_start = datetime.combine(date.today(), datetime.min.time())

    teachers = (
        await db.execute(
            select(func.count())
            .select_from(TeacherMembership)
            .where(
                TeacherMembership.school_id == school_uuid,
                teacher_membership_active(),
                TeacherMembership.status == MEMBERSHIP_APPROVED,
            )
        )
    ).scalar() or 0
    pending = (
        await db.execute(
            select(func.count())
            .select_from(TeacherMembership)
            .where(
                TeacherMembership.school_id == school_uuid,
                teacher_membership_active(),
                TeacherMembership.status == "requested",
            )
        )
    ).scalar() or 0
    classrooms = (
        await db.execute(
            select(func.count())
            .select_from(Classroom)
            .where(Classroom.school_id == school_uuid, classroom_active())
        )
    ).scalar() or 0
    students = (
        await db.execute(
            select(func.count(func.distinct(ClassroomMember.student_id)))
            .select_from(ClassroomMember)
            .join(Classroom, Classroom.id == ClassroomMember.classroom_id)
            .where(Classroom.school_id == school_uuid, classroom_active())
        )
    ).scalar() or 0
    submissions_pending = (
        await db.execute(
            select(func.count())
            .select_from(HomeworkSubmission)
            .join(Homework, Homework.id == HomeworkSubmission.homework_id)
            .where(
                Homework.school_id == school_uuid,
                HomeworkSubmission.status == "submitted",
            )
        )
    ).scalar() or 0
    assignment_submissions_pending = (
        await db.execute(
            select(func.count())
            .select_from(AssignmentSubmission)
            .join(ClassroomAssignment, ClassroomAssignment.id == AssignmentSubmission.assignment_id)
            .where(
                ClassroomAssignment.school_id == school_uuid,
                AssignmentSubmission.status == "submitted",
            )
        )
    ).scalar() or 0
    homework_today = (
        await db.execute(
            select(func.count())
            .select_from(Homework)
            .where(Homework.school_id == school_uuid, homework_active(), Homework.created_at >= today_start)
        )
    ).scalar() or 0
    pending_assignments = (
        await db.execute(
            select(func.count())
            .select_from(ClassroomAssignment)
            .where(
                ClassroomAssignment.school_id == school_uuid,
                assignment_active(),
                or_(ClassroomAssignment.due_date.is_(None), ClassroomAssignment.due_date >= datetime.utcnow()),
            )
        )
    ).scalar() or 0

    return {
        "total_teachers": teachers,
        "pending_requests": pending,
        "total_students": students,
        "total_classrooms": classrooms,
        "submissions_pending": submissions_pending,
        "assignment_submissions_pending": assignment_submissions_pending,
        "homework_created_today": homework_today,
        "assignments_pending": pending_assignments,
    }


@router.get("/analytics/teacher")
async def teacher_analytics(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    classrooms_result = await db.execute(
        select(Classroom).where(
            Classroom.teacher_id == current_user.id,
            classroom_active(include_archived=True),
        )
    )
    classrooms = list(classrooms_result.scalars().all())
    classroom_ids = [c.id for c in classrooms]
    students = 0
    if classroom_ids:
        students = (
            await db.execute(
                select(func.count())
                .select_from(ClassroomMember)
                .where(ClassroomMember.classroom_id.in_(classroom_ids))
            )
        ).scalar() or 0
    homework_pending = 0
    if classroom_ids:
        homework_pending = (
            await db.execute(
                select(func.count())
                .select_from(Homework)
                .where(
                    Homework.classroom_id.in_(classroom_ids),
                    homework_active(),
                    or_(Homework.due_date.is_(None), Homework.due_date >= datetime.utcnow()),
                )
            )
        ).scalar() or 0
    pending_grading = 0
    if classroom_ids:
        hw_ids = (
            await db.execute(
                select(Homework.id).where(Homework.classroom_id.in_(classroom_ids), homework_active())
            )
        ).scalars().all()
        a_ids = (
            await db.execute(
                select(ClassroomAssignment.id).where(
                    ClassroomAssignment.classroom_id.in_(classroom_ids), assignment_active()
                )
            )
        ).scalars().all()
        hw_pending = 0
        a_pending = 0
        if hw_ids:
            hw_pending = (
                await db.execute(
                    select(func.count())
                    .select_from(HomeworkSubmission)
                    .where(
                        HomeworkSubmission.homework_id.in_(hw_ids),
                        HomeworkSubmission.status == "submitted",
                    )
                )
            ).scalar() or 0
        if a_ids:
            a_pending = (
                await db.execute(
                    select(func.count())
                    .select_from(AssignmentSubmission)
                    .where(
                        AssignmentSubmission.assignment_id.in_(a_ids),
                        AssignmentSubmission.status == "submitted",
                    )
                )
            ).scalar() or 0
        pending_grading = hw_pending + a_pending

    recent_activity = []
    if classrooms:
        items, _ = await list_audit_logs(db, classrooms[0].school_id, page=1, limit=5)
        recent_activity = [_serialize_audit(e) for e in items]

    return {
        "my_classrooms": len(classrooms),
        "my_students": students,
        "homework_pending": homework_pending,
        "pending_grading": pending_grading,
        "recent_activity": recent_activity,
    }


@router.get("/analytics/student")
async def student_analytics(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    memberships = (
        await db.execute(
            select(ClassroomMember).where(ClassroomMember.student_id == current_user.id)
        )
    ).scalars().all()
    classroom_ids = [m.classroom_id for m in memberships]
    today_start = datetime.combine(date.today(), datetime.min.time())
    today_end = today_start + timedelta(days=1)

    homework_today = 0
    upcoming_assignments = 0
    if classroom_ids:
        homework_today = (
            await db.execute(
                select(func.count())
                .select_from(Homework)
                .where(
                    Homework.classroom_id.in_(classroom_ids),
                    homework_active(),
                    Homework.created_at >= today_start,
                    Homework.created_at < today_end,
                )
            )
        ).scalar() or 0
        upcoming_assignments = (
            await db.execute(
                select(func.count())
                .select_from(ClassroomAssignment)
                .where(
                    ClassroomAssignment.classroom_id.in_(classroom_ids),
                    assignment_active(),
                    or_(
                        ClassroomAssignment.due_date.is_(None),
                        ClassroomAssignment.due_date >= datetime.utcnow(),
                    ),
                )
            )
        ).scalar() or 0

    pending_submissions = 0
    graded_submissions = 0
    if classroom_ids:
        hw_ids = (
            await db.execute(
                select(Homework.id).where(Homework.classroom_id.in_(classroom_ids), homework_active())
            )
        ).scalars().all()
        a_ids = (
            await db.execute(
                select(ClassroomAssignment.id).where(
                    ClassroomAssignment.classroom_id.in_(classroom_ids), assignment_active()
                )
            )
        ).scalars().all()
        if hw_ids:
            pending_submissions += (
                await db.execute(
                    select(func.count())
                    .select_from(HomeworkSubmission)
                    .where(
                        HomeworkSubmission.homework_id.in_(hw_ids),
                        HomeworkSubmission.student_id == current_user.id,
                        HomeworkSubmission.status == "submitted",
                    )
                )
            ).scalar() or 0
            graded_submissions += (
                await db.execute(
                    select(func.count())
                    .select_from(HomeworkSubmission)
                    .where(
                        HomeworkSubmission.homework_id.in_(hw_ids),
                        HomeworkSubmission.student_id == current_user.id,
                        HomeworkSubmission.status == "graded",
                    )
                )
            ).scalar() or 0
        if a_ids:
            pending_submissions += (
                await db.execute(
                    select(func.count())
                    .select_from(AssignmentSubmission)
                    .where(
                        AssignmentSubmission.assignment_id.in_(a_ids),
                        AssignmentSubmission.student_id == current_user.id,
                        AssignmentSubmission.status == "submitted",
                    )
                )
            ).scalar() or 0
            graded_submissions += (
                await db.execute(
                    select(func.count())
                    .select_from(AssignmentSubmission)
                    .where(
                        AssignmentSubmission.assignment_id.in_(a_ids),
                        AssignmentSubmission.student_id == current_user.id,
                        AssignmentSubmission.status == "graded",
                    )
                )
            ).scalar() or 0

    announcements = []
    if classroom_ids:
        ann = await db.execute(
            select(ClassroomAnnouncement)
            .where(ClassroomAnnouncement.classroom_id.in_(classroom_ids), announcement_active())
            .order_by(ClassroomAnnouncement.created_at.desc())
            .limit(5)
        )
        announcements = [
            {"id": str(a.id), "title": a.title, "created_at": a.created_at.isoformat() if a.created_at else None}
            for a in ann.scalars().all()
        ]

    return {
        "homework_today": homework_today,
        "upcoming_assignments": upcoming_assignments,
        "pending_submissions": pending_submissions,
        "graded_submissions": graded_submissions,
        "recent_announcements": announcements,
    }


# ─── Enhanced search ─────────────────────────────────────────────────

@router.get("/{school_id}/search")
async def school_entity_search(
    school_id: str,
    q: str = "",
    entity: str = Query("all", description="teachers|students|classrooms|subjects|years|homework|assignments|all"),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=50),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    school_uuid = _parse_uuid(school_id, "school_id")
    if not await can_view_institution_analytics(db, school_uuid, current_user.id):
        if not await is_approved_teacher(db, school_uuid, current_user.id):
            raise HTTPException(status_code=403, detail="Not authorized")
    query = (q or "").strip()
    pattern = f"%{query}%" if query else None
    results: dict[str, list] = {}
    offset = (page - 1) * limit

    if entity in ("all", "teachers"):
        stmt = (
            select(TeacherMembership, User)
            .join(User, User.id == TeacherMembership.user_id)
            .where(
                TeacherMembership.school_id == school_uuid,
                teacher_membership_active(),
                TeacherMembership.status == MEMBERSHIP_APPROVED,
            )
        )
        if pattern:
            stmt = stmt.where(or_(User.name.ilike(pattern), User.email.ilike(pattern)))
        rows = await db.execute(stmt.offset(offset).limit(limit))
        results["teachers"] = [
            {"user_id": str(m.user_id), "name": u.name, "email": u.email}
            for m, u in rows.all()
        ]

    if entity in ("all", "classrooms"):
        stmt = select(Classroom).where(Classroom.school_id == school_uuid, classroom_active(include_archived=True))
        if pattern:
            stmt = stmt.where(Classroom.name.ilike(pattern))
        rows = await db.execute(stmt.offset(offset).limit(limit))
        results["classrooms"] = [
            {"id": str(c.id), "name": c.name, "status": c.status}
            for c in rows.scalars().all()
        ]

    if entity in ("all", "subjects"):
        stmt = select(Subject).where(Subject.school_id == school_uuid, Subject.is_active.is_(True))
        if pattern:
            stmt = stmt.where(or_(Subject.name.ilike(pattern), Subject.code.ilike(pattern)))
        rows = await db.execute(stmt.offset(offset).limit(limit))
        results["subjects"] = [_serialize_subject(s) for s in rows.scalars().all()]

    if entity in ("all", "years"):
        stmt = select(AcademicYear).where(AcademicYear.school_id == school_uuid, AcademicYear.is_active.is_(True))
        if pattern:
            stmt = stmt.where(AcademicYear.name.ilike(pattern))
        rows = await db.execute(stmt.offset(offset).limit(limit))
        results["academic_years"] = [_serialize_academic_year(ay) for ay in rows.scalars().all()]

    if entity in ("all", "homework"):
        stmt = select(Homework).where(Homework.school_id == school_uuid, homework_active())
        if pattern:
            stmt = stmt.where(Homework.title.ilike(pattern))
        rows = await db.execute(stmt.offset(offset).limit(limit))
        results["homework"] = [
            {"id": str(h.id), "title": h.title, "classroom_id": str(h.classroom_id)}
            for h in rows.scalars().all()
        ]

    if entity in ("all", "assignments"):
        stmt = select(ClassroomAssignment).where(
            ClassroomAssignment.school_id == school_uuid, assignment_active()
        )
        if pattern:
            stmt = stmt.where(ClassroomAssignment.title.ilike(pattern))
        rows = await db.execute(stmt.offset(offset).limit(limit))
        results["assignments"] = [
            {"id": str(a.id), "title": a.title, "classroom_id": str(a.classroom_id)}
            for a in rows.scalars().all()
        ]

    if entity in ("all", "students"):
        stmt = (
            select(ClassroomMember, User)
            .join(User, User.id == ClassroomMember.student_id)
            .join(Classroom, Classroom.id == ClassroomMember.classroom_id)
            .where(Classroom.school_id == school_uuid, classroom_active())
        )
        if pattern:
            stmt = stmt.where(or_(User.name.ilike(pattern), User.email.ilike(pattern)))
        rows = await db.execute(stmt.offset(offset).limit(limit))
        results["students"] = [
            {"user_id": str(u.id), "name": u.name, "email": u.email}
            for _, u in rows.all()
        ]

    return {"query": query, "entity": entity, "page": page, "limit": limit, "results": results}


# ─── Soft-delete restore (admin) ─────────────────────────────────────

@router.post("/{school_id}/restore/{entity}/{entity_id}")
async def restore_soft_deleted(
    school_id: str,
    entity: str,
    entity_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    school_uuid = _parse_uuid(school_id, "school_id")
    eid = _parse_uuid(entity_id, "entity_id")
    await require_school_admin(db, school_uuid, current_user)
    model_map = {
        "homework": Homework,
        "teacher": TeacherMembership,
        "announcement": ClassroomAnnouncement,
        "assignment": ClassroomAssignment,
    }
    model = model_map.get(entity)
    if not model:
        raise HTTPException(status_code=400, detail="Unsupported entity type")
    row = await db.get(model, eid)
    if not row:
        raise HTTPException(status_code=404, detail="Record not found")
    row.is_active = True
    row.deleted_at = None
    await db.commit()
    return {"message": "Record restored"}
