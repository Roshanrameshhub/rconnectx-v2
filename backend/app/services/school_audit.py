"""School ERP audit logging."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.school import SchoolAuditLog

ACTION_TEACHER_APPROVED = "teacher_approved"
ACTION_TEACHER_REJECTED = "teacher_rejected"
ACTION_TEACHER_REMOVED = "teacher_removed"
ACTION_HOMEWORK_CREATED = "homework_created"
ACTION_HOMEWORK_UPDATED = "homework_updated"
ACTION_HOMEWORK_DELETED = "homework_deleted"
ACTION_ASSIGNMENT_CREATED = "assignment_created"
ACTION_ATTENDANCE_PUBLISHED = "attendance_published"
ACTION_ANNOUNCEMENT_POSTED = "announcement_posted"
ACTION_CLASSROOM_CREATED = "classroom_created"
ACTION_CLASSROOM_ARCHIVED = "classroom_archived"
ACTION_CLASSROOM_TRANSFERRED = "classroom_transferred"
ACTION_OWNERSHIP_TRANSFERRED = "ownership_transferred"


async def log_school_audit(
    db: AsyncSession,
    *,
    school_id: UUID,
    user_id: UUID,
    action: str,
    entity: str,
    entity_id: UUID | str | None = None,
    metadata: dict[str, Any] | None = None,
) -> None:
    entry = SchoolAuditLog(
        id=uuid.uuid4(),
        school_id=school_id,
        user_id=user_id,
        action=action,
        entity=entity,
        entity_id=str(entity_id) if entity_id else None,
        audit_metadata=metadata or {},
        created_at=datetime.utcnow(),
    )
    db.add(entry)


async def list_audit_logs(
    db: AsyncSession,
    school_id: UUID,
    *,
    action: str | None = None,
    entity: str | None = None,
    page: int = 1,
    limit: int = 25,
) -> tuple[list[SchoolAuditLog], int]:
    stmt = select(SchoolAuditLog).where(SchoolAuditLog.school_id == school_id)
    if action:
        stmt = stmt.where(SchoolAuditLog.action == action)
    if entity:
        stmt = stmt.where(SchoolAuditLog.entity == entity)
    count_stmt = select(SchoolAuditLog.id).where(SchoolAuditLog.school_id == school_id)
    if action:
        count_stmt = count_stmt.where(SchoolAuditLog.action == action)
    if entity:
        count_stmt = count_stmt.where(SchoolAuditLog.entity == entity)

    total = len((await db.execute(count_stmt)).all())
    offset = max(0, (page - 1) * limit)
    result = await db.execute(
        stmt.order_by(SchoolAuditLog.created_at.desc()).offset(offset).limit(limit)
    )
    return list(result.scalars().all()), total
