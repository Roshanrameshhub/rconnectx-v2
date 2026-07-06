"""Role-based School ERP dashboard APIs.

Provides centralized, role-specific dashboard data for:
- Institution Admin
- Teacher
- Student

Each role receives only relevant data scoped to their permissions.
"""

import logging
from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select, desc
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.dependencies.auth import get_current_user
from app.models.school import (
    AcademicYear,
    Classroom,
    ClassroomAnnouncement,
    ClassroomAssignment,
    ClassroomAttendance,
    ClassroomMember,
    Homework,
    InstitutionRole,
    School,
    Subject,
    TeacherMembership,
    CLASSROOM_STATUS_ACTIVE,
    CLASSROOM_STATUS_ARCHIVED,
    ROLE_OWNER,
    ROLE_ADMIN,
)
from app.models.user import User, UserRole
from app.services.school_permissions import (
    can_manage_institution,
    get_teacher_membership,
    is_approved_teacher,
    require_school_admin,
)
from app.services.school_queries import (
    classroom_active,
    homework_active,
    school_active,
    teacher_membership_active,
)

router = APIRouter(prefix="/schools/dashboard", tags=["school-dashboard"])
logger = logging.getLogger(__name__)


async def _get_user_school_role(
    user: User, db: AsyncSession
) -> tuple[str, School | None, TeacherMembership | None]:
    """Determine user's role in school context.
    
    Returns: (role, school, teacher_membership)
    role can be: 'institution_admin', 'teacher', 'student', 'none'
    """
    # Check if user is institution admin
    school_result = await db.execute(
        select(School).where(School.admin_id == user.id, school_active())
    )
    school = school_result.scalar_one_or_none()
    
    if school and school.verification_status == "approved":
        return "institution_admin", school, None
    
    # Check if user is approved teacher
    membership_result = await db.execute(
        select(TeacherMembership, School)
        .join(School, TeacherMembership.school_id == School.id)
        .where(
            TeacherMembership.user_id == user.id,
            teacher_membership_active(),
            school_active()
        )
    )
    membership_data = membership_result.first()
    
    if membership_data:
        membership, school = membership_data
        return "teacher", school, membership
    
    # Check if user is student (has classroom memberships)
    student_result = await db.execute(
        select(ClassroomMember).join(Classroom).where(
            ClassroomMember.student_id == user.id,
            classroom_active()
        )
    )
    
    if student_result.scalar_one_or_none():
        return "student", None, None
    
    return "none", None, None


@router.get("/overview")
async def get_dashboard_overview(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get role-specific dashboard overview."""
    role, school, membership = await _get_user_school_role(current_user, db)
    
    if role == "institution_admin":
        return await _get_institution_admin_dashboard(current_user, school, db)
    elif role == "teacher":
        return await _get_teacher_dashboard(current_user, school, membership, db)
    elif role == "student":
        return await _get_student_dashboard(current_user, db)
    else:
        return {
            "role": "none",
            "message": "No school affiliation found. Join a classroom or register an institution.",
        }


async def _get_institution_admin_dashboard(
    user: User, school: School, db: AsyncSession
) -> dict[str, Any]:
    """Get Institution Admin dashboard data."""
    
    # Get pending teacher requests
    pending_result = await db.execute(
        select(TeacherMembership, User)
        .join(User, TeacherMembership.user_id == User.id)
        .where(
            TeacherMembership.school_id == school.id,
            TeacherMembership.status == "requested"
        )
        .order_by(desc(TeacherMembership.created_at))
    )
    pending_teachers = [
        {
            "membership_id": str(m.id),
            "user_id": str(u.id),
            "name": u.name,
            "email": u.email,
            "requested_at": m.created_at.isoformat() if m.created_at else None,
        }
        for m, u in pending_result.all()
    ]
    
    # Get approved teachers
    approved_result = await db.execute(
        select(TeacherMembership, User)
        .join(User, TeacherMembership.user_id == User.id)
        .where(
            TeacherMembership.school_id == school.id,
            TeacherMembership.status == "approved",
            teacher_membership_active()
        )
    )
    approved_teachers = [
        {
            "membership_id": str(m.id),
            "user_id": str(u.id),
            "name": u.name,
            "email": u.email,
            "role": m.role,
            "joined_at": m.joined_at.isoformat() if m.joined_at else None,
        }
        for m, u in approved_result.all()
    ]
    
    # Get classroom counts
    total_classrooms = (
        await db.execute(
            select(func.count()).select_from(Classroom).where(
                Classroom.school_id == school.id,
                classroom_active()
            )
        )
    ).scalar() or 0
    
    # Get student count
    total_students = (
        await db.execute(
            select(func.count(ClassroomMember.student_id))
            .join(Classroom, ClassroomMember.classroom_id == Classroom.id)
            .where(
                Classroom.school_id == school.id,
                classroom_active()
            )
            .distinct()
        )
    ).scalar() or 0
    
    # Get academic years
    years_result = await db.execute(
        select(AcademicYear).where(
            AcademicYear.school_id == school.id,
            AcademicYear.is_active.is_(True)
        )
    )
    academic_years = [
        {
            "id": str(y.id),
            "name": y.name,
            "is_current": y.is_current,
            "is_archived": y.is_archived,
        }
        for y in years_result.scalars().all()
    ]
    
    # Get subjects
    subjects_result = await db.execute(
        select(Subject).where(
            Subject.school_id == school.id,
            Subject.is_active.is_(True)
        )
    )
    subjects = [
        {"id": str(s.id), "name": s.name, "code": s.code}
        for s in subjects_result.scalars().all()
    ]
    
    # Get recent audit logs
    from app.services.school_audit import list_audit_logs
    audit_logs = await list_audit_logs(db, school.id, limit=10)
    
    return {
        "role": "institution_admin",
        "school": {
            "id": str(school.id),
            "name": school.name,
            "institution_type": school.institution_type,
            "verification_status": school.verification_status,
        },
        "stats": {
            "total_classrooms": total_classrooms,
            "total_teachers": len(approved_teachers),
            "pending_requests": len(pending_teachers),
            "total_students": total_students,
            "academic_years": len(academic_years),
            "subjects": len(subjects),
        },
        "pending_teachers": pending_teachers,
        "approved_teachers": approved_teachers,
        "academic_years": academic_years,
        "subjects": subjects,
        "audit_logs": audit_logs,
    }


async def _get_teacher_dashboard(
    user: User, school: School, membership: TeacherMembership, db: AsyncSession
) -> dict[str, Any]:
    """Get Teacher dashboard data."""
    
    # Get teacher's classrooms
    classrooms_result = await db.execute(
        select(Classroom).where(
            Classroom.school_id == school.id,
            Classroom.teacher_id == user.id,
            classroom_active()
        )
        .order_by(desc(Classroom.created_at))
    )
    classrooms = classrooms_result.scalars().all()
    
    classroom_data = []
    total_students = 0
    
    for classroom in classrooms:
        # Get student count for this classroom
        student_count = (
            await db.execute(
                select(func.count()).select_from(ClassroomMember).where(
                    ClassroomMember.classroom_id == classroom.id
                )
            )
        ).scalar() or 0
        
        total_students += student_count
        
        classroom_data.append({
            "id": str(classroom.id),
            "name": classroom.name,
            "grade": classroom.grade,
            "section": classroom.section,
            "student_count": student_count,
            "status": classroom.status,
            "created_at": classroom.created_at.isoformat() if classroom.created_at else None,
        })
    
    # Get homework count
    homework_count = (
        await db.execute(
            select(func.count()).select_from(Homework).where(
                Homework.teacher_id == user.id,
                homework_active()
            )
        )
    ).scalar() or 0
    
    # Get recent announcements
    announcements_result = await db.execute(
        select(ClassroomAnnouncement)
        .join(Classroom, ClassroomAnnouncement.classroom_id == Classroom.id)
        .where(
            Classroom.teacher_id == user.id,
            classroom_active()
        )
        .order_by(desc(ClassroomAnnouncement.created_at))
        .limit(5)
    )
    recent_announcements = [
        {
            "id": str(a.id),
            "title": a.title,
            "classroom_name": c.name,
            "created_at": a.created_at.isoformat() if a.created_at else None,
        }
        for a, c in (await db.execute(
            select(ClassroomAnnouncement, Classroom)
            .join(Classroom, ClassroomAnnouncement.classroom_id == Classroom.id)
            .where(
                Classroom.teacher_id == user.id,
                classroom_active()
            )
            .order_by(desc(ClassroomAnnouncement.created_at))
            .limit(5)
        )).all()
    ]
    
    return {
        "role": "teacher",
        "school": {
            "id": str(school.id),
            "name": school.name,
            "institution_type": school.institution_type,
        },
        "membership": {
            "id": str(membership.id),
            "role": membership.role,
            "status": membership.status,
        },
        "stats": {
            "total_classrooms": len(classrooms),
            "total_students": total_students,
            "homework_count": homework_count,
        },
        "classrooms": classroom_data,
        "recent_announcements": recent_announcements,
    }


async def _get_student_dashboard(user: User, db: AsyncSession) -> dict[str, Any]:
    """Get Student dashboard data."""
    
    # Get student's joined classrooms
    memberships_result = await db.execute(
        select(ClassroomMember, Classroom, School, User)
        .join(Classroom, ClassroomMember.classroom_id == Classroom.id)
        .join(School, Classroom.school_id == School.id)
        .join(User, Classroom.teacher_id == User.id)
        .where(
            ClassroomMember.student_id == user.id,
            classroom_active()
        )
        .order_by(desc(ClassroomMember.joined_at))
    )
    
    classroom_data = []
    school = None
    
    for membership, classroom, inst_school, teacher in memberships_result.all():
        if not school:
            school = inst_school
        
        classroom_data.append({
            "classroom_id": str(classroom.id),
            "classroom_name": classroom.name,
            "school_id": str(inst_school.id),
            "school_name": inst_school.name,
            "teacher_id": str(teacher.id),
            "teacher_name": teacher.name,
            "grade": classroom.grade,
            "section": classroom.section,
            "joined_at": membership.joined_at.isoformat() if membership.joined_at else None,
        })
    
    if not classroom_data:
        return {
            "role": "student",
            "message": "No classrooms joined yet. Use a join code to join a classroom.",
        }
    
    # Get homework for student's classrooms
    classroom_ids = [c["classroom_id"] for c in classroom_data]
    homework_result = await db.execute(
        select(Homework, Classroom)
        .join(Classroom, Homework.classroom_id == Classroom.id)
        .where(
            Homework.classroom_id.in_(classroom_ids),
            homework_active()
        )
        .order_by(desc(Homework.created_at))
        .limit(10)
    )
    
    homework_data = []
    for hw, classroom in homework_result.all():
        # Check if student has viewed this homework
        view_result = await db.execute(
            select(func.count()).select_from("homework_views").where(
                "homework_id" == str(hw.id),
                "student_id" == str(user.id)
            )
        )
        viewed = view_result.scalar() > 0
        
        homework_data.append({
            "id": str(hw.id),
            "title": hw.title,
            "description": hw.description,
            "classroom_name": classroom.name,
            "due_date": hw.due_date.isoformat() if hw.due_date else None,
            "created_at": hw.created_at.isoformat() if hw.created_at else None,
            "viewed": viewed,
        })
    
    # Get announcements for student's classrooms
    announcements_result = await db.execute(
        select(ClassroomAnnouncement, Classroom)
        .join(Classroom, ClassroomAnnouncement.classroom_id == Classroom.id)
        .where(
            ClassroomAnnouncement.classroom_id.in_(classroom_ids)
        )
        .order_by(desc(ClassroomAnnouncement.created_at))
        .limit(10)
    )
    
    announcements_data = [
        {
            "id": str(a.id),
            "title": a.title,
            "content": a.content,
            "classroom_name": c.name,
            "teacher_id": str(c.teacher_id),
            "created_at": a.created_at.isoformat() if a.created_at else None,
        }
        for a, c in announcements_result.all()
    ]
    
    return {
        "role": "student",
        "school": {
            "id": str(school.id),
            "name": school.name,
            "institution_type": school.institution_type,
        } if school else None,
        "classrooms": classroom_data,
        "homework": homework_data,
        "announcements": announcements_data,
        "stats": {
            "total_classrooms": len(classroom_data),
            "homework_count": len(homework_data),
            "announcement_count": len(announcements_data),
        },
    }
