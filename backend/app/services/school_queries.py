"""School ERP query helpers — soft-delete and archive filters."""

from sqlalchemy import ColumnElement

from app.models.school import (
    Classroom,
    ClassroomAnnouncement,
    ClassroomAssignment,
    Homework,
    School,
    TeacherMembership,
)

CLASSROOM_ACTIVE = "ACTIVE"
CLASSROOM_ARCHIVED = "ARCHIVED"


def school_active() -> ColumnElement[bool]:
    return School.is_active.is_(True)


def classroom_active(*, include_archived: bool = False) -> ColumnElement[bool]:
    if include_archived:
        return Classroom.is_active.is_(True)
    return (Classroom.is_active.is_(True)) & (Classroom.status == CLASSROOM_ACTIVE)


def classroom_operational() -> ColumnElement[bool]:
    """Active classrooms that accept new work and students."""
    return (Classroom.is_active.is_(True)) & (Classroom.status == CLASSROOM_ACTIVE)


def teacher_membership_active() -> ColumnElement[bool]:
    return TeacherMembership.is_active.is_(True)


def homework_active() -> ColumnElement[bool]:
    return Homework.is_active.is_(True)


def announcement_active() -> ColumnElement[bool]:
    return ClassroomAnnouncement.is_active.is_(True)


def assignment_active() -> ColumnElement[bool]:
    return ClassroomAssignment.is_active.is_(True)
