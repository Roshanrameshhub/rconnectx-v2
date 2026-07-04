"""Verify dashboard activity service and recommendation helpers import cleanly."""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))


def test_imports() -> None:
    from app.models.referral import Referral
    from app.models.meeting import Meeting
    from app.services.user_activity_service import fetch_user_recent_activity
    from app.routes.dashboard import get_dashboard
    from app.routes.users import _fetch_relationship_recommendations

    assert hasattr(Referral, "referred_id")
    assert hasattr(Referral, "referred_user")
    assert hasattr(Meeting, "scheduled_at")
    assert hasattr(Meeting, "organizer_id")
    assert not hasattr(Referral, "referred") or Referral.referred is None  # noqa: B015 — ensure bad rel removed
    print("OK dashboard imports")


if __name__ == "__main__":
    test_imports()
