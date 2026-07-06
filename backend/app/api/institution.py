"""Institution registration and management APIs.

This module handles institution-specific workflows separate from general school operations.
Institutions must be verified by platform admin before accessing ERP functionality.
"""

import logging
import uuid
from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.dependencies.auth import get_current_user
from app.models.school import School
from app.models.user import User, UserRole
from app.services.school_audit import log_school_audit

router = APIRouter(prefix="/institutions", tags=["institutions"])
logger = logging.getLogger(__name__)


@router.post("/register")
async def register_institution(
    data: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Register a new institution with verification documents.
    
    This endpoint is for users with 'institution' role during signup.
    The institution will be in PENDING_VERIFICATION status until approved by platform admin.
    """
    # Check if user already has an institution
    existing = await db.execute(
        select(School).where(School.admin_id == current_user.id)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="You already have an institution")
    
    # Validate required fields
    required_fields = [
        "name", "institution_type", "principal_name", 
        "institution_email", "phone_number", "address",
        "country", "state", "city", "government_registration_number"
    ]
    
    for field in required_fields:
        if not data.get(field):
            raise HTTPException(status_code=400, detail=f"{field} is required")
    
    # Validate institution type
    valid_types = ["School", "College", "University", "Coaching Centre"]
    if data["institution_type"] not in valid_types:
        raise HTTPException(
            status_code=400, 
            detail=f"institution_type must be one of: {', '.join(valid_types)}"
        )
    
    # Create institution
    institution = School(
        id=uuid.uuid4(),
        name=data["name"],
        description=data.get("description", ""),
        address=data["address"],
        admin_id=current_user.id,
        created_by=current_user.id,
        verification_status="PENDING_VERIFICATION",
        
        # Institution verification fields
        institution_type=data["institution_type"],
        principal_name=data["principal_name"],
        institution_email=data["institution_email"],
        phone_number=data["phone_number"],
        website=data.get("website", ""),
        government_registration_number=data["government_registration_number"],
        institution_logo=data.get("institution_logo", ""),
        verification_documents=data.get("verification_documents", []),
        
        created_at=datetime.now(timezone.utc),
    )
    
    db.add(institution)
    await db.commit()
    await db.refresh(institution)
    
    # Log audit
    await log_school_audit(
        db,
        school_id=institution.id,
        user_id=current_user.id,
        action="institution_registered",
        entity="institution",
        entity_id=str(institution.id),
        metadata={
            "institution_type": data["institution_type"],
            "principal_name": data["principal_name"],
        },
    )
    
    return {
        "message": "Institution registered successfully. Awaiting platform admin verification.",
        "institution_id": str(institution.id),
        "verification_status": institution.verification_status,
    }


@router.get("/my-institution")
async def get_my_institution(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get current user's institution details."""
    result = await db.execute(
        select(School).where(School.admin_id == current_user.id)
    )
    institution = result.scalar_one_or_none()
    
    if not institution:
        raise HTTPException(status_code=404, detail="No institution found")
    
    return {
        "id": str(institution.id),
        "name": institution.name,
        "description": institution.description,
        "address": institution.address,
        "verification_status": institution.verification_status,
        "institution_type": institution.institution_type,
        "principal_name": institution.principal_name,
        "institution_email": institution.institution_email,
        "phone_number": institution.phone_number,
        "website": institution.website,
        "government_registration_number": institution.government_registration_number,
        "institution_logo": institution.institution_logo,
        "verification_documents": institution.verification_documents,
        "rejection_reason": institution.rejection_reason,
        "verified_at": institution.verified_at.isoformat() if institution.verified_at else None,
        "created_at": institution.created_at.isoformat() if institution.created_at else None,
    }


@router.patch("/my-institution")
async def update_my_institution(
    data: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update institution details (only if not yet approved)."""
    result = await db.execute(
        select(School).where(School.admin_id == current_user.id)
    )
    institution = result.scalar_one_or_none()
    
    if not institution:
        raise HTTPException(status_code=404, detail="No institution found")
    
    if institution.verification_status == "approved":
        raise HTTPException(
            status_code=400, 
            detail="Cannot update approved institution. Contact support for changes."
        )
    
    # Update allowed fields
    updatable_fields = [
        "name", "description", "address", "institution_type", 
        "principal_name", "institution_email", "phone_number", 
        "website", "government_registration_number", 
        "institution_logo", "verification_documents"
    ]
    
    for field in updatable_fields:
        if field in data:
            setattr(institution, field, data[field])
    
    await db.commit()
    await db.refresh(institution)
    
    await log_school_audit(
        db,
        school_id=institution.id,
        user_id=current_user.id,
        action="institution_updated",
        entity="institution",
        entity_id=str(institution.id),
    )
    
    return {"message": "Institution updated successfully"}


@router.get("/verification-status")
async def get_verification_status(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Check institution verification status."""
    result = await db.execute(
        select(School).where(School.admin_id == current_user.id)
    )
    institution = result.scalar_one_or_none()
    
    if not institution:
        return {
            "has_institution": False,
            "verification_status": None,
        }
    
    return {
        "has_institution": True,
        "verification_status": institution.verification_status,
        "rejection_reason": institution.rejection_reason,
        "verified_at": institution.verified_at.isoformat() if institution.verified_at else None,
    }
