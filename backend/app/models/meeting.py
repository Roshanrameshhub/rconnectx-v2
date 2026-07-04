from datetime import datetime, timezone
import enum
import uuid

from sqlalchemy import Boolean, Column, DateTime, Enum, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.database import Base


class MeetingStatus(str, enum.Enum):
    scheduled = "scheduled"
    live = "live"
    ended = "ended"
    cancelled = "cancelled"
    pending = "pending"


class Meeting(Base):
    """Matches production schema (organizer/invitee sessions)."""

    __tablename__ = "meetings"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    title = Column(String(255), nullable=False)
    description = Column(Text)
    organizer_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    invitee_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    scheduled_at = Column(DateTime(timezone=True), nullable=False)
    meeting_type = Column(String(50), nullable=False, default="Mentorship Session")
    meet_link = Column(String(255), nullable=True)
    duration_minutes = Column(Integer, default=60)
    meeting_provider = Column(String(50), default="google_meet")
    calendar_event_id = Column(String(255), nullable=True)
    notes = Column(Text, nullable=True)
    status = Column(String(50), default="pending")
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    # Optional legacy live-session columns (api/meetings.py)
    host_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    speaker_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    meeting_link = Column(String(255), nullable=True)
    end_time = Column(DateTime(timezone=True), nullable=True)
    max_attendees = Column(Integer, default=100)
    recording_url = Column(String, nullable=True)

    organizer = relationship("User", foreign_keys=[organizer_id])
    invitee = relationship("User", foreign_keys=[invitee_id])
    host = relationship("User", foreign_keys=[host_id])
    speaker = relationship("User", foreign_keys=[speaker_id])
    participants = relationship("MeetingParticipant", back_populates="meeting")
    qna = relationship("QnA", back_populates="meeting")

    @property
    def start_time(self):
        return self.scheduled_at

    @start_time.setter
    def start_time(self, value):
        self.scheduled_at = value


class MeetingParticipant(Base):
    __tablename__ = "meeting_participants"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    meeting_id = Column(UUID(as_uuid=True), ForeignKey("meetings.id"))
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"))
    joined_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    left_at = Column(DateTime(timezone=True))
    is_speaker = Column(Boolean, default=False)
    is_muted = Column(Boolean, default=True)

    meeting = relationship("Meeting", back_populates="participants")
    user = relationship("User", foreign_keys=[user_id])


class QnA(Base):
    __tablename__ = "qna"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    meeting_id = Column(UUID(as_uuid=True), ForeignKey("meetings.id"))
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"))
    question = Column(Text, nullable=False)
    answer = Column(Text)
    is_answered = Column(Boolean, default=False)
    likes = Column(Integer, default=0)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    meeting = relationship("Meeting", back_populates="qna")
    user = relationship("User", foreign_keys=[user_id])
