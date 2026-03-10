from pydantic import BaseModel
from typing import Optional, List
from datetime import date, datetime
from models import Gender, RelationType, VerificationStatus


class PersonBase(BaseModel):
    first_name: str
    last_name: str
    maiden_name: Optional[str] = None
    gender: Gender = Gender.unknown
    clan: Optional[str] = None
    cieng: Optional[str] = None
    thok_dwiel: Optional[str] = None
    section: Optional[str] = None
    is_ghost: bool = False
    kiek: List[str] = []
    verification_status: VerificationStatus = VerificationStatus.unverified
    verified_by: Optional[str] = None
    verification_notes: Optional[str] = None
    birth_date: Optional[date] = None
    birth_place: Optional[str] = None
    death_date: Optional[date] = None
    death_place: Optional[str] = None
    notes: Optional[str] = None
    photo_url: Optional[str] = None


class PersonCreate(PersonBase):
    pass


class PersonUpdate(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    maiden_name: Optional[str] = None
    gender: Optional[Gender] = None
    clan: Optional[str] = None
    cieng: Optional[str] = None
    thok_dwiel: Optional[str] = None
    section: Optional[str] = None
    is_ghost: Optional[bool] = None
    kiek: Optional[List[str]] = None
    verification_status: Optional[VerificationStatus] = None
    verified_by: Optional[str] = None
    verification_notes: Optional[str] = None
    birth_date: Optional[date] = None
    birth_place: Optional[str] = None
    death_date: Optional[date] = None
    death_place: Optional[str] = None
    notes: Optional[str] = None
    photo_url: Optional[str] = None


class PersonOut(PersonBase):
    id: int
    created_at: Optional[datetime]
    updated_at: Optional[datetime]

    class Config:
        from_attributes = True


class RelationshipBase(BaseModel):
    person_a_id: int
    person_b_id: int
    relation_type: RelationType
    social_father_id: Optional[int] = None
    bridewealth_notes: Optional[str] = None
    notes: Optional[str] = None


class RelationshipCreate(RelationshipBase):
    pass


class RelationshipOut(RelationshipBase):
    id: int
    created_at: Optional[datetime]

    class Config:
        from_attributes = True


# ── Kiek search ───────────────────────────────────────────────────────────────

class KiekSearchRequest(BaseModel):
    names: List[str]          # the kiek sequence to search


class KiekMatch(BaseModel):
    person_id: int
    person_name: str
    clan: Optional[str]
    cieng: Optional[str]
    thok_dwiel: Optional[str]
    section: Optional[str]
    verification_status: str
    verified_by: Optional[str]
    matched_sequence: List[str]
    match_length: int
    match_position: int       # where in their kiek the match starts


class KiekSearchResponse(BaseModel):
    query: List[str]
    matches: List[KiekMatch]
    inferred_clan: Optional[str] = None
    inferred_cieng: Optional[str] = None
    inferred_thok_dwiel: Optional[str] = None
    inferred_section: Optional[str] = None
    confidence: str           # "high" | "medium" | "low" | "none"


# ── Marriage compatibility ────────────────────────────────────────────────────

class CompatibilityRequest(BaseModel):
    person_a_kiek: List[str]
    person_b_kiek: List[str]
    person_a_clan: Optional[str] = None
    person_b_clan: Optional[str] = None
    person_a_cieng: Optional[str] = None
    person_b_cieng: Optional[str] = None


class CompatibilityResponse(BaseModel):
    compatible: Optional[bool]        # None = cannot determine
    verdict: str                      # "permitted" | "not_permitted" | "uncertain"
    reason: str
    reasoning_steps: List[str]
    divergence_point: Optional[str]   # ancestor name where lines split
    generations_apart: Optional[int]
    recommendation: str               # what to do next
