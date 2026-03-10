from sqlalchemy import Column, Integer, String, Date, Text, Enum, ForeignKey, DateTime, Boolean, JSON
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
import enum
from database import Base


class Gender(str, enum.Enum):
    male = "male"
    female = "female"
    other = "other"
    unknown = "unknown"


class RelationType(str, enum.Enum):
    parent = "parent"
    spouse = "spouse"
    sibling = "sibling"
    ghost_marriage = "ghost_marriage"
    levirate_marriage = "levirate_marriage"


class VerificationStatus(str, enum.Enum):
    unverified = "unverified"
    community = "community"       # verified by community members
    elder = "elder"               # verified by a recognised elder


class Person(Base):
    __tablename__ = "persons"

    id = Column(Integer, primary_key=True, index=True)

    # Identity
    first_name = Column(String(100), nullable=False)
    last_name = Column(String(100), nullable=False, index=True)
    maiden_name = Column(String(100))
    gender = Column(Enum(Gender), default=Gender.unknown)

    # Nuer lineage
    clan = Column(String(150), index=True)
    cieng = Column(String(150), index=True)
    thok_dwiel = Column(String(150), index=True)
    section = Column(String(100), index=True)     # e.g. Lou, Jagei, Jikany, Bul, Leek, Gaawar
    is_ghost = Column(Boolean, default=False)

    # Kiek — stored as ordered JSON array of ancestor names
    # e.g. ["Taban", "Riak", "Mathiang", "Panyuan", ...]
    kiek = Column(JSON, default=list)

    # Verification
    verification_status = Column(Enum(VerificationStatus), default=VerificationStatus.unverified)
    verified_by = Column(String(200))             # name/description of verifying elder
    verification_notes = Column(Text)

    # Life
    birth_date = Column(Date)
    birth_place = Column(String(200))
    death_date = Column(Date)
    death_place = Column(String(200))
    notes = Column(Text)
    photo_url = Column(String(500))

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    relationships_as_a = relationship(
        "Relationship", foreign_keys="Relationship.person_a_id",
        back_populates="person_a", cascade="all, delete"
    )
    relationships_as_b = relationship(
        "Relationship", foreign_keys="Relationship.person_b_id",
        back_populates="person_b", cascade="all, delete"
    )


class Relationship(Base):
    __tablename__ = "relationships"

    id = Column(Integer, primary_key=True, index=True)
    person_a_id = Column(Integer, ForeignKey("persons.id", ondelete="CASCADE"), nullable=False)
    person_b_id = Column(Integer, ForeignKey("persons.id", ondelete="CASCADE"), nullable=False)
    relation_type = Column(Enum(RelationType), nullable=False)
    social_father_id = Column(Integer, ForeignKey("persons.id", ondelete="SET NULL"), nullable=True)
    bridewealth_notes = Column(Text)
    notes = Column(Text)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    person_a = relationship("Person", foreign_keys=[person_a_id], back_populates="relationships_as_a")
    person_b = relationship("Person", foreign_keys=[person_b_id], back_populates="relationships_as_b")
    social_father = relationship("Person", foreign_keys=[social_father_id])
