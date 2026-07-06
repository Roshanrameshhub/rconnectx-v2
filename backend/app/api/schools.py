from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from typing import List, Optional
import logging
import secrets
import string
import uuid
from datetime import date, datetime
from uuid import UUID

from app.database import get_db
from app.models.school import (
    School,
    Classroom,
    Homework,
    HomeworkView,
    ClassroomMember,
    TeacherMembership,
    ClassroomAnnouncement,
    ClassroomAssignment,
    ClassroomAttendance,
    AcademicYear,
    InstitutionRole,
    ROLE_OWNER,
    CLASSROOM_STATUS_ACTIVE,
)
from app.models.user import User
from app.dependencies.auth import get_current_user
from app.services.school_audit import (
    ACTION_ANNOUNCEMENT_POSTED,
    ACTION_ASSIGNMENT_CREATED,
    ACTION_ATTENDANCE_PUBLISHED,
    ACTION_CLASSROOM_CREATED,
    ACTION_HOMEWORK_CREATED,
    ACTION_TEACHER_APPROVED,
    ACTION_TEACHER_REJECTED,
    ACTION_TEACHER_REMOVED,
    log_school_audit,
)
from app.services.school_notifications import (
    TYPE_ANNOUNCEMENT_CREATED,
    TYPE_ASSIGNMENT_CREATED,
    TYPE_ATTENDANCE_PUBLISHED,
    TYPE_HOMEWORK_POSTED,
    TYPE_TEACHER_APPROVED,
    TYPE_TEACHER_REJECTED,
    TYPE_TEACHER_REMOVED,
    notify_user,
)
from app.services.school_queries import (
    announcement_active,
    assignment_active,
    classroom_active,
    homework_active,
    school_active,
    teacher_membership_active,
)
from app.services.school_permissions import (
    MEMBERSHIP_APPROVED,
    MEMBERSHIP_REJECTED,
    MEMBERSHIP_REQUESTED,
    can_create_classroom,
    can_manage_classroom,
    get_teacher_membership,
    is_approved_teacher,
    is_school_admin,
    require_classroom_manager,
    require_school_admin,
    require_approved_teacher_or_admin,
    require_operational_classroom,
)

router = APIRouter(prefix="/schools", tags=["schools"])
logger = logging.getLogger(__name__)


def _parse_uuid(value: object, field_name: str) -> UUID:
    if value is None or value == "":
        raise HTTPException(status_code=400, detail=f"{field_name} is required")
    try:
        return UUID(str(value))
    except (ValueError, TypeError):
        raise HTTPException(status_code=400, detail=f"Invalid {field_name}")


def _parse_due_date(value: object) -> datetime | None:
    if value is None or value == "":
        return None
    if isinstance(value, datetime):
        return value
    if isinstance(value, date):
        return datetime.combine(value, datetime.min.time())
    if isinstance(value, str):
        raw = value.strip()
        if not raw:
            return None
        try:
            if "T" in raw:
                return datetime.fromisoformat(raw.replace("Z", "+00:00"))
            return datetime.strptime(raw, "%Y-%m-%d")
        except ValueError:
            raise HTTPException(
                status_code=400,
                detail="Invalid due_date format. Use YYYY-MM-DD.",
            )
    raise HTTPException(status_code=400, detail="Invalid due_date")


def _serialize_classroom(classroom: Classroom, *, student_count: int | None = None) -> dict:
    payload = {
        "id": str(classroom.id),
        "name": classroom.name,
        "grade": classroom.grade,
        "section": classroom.section,
        "join_code": classroom.join_code,
        "teacher_id": str(classroom.teacher_id),
        "school_id": str(classroom.school_id),
        "status": getattr(classroom, "status", CLASSROOM_STATUS_ACTIVE),
        "academic_year_id": str(classroom.academic_year_id) if getattr(classroom, "academic_year_id", None) else None,
        "created_at": classroom.created_at.isoformat() if classroom.created_at else None,
    }
    if student_count is not None:
        payload["student_count"] = student_count
    return payload


async def _classroom_student_count(db: AsyncSession, classroom_id) -> int:
    result = await db.execute(
        select(func.count())
        .select_from(ClassroomMember)
        .where(ClassroomMember.classroom_id == classroom_id)
    )
    return result.scalar() or 0


def _serialize_school(school: School) -> dict:
    return {
        "id": str(school.id),
        "name": school.name,
        "address": school.address,
        "verification_status": school.verification_status,
        "created_at": school.created_at.isoformat() if school.created_at else None,
        "admin_id": str(school.admin_id) if school.admin_id else None,
    }


def _serialize_teacher_membership(
    membership: TeacherMembership, user: User | None = None
) -> dict:
    payload = {
        "id": str(membership.id),
        "school_id": str(membership.school_id),
        "user_id": str(membership.user_id),
        "status": membership.status,
        "joined_at": membership.joined_at.isoformat() if membership.joined_at else None,
        "approved_by": str(membership.approved_by) if membership.approved_by else None,
        "created_at": membership.created_at.isoformat() if membership.created_at else None,
    }
    if user:
        payload["user"] = {
            "id": str(user.id),
            "name": user.name,
            "email": user.email,
            "role": user.role,
        }
    return payload


def _serialize_homework(hw: Homework) -> dict:
    return {
        "id": str(hw.id),
        "title": hw.title,
        "description": hw.description,
        "due_date": hw.due_date.isoformat() if hw.due_date else None,
        "created_at": hw.created_at.isoformat() if hw.created_at else None,
        "classroom_id": str(hw.classroom_id),
        "school_id": str(hw.school_id) if hw.school_id else None,
        "teacher_id": str(hw.teacher_id),
        "created_by": str(hw.created_by) if hw.created_by else None,
    }


async def _generate_join_code(db: AsyncSession) -> str:
    for _ in range(10):
        code = "".join(secrets.choice(string.ascii_uppercase + string.digits) for _ in range(8))
        existing = await db.execute(select(Classroom).where(Classroom.join_code == code))
        if not existing.scalar_one_or_none():
            return code
    raise HTTPException(status_code=500, detail="Could not generate join code")


# ─── SCHOOL ENDPOINTS ────────────────────────────────────────────────

@router.get("/my-schools")
async def get_my_schools(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get all schools where the user is admin"""
    result = await db.execute(
        select(School).where(School.admin_id == current_user.id, school_active())
    )
    schools = result.scalars().all()
    
    return {
        "schools": [_serialize_school(s) for s in schools]
    }


@router.get("/search")
async def search_schools(
    q: str = "",
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Search institutions for teacher join requests."""
    query = (q or "").strip()
    stmt = select(School).where(school_active()).order_by(School.created_at.desc()).limit(25)
    if query:
        pattern = f"%{query}%"
        stmt = stmt.where(School.name.ilike(pattern) | School.address.ilike(pattern))
    result = await db.execute(stmt)
    schools = result.scalars().all()
    items = []
    for school in schools:
        membership = await get_teacher_membership(db, school.id, current_user.id)
        items.append(
            {
                **_serialize_school(school),
                "is_admin": school.admin_id == current_user.id,
                "membership_status": membership.status if membership else None,
            }
        )
    return {"schools": items}


@router.get("/me/context")
async def get_school_context(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Role-aware school module context for the current user."""
    admin_result = await db.execute(
        select(School).where(School.admin_id == current_user.id, school_active())
    )
    admin_schools = [_serialize_school(s) for s in admin_result.scalars().all()]

    teacher_result = await db.execute(
        select(TeacherMembership, School)
        .join(School, School.id == TeacherMembership.school_id)
        .where(
            TeacherMembership.user_id == current_user.id,
            TeacherMembership.status == MEMBERSHIP_APPROVED,
            teacher_membership_active(),
        )
    )
    teacher_schools = [
        {**_serialize_school(school), "membership_id": str(membership.id)}
        for membership, school in teacher_result.all()
    ]

    pending_result = await db.execute(
        select(TeacherMembership, School)
        .join(School, School.id == TeacherMembership.school_id)
        .where(
            TeacherMembership.user_id == current_user.id,
            TeacherMembership.status == MEMBERSHIP_REQUESTED,
            teacher_membership_active(),
        )
    )
    pending_requests = [
        {**_serialize_teacher_membership(m), "school": _serialize_school(school)}
        for m, school in pending_result.all()
    ]

    teaching_result = await db.execute(
        select(Classroom)
        .where(Classroom.teacher_id == current_user.id, classroom_active(include_archived=True))
        .order_by(Classroom.created_at.desc())
    )
    teaching_classrooms = [
        {
            **_serialize_classroom(c),
            "student_count": await _classroom_student_count(db, c.id),
        }
        for c in teaching_result.scalars().all()
    ]

    student_result = await db.execute(
        select(Classroom, ClassroomMember.joined_at)
        .join(ClassroomMember, ClassroomMember.classroom_id == Classroom.id)
        .where(
            ClassroomMember.student_id == current_user.id,
            classroom_active(include_archived=True),
        )
        .order_by(ClassroomMember.joined_at.desc())
    )
    student_classrooms = [
        {
            **_serialize_classroom(classroom),
            "student_count": await _classroom_student_count(db, classroom.id),
            "joined_at": joined_at.isoformat() if joined_at else None,
        }
        for classroom, joined_at in student_result.all()
    ]

    return {
        "admin_schools": admin_schools,
        "teacher_schools": teacher_schools,
        "pending_teacher_requests": pending_requests,
        "teaching_classrooms": teaching_classrooms,
        "student_classrooms": student_classrooms,
        "is_institution_admin": len(admin_schools) > 0,
        "is_approved_teacher": len(teacher_schools) > 0,
        "is_student": len(student_classrooms) > 0,
    }


@router.get("/my-teacher-schools")
async def get_my_teacher_schools(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(TeacherMembership, School)
        .join(School, School.id == TeacherMembership.school_id)
        .where(
            TeacherMembership.user_id == current_user.id,
            TeacherMembership.status == MEMBERSHIP_APPROVED,
            teacher_membership_active(),
        )
    )
    return {
        "schools": [
            {**_serialize_school(school), "membership": _serialize_teacher_membership(membership)}
            for membership, school in result.all()
        ]
    }


@router.get("/my-teaching-classrooms")
async def get_my_teaching_classrooms(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Classroom)
        .where(Classroom.teacher_id == current_user.id, classroom_active(include_archived=True))
        .order_by(Classroom.created_at.desc())
    )
    classrooms = result.scalars().all()
    return {
        "classrooms": [
            {**_serialize_classroom(c), "student_count": await _classroom_student_count(db, c.id)}
            for c in classrooms
        ]
    }


@router.get("/my-classrooms/homework")
async def get_student_homework(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Homework visible to students in classrooms they joined."""
    member_result = await db.execute(
        select(ClassroomMember.classroom_id).where(ClassroomMember.student_id == current_user.id)
    )
    classroom_ids = [row[0] for row in member_result.all()]
    if not classroom_ids:
        return {"homework": []}
    hw_result = await db.execute(
        select(Homework)
        .where(Homework.classroom_id.in_(classroom_ids), homework_active())
        .order_by(Homework.created_at.desc())
    )
    return {"homework": [_serialize_homework(h) for h in hw_result.scalars().all()]}


@router.post("/create")
async def create_school(
    school: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create a new school"""
    
    # Check if user already owns a school
    existing = await db.execute(
        select(School).where(School.admin_id == current_user.id)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="You already own a school")
    
    db_school = School(
        id=uuid.uuid4(),
        name=school.get("name"),
        address=school.get("address", ""),
        admin_id=current_user.id,
        created_by=current_user.id,
        verification_status="pending",
        created_at=datetime.utcnow(),
    )

    db.add(db_school)
    db.add(
        InstitutionRole(
            id=uuid.uuid4(),
            school_id=db_school.id,
            user_id=current_user.id,
            role=ROLE_OWNER,
            created_at=datetime.utcnow(),
        )
    )
    year_name = f"{datetime.utcnow().year}-{str(datetime.utcnow().year + 1)[-2:]}"
    db.add(
        AcademicYear(
            id=uuid.uuid4(),
            school_id=db_school.id,
            name=year_name,
            is_current=True,
            created_at=datetime.utcnow(),
        )
    )
    await db.commit()
    await db.refresh(db_school)
    
    return {
        "message": "School created successfully",
        "school": {
            "id": str(db_school.id),
            "name": db_school.name,
            "address": db_school.address,
            "verification_status": db_school.verification_status
        }
    }


@router.post("/classroom/join")
async def join_classroom(
    data: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Join a classroom using its join code."""
    join_code = (data.get("join_code") or "").strip().upper()
    if not join_code:
        raise HTTPException(status_code=400, detail="Join code is required")

    result = await db.execute(select(Classroom).where(Classroom.join_code == join_code))
    classroom = result.scalar_one_or_none()
    if not classroom:
        raise HTTPException(status_code=404, detail="Invalid join code")
    await require_operational_classroom(classroom)

    existing = await db.execute(
        select(ClassroomMember).where(
            ClassroomMember.classroom_id == classroom.id,
            ClassroomMember.student_id == current_user.id,
        )
    )
    if existing.scalar_one_or_none():
        return {
            "message": "Already joined this classroom",
            "classroom": {
                **_serialize_classroom(classroom),
                "student_count": await _classroom_student_count(db, classroom.id),
            },
        }

    member = ClassroomMember(
        id=uuid.uuid4(),
        classroom_id=classroom.id,
        student_id=current_user.id,
        joined_at=datetime.utcnow(),
    )
    db.add(member)
    await db.commit()

    return {
        "message": "Joined classroom successfully",
        "classroom": {
            **_serialize_classroom(classroom),
            "student_count": await _classroom_student_count(db, classroom.id),
        },
    }


@router.get("/my-classrooms")
async def get_my_classrooms(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get classrooms the current user has joined as a student."""
    result = await db.execute(
        select(Classroom, ClassroomMember.joined_at)
        .join(ClassroomMember, ClassroomMember.classroom_id == Classroom.id)
        .where(ClassroomMember.student_id == current_user.id)
        .order_by(ClassroomMember.joined_at.desc())
    )
    rows = result.all()
    classrooms = []
    for classroom, joined_at in rows:
        classrooms.append(
            {
                **_serialize_classroom(classroom),
                "student_count": await _classroom_student_count(db, classroom.id),
                "joined_at": joined_at.isoformat() if joined_at else None,
            }
        )
    return {"classrooms": classrooms}


@router.get("/{school_id}")
async def get_school(
    school_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get a single school by ID"""
    school_uuid = _parse_uuid(school_id, "school_id")
    result = await db.execute(
        select(School).where(School.id == school_uuid)
    )
    school = result.scalar_one_or_none()
    
    if not school:
        raise HTTPException(status_code=404, detail="School not found")

    membership = await get_teacher_membership(db, school.id, current_user.id)
    return {
        **_serialize_school(school),
        "is_admin": school.admin_id == current_user.id,
        "membership_status": membership.status if membership else None,
    }


# ─── TEACHER MEMBERSHIP ────────────────────────────────────────────────

@router.post("/{school_id}/teachers/request")
async def request_teacher_membership(
    school_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    school_uuid = _parse_uuid(school_id, "school_id")
    school = await db.get(School, school_uuid)
    if not school:
        raise HTTPException(status_code=404, detail="School not found")
    if school.admin_id == current_user.id:
        raise HTTPException(status_code=400, detail="Institution admins do not need to request teacher access")

    existing = await get_teacher_membership(db, school_uuid, current_user.id)
    if existing:
        if existing.status == MEMBERSHIP_APPROVED:
            return {"message": "Already an approved teacher", "membership": _serialize_teacher_membership(existing)}
        if existing.status == MEMBERSHIP_REQUESTED:
            return {"message": "Request already pending", "membership": _serialize_teacher_membership(existing)}
        existing.status = MEMBERSHIP_REQUESTED
        existing.approved_by = None
        existing.joined_at = None
        await db.commit()
        await db.refresh(existing)
        return {"message": "Teacher request resubmitted", "membership": _serialize_teacher_membership(existing)}

    membership = TeacherMembership(
        id=uuid.uuid4(),
        school_id=school_uuid,
        user_id=current_user.id,
        status=MEMBERSHIP_REQUESTED,
        created_at=datetime.utcnow(),
    )
    db.add(membership)
    await db.commit()
    await db.refresh(membership)
    return {"message": "Teacher request submitted", "membership": _serialize_teacher_membership(membership)}


@router.get("/{school_id}/teachers/requests")
async def list_teacher_requests(
    school_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    school_uuid = _parse_uuid(school_id, "school_id")
    await require_school_admin(db, school_uuid, current_user)
    result = await db.execute(
        select(TeacherMembership, User)
        .join(User, User.id == TeacherMembership.user_id)
        .where(
            TeacherMembership.school_id == school_uuid,
            TeacherMembership.status == MEMBERSHIP_REQUESTED,
            teacher_membership_active(),
        )
        .order_by(TeacherMembership.created_at.desc())
    )
    return {
        "requests": [
            _serialize_teacher_membership(membership, user)
            for membership, user in result.all()
        ]
    }


@router.get("/{school_id}/teachers")
async def list_teachers(
    school_id: str,
    status: Optional[str] = MEMBERSHIP_APPROVED,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    school_uuid = _parse_uuid(school_id, "school_id")
    school = await require_school_admin(db, school_uuid, current_user)
    stmt = (
        select(TeacherMembership, User)
        .join(User, User.id == TeacherMembership.user_id)
        .where(TeacherMembership.school_id == school_uuid, teacher_membership_active())
    )
    if status:
        stmt = stmt.where(TeacherMembership.status == status)
    result = await db.execute(stmt.order_by(TeacherMembership.created_at.desc()))
    return {
        "school": _serialize_school(school),
        "teachers": [
            _serialize_teacher_membership(membership, user)
            for membership, user in result.all()
        ],
    }


@router.post("/{school_id}/teachers/{user_id}/approve")
async def approve_teacher(
    school_id: str,
    user_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    school_uuid = _parse_uuid(school_id, "school_id")
    teacher_uuid = _parse_uuid(user_id, "user_id")
    await require_school_admin(db, school_uuid, current_user)
    membership = await get_teacher_membership(db, school_uuid, teacher_uuid)
    if not membership:
        raise HTTPException(status_code=404, detail="Teacher request not found")
    membership.status = MEMBERSHIP_APPROVED
    membership.joined_at = datetime.utcnow()
    membership.approved_by = current_user.id
    await log_school_audit(
        db,
        school_id=school_uuid,
        user_id=current_user.id,
        action=ACTION_TEACHER_APPROVED,
        entity="teacher_membership",
        entity_id=membership.id,
        metadata={"teacher_user_id": str(teacher_uuid)},
    )
    await notify_user(
        db,
        user_id=teacher_uuid,
        school_id=school_uuid,
        notification_type=TYPE_TEACHER_APPROVED,
        title="Teacher request approved",
        message="You can now create and manage classrooms at this institution.",
    )
    await db.commit()
    await db.refresh(membership)
    return {"message": "Teacher approved", "membership": _serialize_teacher_membership(membership)}


@router.post("/{school_id}/teachers/{user_id}/reject")
async def reject_teacher(
    school_id: str,
    user_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    school_uuid = _parse_uuid(school_id, "school_id")
    teacher_uuid = _parse_uuid(user_id, "user_id")
    await require_school_admin(db, school_uuid, current_user)
    membership = await get_teacher_membership(db, school_uuid, teacher_uuid)
    if not membership:
        raise HTTPException(status_code=404, detail="Teacher request not found")
    membership.status = MEMBERSHIP_REJECTED
    membership.approved_by = current_user.id
    await log_school_audit(
        db,
        school_id=school_uuid,
        user_id=current_user.id,
        action=ACTION_TEACHER_REJECTED,
        entity="teacher_membership",
        entity_id=membership.id,
        metadata={"teacher_user_id": str(teacher_uuid)},
    )
    await notify_user(
        db,
        user_id=teacher_uuid,
        school_id=school_uuid,
        notification_type=TYPE_TEACHER_REJECTED,
        title="Teacher request rejected",
        message="Your request to join this institution was not approved.",
    )
    await db.commit()
    await db.refresh(membership)
    return {"message": "Teacher request rejected", "membership": _serialize_teacher_membership(membership)}


@router.delete("/{school_id}/teachers/{user_id}")
async def remove_teacher(
    school_id: str,
    user_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    school_uuid = _parse_uuid(school_id, "school_id")
    teacher_uuid = _parse_uuid(user_id, "user_id")
    await require_school_admin(db, school_uuid, current_user)
    membership = await get_teacher_membership(db, school_uuid, teacher_uuid)
    if not membership:
        raise HTTPException(status_code=404, detail="Teacher membership not found")
    membership.is_active = False
    membership.deleted_at = datetime.utcnow()
    await log_school_audit(
        db,
        school_id=school_uuid,
        user_id=current_user.id,
        action=ACTION_TEACHER_REMOVED,
        entity="teacher_membership",
        entity_id=membership.id,
        metadata={"teacher_user_id": str(teacher_uuid)},
    )
    await notify_user(
        db,
        user_id=teacher_uuid,
        school_id=school_uuid,
        notification_type=TYPE_TEACHER_REMOVED,
        title="Removed from institution",
        message="Your teacher access at this institution has been removed.",
    )
    await db.commit()
    return {"message": "Teacher removed from institution"}


# ─── CLASSROOM ENDPOINTS ─────────────────────────────────────────────

@router.get("/{school_id}/classrooms")
async def get_classrooms(
    school_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get all classrooms in a school (admin sees all; teachers see own)."""
    school_uuid = _parse_uuid(school_id, "school_id")
    school = await db.get(School, school_uuid)
    if not school:
        raise HTTPException(status_code=404, detail="School not found")

    admin = school.admin_id == current_user.id
    approved = await is_approved_teacher(db, school_uuid, current_user.id)
    if not admin and not approved:
        raise HTTPException(status_code=403, detail="Not authorized to view school classrooms")

    stmt = select(Classroom).where(Classroom.school_id == school_uuid, classroom_active(include_archived=True))
    if not admin:
        stmt = stmt.where(Classroom.teacher_id == current_user.id)
    result = await db.execute(stmt.order_by(Classroom.created_at.desc()))
    classrooms = result.scalars().all()
    
    return {
        "classrooms": [
            {
                **_serialize_classroom(c),
                "student_count": await _classroom_student_count(db, c.id),
                "is_owner": c.teacher_id == current_user.id,
            }
            for c in classrooms
        ]
    }


@router.post("/{school_id}/classrooms/create")
async def create_classroom(
    school_id: str,
    data: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create a classroom — approved teachers and admins only. Creator owns the classroom."""
    school_uuid = _parse_uuid(school_id, "school_id")
    school_result = await db.execute(select(School).where(School.id == school_uuid))
    school = school_result.scalar_one_or_none()
    
    if not school:
        raise HTTPException(status_code=404, detail="School not found")
    
    if not await can_create_classroom(db, school, current_user):
        raise HTTPException(
            status_code=403,
            detail="Request teacher approval before creating classrooms in this institution",
        )

    name = (data.get("name") or "").strip()
    if not name:
        raise HTTPException(status_code=400, detail="Classroom name is required")

    join_code = await _generate_join_code(db)

    year_result = await db.execute(
        select(AcademicYear).where(
            AcademicYear.school_id == school_uuid,
            AcademicYear.is_current.is_(True),
            AcademicYear.is_active.is_(True),
        )
    )
    current_year = year_result.scalar_one_or_none()
    
    classroom = Classroom(
        id=uuid.uuid4(),
        name=name,
        school_id=school_uuid,
        teacher_id=current_user.id,
        academic_year_id=current_year.id if current_year else None,
        grade=data.get("grade"),
        section=data.get("section"),
        join_code=join_code,
        status=CLASSROOM_STATUS_ACTIVE,
        created_at=datetime.utcnow(),
    )
    
    db.add(classroom)
    await log_school_audit(
        db,
        school_id=school_uuid,
        user_id=current_user.id,
        action=ACTION_CLASSROOM_CREATED,
        entity="classroom",
        entity_id=classroom.id,
        metadata={"name": name},
    )
    await db.commit()
    await db.refresh(classroom)
    
    return {
        "message": "Classroom created successfully",
        "classroom": _serialize_classroom(classroom, student_count=0),
    }


@router.get("/classrooms/{classroom_id}")
async def get_classroom(
    classroom_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get a single classroom by ID"""
    result = await db.execute(
        select(Classroom).where(Classroom.id == classroom_id)
    )
    classroom = result.scalar_one_or_none()
    
    if not classroom:
        raise HTTPException(status_code=404, detail="Classroom not found")
    
    return {
        "id": str(classroom.id),
        "name": classroom.name,
        "school_id": str(classroom.school_id),
        "teacher_id": str(classroom.teacher_id),
        "grade": classroom.grade,
        "section": classroom.section,
        "join_code": classroom.join_code,
        "created_at": classroom.created_at.isoformat() if classroom.created_at else None
    }


# ─── HOMEWORK ENDPOINTS ──────────────────────────────────────────────

@router.get("/{school_id}/homework")
async def get_homework(
    school_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get homework in a school (admin: all; teacher: own classrooms)."""
    school_uuid = _parse_uuid(school_id, "school_id")
    school = await db.get(School, school_uuid)
    if not school:
        raise HTTPException(status_code=404, detail="School not found")

    admin = school.admin_id == current_user.id
    approved = await is_approved_teacher(db, school_uuid, current_user.id)
    if not admin and not approved:
        raise HTTPException(status_code=403, detail="Not authorized to view school homework")

    classrooms_stmt = select(Classroom.id).where(Classroom.school_id == school_uuid)
    if not admin:
        classrooms_stmt = classrooms_stmt.where(Classroom.teacher_id == current_user.id)
    classrooms_result = await db.execute(classrooms_stmt)
    classroom_ids = [row[0] for row in classrooms_result.all()]
    
    if not classroom_ids:
        return {"homework": []}
    
    # Get homework for these classrooms
    result = await db.execute(
        select(Homework).where(Homework.classroom_id.in_(classroom_ids), homework_active())
    )
    homework = result.scalars().all()
    
    return {
        "homework": [_serialize_homework(h) for h in homework]
    }


@router.post("/homework/create")
async def create_homework(
    data: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Create homework for a classroom"""
    title = (data.get("title") or "").strip()
    if not title:
        raise HTTPException(status_code=400, detail="Title is required")

    classroom_uuid = _parse_uuid(data.get("classroom_id"), "classroom_id")
    due_date = _parse_due_date(data.get("due_date"))

    classroom_result = await db.execute(
        select(Classroom).where(Classroom.id == classroom_uuid)
    )
    classroom = classroom_result.scalar_one_or_none()

    if not classroom:
        raise HTTPException(status_code=404, detail="Classroom not found")

    await require_classroom_manager(db, classroom, current_user)
    await require_operational_classroom(classroom)

    subject_uuid = None
    if data.get("subject_id"):
        subject_uuid = _parse_uuid(data.get("subject_id"), "subject_id")

    homework = Homework(
        id=uuid.uuid4(),
        title=title,
        description=(data.get("description") or "").strip(),
        classroom_id=classroom_uuid,
        school_id=classroom.school_id,
        subject_id=subject_uuid,
        teacher_id=classroom.teacher_id,
        created_by=current_user.id,
        due_date=due_date,
        attachments=data.get("attachments") or [],
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow(),
    )

    try:
        db.add(homework)
        await log_school_audit(
            db,
            school_id=classroom.school_id,
            user_id=current_user.id,
            action=ACTION_HOMEWORK_CREATED,
            entity="homework",
            entity_id=homework.id,
            metadata={"title": title, "classroom_id": str(classroom_uuid)},
        )
        members = await db.execute(
            select(ClassroomMember.student_id).where(ClassroomMember.classroom_id == classroom_uuid)
        )
        for (student_id,) in members.all():
            await notify_user(
                db,
                user_id=student_id,
                school_id=classroom.school_id,
                notification_type=TYPE_HOMEWORK_POSTED,
                title="New homework posted",
                message=title,
                metadata={"homework_id": str(homework.id), "classroom_id": str(classroom_uuid)},
            )
        await db.commit()
        await db.refresh(homework)
    except IntegrityError as exc:
        await db.rollback()
        logger.error("Homework create integrity error: %s", exc)
        raise HTTPException(
            status_code=409,
            detail="Could not create homework due to a data conflict",
        ) from exc
    except SQLAlchemyError as exc:
        await db.rollback()
        logger.exception("Homework create database error")
        raise HTTPException(
            status_code=500,
            detail="Failed to create homework",
        ) from exc

    return {
        "message": "Homework posted successfully",
        "homework": _serialize_homework(homework),
    }


@router.get("/homework/{homework_id}")
async def get_homework_item(
    homework_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get a single homework by ID"""
    result = await db.execute(
        select(Homework).where(Homework.id == homework_id)
    )
    homework = result.scalar_one_or_none()
    
    if not homework:
        raise HTTPException(status_code=404, detail="Homework not found")
    
    return {
        "id": str(homework.id),
        "title": homework.title,
        "description": homework.description,
        "due_date": homework.due_date.isoformat() if homework.due_date else None,
        "classroom_id": str(homework.classroom_id),
        "teacher_id": str(homework.teacher_id),
        "created_at": homework.created_at.isoformat() if homework.created_at else None,
        "updated_at": homework.updated_at.isoformat() if homework.updated_at else None
    }


# ─── STUDENT TRACKING ENDPOINTS ──────────────────────────────────────

@router.get("/{school_id}/students/tracking")
async def get_student_tracking(
    school_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get student engagement tracking for a school (institution admin only)."""
    school_uuid = _parse_uuid(school_id, "school_id")
    await require_school_admin(db, school_uuid, current_user)
    
    classrooms_result = await db.execute(
        select(Classroom.id).where(Classroom.school_id == school_uuid)
    )
    classroom_ids = [row[0] for row in classrooms_result.all()]
    
    if not classroom_ids:
        return {"students": []}
    
    # Get all homework in these classrooms
    homework_result = await db.execute(
        select(Homework.id).where(Homework.classroom_id.in_(classroom_ids))
    )
    homework_ids = [str(row[0]) for row in homework_result.all()]
    
    if not homework_ids:
        return {"students": []}
    
    # Get views for these homework
    views_result = await db.execute(
        select(HomeworkView).where(HomeworkView.homework_id.in_(homework_ids))
    )
    views = views_result.scalars().all()
    
    # Group by student
    student_data = {}
    for view in views:
        student_id = str(view.student_id)
        if student_id not in student_data:
            student_data[student_id] = {
                "student_id": student_id,
                "homework_viewed": 0,
                "total_time_spent": 0,
                "last_viewed": view.last_viewed.isoformat() if view.last_viewed else None
            }
        student_data[student_id]["homework_viewed"] += 1
        student_data[student_id]["total_time_spent"] += view.time_spent or 0
        if view.last_viewed and (not student_data[student_id]["last_viewed"] or view.last_viewed > student_data[student_id]["last_viewed"]):
            student_data[student_id]["last_viewed"] = view.last_viewed.isoformat()
    
    return {"students": list(student_data.values())}


@router.post("/homework/{homework_id}/track")
async def track_homework_view(
    homework_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Track when a student views homework"""
    
    # Check if homework exists
    homework_result = await db.execute(
        select(Homework).where(Homework.id == homework_id)
    )
    homework = homework_result.scalar_one_or_none()
    
    if not homework:
        raise HTTPException(status_code=404, detail="Homework not found")
    
    # Check or create view record
    view_result = await db.execute(
        select(HomeworkView).where(
            HomeworkView.homework_id == homework_id,
            HomeworkView.student_id == current_user.id
        )
    )
    view = view_result.scalar_one_or_none()
    
    if view:
        view.view_count = (view.view_count or 0) + 1
        view.last_viewed = datetime.utcnow()
        view.time_spent = (view.time_spent or 0) + 30  # Assume 30 seconds per view
    else:
        view = HomeworkView(
            id=uuid.uuid4(),
            homework_id=homework_id,
            student_id=current_user.id,
            view_count=1,
            time_spent=30,
            viewed_at=datetime.utcnow(),
            last_viewed=datetime.utcnow()
        )
        db.add(view)
    
    await db.commit()
    
    return {"message": "View tracked successfully"}


@router.get("/homework/{homework_id}/views")
async def get_homework_views(
    homework_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get all views for a homework (teacher only)"""
    
    # Check if homework exists
    homework_result = await db.execute(
        select(Homework).where(Homework.id == homework_id)
    )
    homework = homework_result.scalar_one_or_none()
    
    if not homework:
        raise HTTPException(status_code=404, detail="Homework not found")
    
    # Verify teacher
    if homework.teacher_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    # Get all views
    views_result = await db.execute(
        select(HomeworkView).where(HomeworkView.homework_id == homework_id)
    )
    views = views_result.scalars().all()
    
    return {
        "homework_id": str(homework_id),
        "homework_title": homework.title,
        "total_views": len(views),
        "views": [
            {
                "student_id": str(v.student_id),
                "view_count": v.view_count,
                "time_spent": v.time_spent,
                "viewed_at": v.viewed_at.isoformat() if v.viewed_at else None,
                "last_viewed": v.last_viewed.isoformat() if v.last_viewed else None
            }
            for v in views
        ]
    }


# ─── CLASSROOM RESOURCES (announcements, assignments, attendance) ─────

async def _get_classroom_or_404(db: AsyncSession, classroom_id: str) -> Classroom:
    classroom_uuid = _parse_uuid(classroom_id, "classroom_id")
    classroom = await db.get(Classroom, classroom_uuid)
    if not classroom:
        raise HTTPException(status_code=404, detail="Classroom not found")
    return classroom


@router.get("/classrooms/{classroom_id}/announcements")
async def list_announcements(
    classroom_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    classroom = await _get_classroom_or_404(db, classroom_id)
    result = await db.execute(
        select(ClassroomAnnouncement)
        .where(ClassroomAnnouncement.classroom_id == classroom.id, announcement_active())
        .order_by(ClassroomAnnouncement.created_at.desc())
    )
    return {
        "announcements": [
            {
                "id": str(a.id),
                "title": a.title,
                "content": a.content,
                "classroom_id": str(a.classroom_id),
                "teacher_id": str(a.teacher_id),
                "created_at": a.created_at.isoformat() if a.created_at else None,
            }
            for a in result.scalars().all()
        ]
    }


@router.post("/classrooms/{classroom_id}/announcements")
async def create_announcement(
    classroom_id: str,
    data: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    classroom = await _get_classroom_or_404(db, classroom_id)
    await require_classroom_manager(db, classroom, current_user)
    await require_operational_classroom(classroom)
    title = (data.get("title") or "").strip()
    if not title:
        raise HTTPException(status_code=400, detail="Title is required")
    item = ClassroomAnnouncement(
        id=uuid.uuid4(),
        classroom_id=classroom.id,
        school_id=classroom.school_id,
        teacher_id=classroom.teacher_id,
        created_by=current_user.id,
        title=title,
        content=(data.get("content") or "").strip(),
        created_at=datetime.utcnow(),
    )
    db.add(item)
    await log_school_audit(
        db,
        school_id=classroom.school_id,
        user_id=current_user.id,
        action=ACTION_ANNOUNCEMENT_POSTED,
        entity="announcement",
        entity_id=item.id,
        metadata={"title": title},
    )
    members = await db.execute(
        select(ClassroomMember.student_id).where(ClassroomMember.classroom_id == classroom.id)
    )
    for (student_id,) in members.all():
        await notify_user(
            db,
            user_id=student_id,
            school_id=classroom.school_id,
            notification_type=TYPE_ANNOUNCEMENT_CREATED,
            title="New announcement",
            message=title,
        )
    await db.commit()
    await db.refresh(item)
    return {"message": "Announcement posted", "id": str(item.id)}


@router.get("/classrooms/{classroom_id}/assignments")
async def list_assignments(
    classroom_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    classroom = await _get_classroom_or_404(db, classroom_id)
    result = await db.execute(
        select(ClassroomAssignment)
        .where(ClassroomAssignment.classroom_id == classroom.id, assignment_active())
        .order_by(ClassroomAssignment.created_at.desc())
    )
    return {
        "assignments": [
            {
                "id": str(a.id),
                "title": a.title,
                "description": a.description,
                "due_date": a.due_date.isoformat() if a.due_date else None,
                "classroom_id": str(a.classroom_id),
                "created_at": a.created_at.isoformat() if a.created_at else None,
            }
            for a in result.scalars().all()
        ]
    }


@router.post("/classrooms/{classroom_id}/assignments")
async def create_assignment(
    classroom_id: str,
    data: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    classroom = await _get_classroom_or_404(db, classroom_id)
    await require_classroom_manager(db, classroom, current_user)
    await require_operational_classroom(classroom)
    title = (data.get("title") or "").strip()
    if not title:
        raise HTTPException(status_code=400, detail="Title is required")
    item = ClassroomAssignment(
        id=uuid.uuid4(),
        classroom_id=classroom.id,
        school_id=classroom.school_id,
        teacher_id=classroom.teacher_id,
        created_by=current_user.id,
        title=title,
        description=(data.get("description") or "").strip(),
        due_date=_parse_due_date(data.get("due_date")),
        created_at=datetime.utcnow(),
    )
    db.add(item)
    await log_school_audit(
        db,
        school_id=classroom.school_id,
        user_id=current_user.id,
        action=ACTION_ASSIGNMENT_CREATED,
        entity="assignment",
        entity_id=item.id,
        metadata={"title": title},
    )
    members = await db.execute(
        select(ClassroomMember.student_id).where(ClassroomMember.classroom_id == classroom.id)
    )
    for (student_id,) in members.all():
        await notify_user(
            db,
            user_id=student_id,
            school_id=classroom.school_id,
            notification_type=TYPE_ASSIGNMENT_CREATED,
            title="New assignment",
            message=title,
        )
    await db.commit()
    await db.refresh(item)
    return {"message": "Assignment created", "id": str(item.id)}


@router.get("/classrooms/{classroom_id}/attendance")
async def list_attendance(
    classroom_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    classroom = await _get_classroom_or_404(db, classroom_id)
    result = await db.execute(
        select(ClassroomAttendance)
        .where(ClassroomAttendance.classroom_id == classroom.id)
        .order_by(ClassroomAttendance.session_date.desc())
    )
    return {
        "attendance": [
            {
                "id": str(a.id),
                "session_date": a.session_date.isoformat() if a.session_date else None,
                "notes": a.notes,
                "present_student_ids": a.present_student_ids or [],
                "created_at": a.created_at.isoformat() if a.created_at else None,
            }
            for a in result.scalars().all()
        ]
    }


@router.post("/classrooms/{classroom_id}/attendance")
async def create_attendance(
    classroom_id: str,
    data: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    classroom = await _get_classroom_or_404(db, classroom_id)
    await require_classroom_manager(db, classroom, current_user)
    session_date = _parse_due_date(data.get("session_date"))
    if not session_date:
        raise HTTPException(status_code=400, detail="session_date is required")
    item = ClassroomAttendance(
        id=uuid.uuid4(),
        classroom_id=classroom.id,
        school_id=classroom.school_id,
        teacher_id=classroom.teacher_id,
        created_by=current_user.id,
        session_date=session_date,
        notes=(data.get("notes") or "").strip(),
        present_student_ids=data.get("present_student_ids") or [],
        created_at=datetime.utcnow(),
    )
    db.add(item)
    await log_school_audit(
        db,
        school_id=classroom.school_id,
        user_id=current_user.id,
        action=ACTION_ATTENDANCE_PUBLISHED,
        entity="attendance",
        entity_id=item.id,
        metadata={"session_date": session_date.isoformat()},
    )
    present_ids = data.get("present_student_ids") or []
    for student_id in present_ids:
        try:
            sid = _parse_uuid(student_id, "student_id")
        except HTTPException:
            continue
        await notify_user(
            db,
            user_id=sid,
            school_id=classroom.school_id,
            notification_type=TYPE_ATTENDANCE_PUBLISHED,
            title="Attendance published",
            message=f"Attendance recorded for {session_date.date().isoformat()}",
        )
    await db.commit()
    await db.refresh(item)
    return {"message": "Attendance recorded", "id": str(item.id)}