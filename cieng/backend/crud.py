from sqlalchemy.orm import Session
from sqlalchemy import or_, func
from typing import Optional, List
import models, schemas


# ── People ────────────────────────────────────────────────────────────────────

def create_person(db: Session, data: schemas.PersonCreate) -> models.Person:
    person = models.Person(**data.model_dump())
    db.add(person)
    db.commit()
    db.refresh(person)
    return person


def get_person(db: Session, person_id: int) -> Optional[models.Person]:
    return db.query(models.Person).filter(models.Person.id == person_id).first()


def get_people(db: Session, skip=0, limit=100, search: Optional[str] = None):
    q = db.query(models.Person)
    if search:
        term = f"%{search}%"
        q = q.filter(or_(
            models.Person.first_name.ilike(term),
            models.Person.last_name.ilike(term),
            models.Person.clan.ilike(term),
            models.Person.cieng.ilike(term),
            models.Person.section.ilike(term),
        ))
    return q.offset(skip).limit(limit).all()


def update_person(db: Session, person_id: int, updates: schemas.PersonUpdate):
    person = get_person(db, person_id)
    if not person:
        return None
    for field, value in updates.model_dump(exclude_none=True).items():
        setattr(person, field, value)
    db.commit()
    db.refresh(person)
    return person


def delete_person(db: Session, person_id: int) -> bool:
    person = get_person(db, person_id)
    if not person:
        return False
    db.delete(person)
    db.commit()
    return True


# ── Relationships ─────────────────────────────────────────────────────────────

def create_relationship(db: Session, data: schemas.RelationshipCreate):
    rel = models.Relationship(**data.model_dump())
    db.add(rel)
    db.commit()
    db.refresh(rel)
    return rel


def get_relationships(db: Session, person_id: Optional[int] = None):
    q = db.query(models.Relationship)
    if person_id is not None:
        q = q.filter(or_(
            models.Relationship.person_a_id == person_id,
            models.Relationship.person_b_id == person_id,
        ))
    return q.all()


def delete_relationship(db: Session, rel_id: int) -> bool:
    rel = db.query(models.Relationship).filter(models.Relationship.id == rel_id).first()
    if not rel:
        return False
    db.delete(rel)
    db.commit()
    return True


# ── Tree ──────────────────────────────────────────────────────────────────────

def _person_dict(p: models.Person) -> dict:
    return {
        "id": p.id,
        "name": f"{p.first_name} {p.last_name}",
        "first_name": p.first_name,
        "last_name": p.last_name,
        "gender": p.gender,
        "birth_date": str(p.birth_date) if p.birth_date else None,
        "death_date": str(p.death_date) if p.death_date else None,
        "clan": p.clan,
        "cieng": p.cieng,
        "thok_dwiel": p.thok_dwiel,
        "section": p.section,
        "is_ghost": p.is_ghost,
        "verification_status": p.verification_status,
        "kiek": p.kiek or [],
        "photo_url": p.photo_url,
    }


def get_tree(db: Session, root_id: int, depth: int = 4) -> dict:
    visited_people: set = set()
    visited_rels: set = set()
    nodes = []
    edges = []

    def traverse(pid: int, remaining: int):
        if pid in visited_people or remaining < 0:
            return
        person = get_person(db, pid)
        if not person:
            return
        visited_people.add(pid)
        nodes.append(_person_dict(person))
        rels = get_relationships(db, person_id=pid)
        for rel in rels:
            if rel.id in visited_rels:
                continue
            visited_rels.add(rel.id)
            edges.append({
                "id": rel.id,
                "source": rel.person_a_id,
                "target": rel.person_b_id,
                "type": rel.relation_type,
            })
            other_id = rel.person_b_id if rel.person_a_id == pid else rel.person_a_id
            traverse(other_id, remaining - 1)

    traverse(root_id, depth)
    return {"nodes": nodes, "edges": edges}


# ── Kiek sequence matching ────────────────────────────────────────────────────

def _normalise(name: str) -> str:
    return name.strip().lower()


def _longest_common_subsequence(a: List[str], b: List[str]) -> List[str]:
    """Find longest contiguous matching subsequence between two kiek lists."""
    a = [_normalise(x) for x in a]
    b = [_normalise(x) for x in b]
    best = []
    for i in range(len(a)):
        for j in range(len(b)):
            k = 0
            while i + k < len(a) and j + k < len(b) and a[i + k] == b[j + k]:
                k += 1
            if k > len(best):
                best = a[i:i + k]
    return best


def search_kiek(db: Session, names: List[str]) -> schemas.KiekSearchResponse:
    query_norm = [_normalise(n) for n in names]
    all_people = db.query(models.Person).filter(
        models.Person.kiek != None,
        func.jsonb_array_length(models.Person.kiek) > 0
    ).all()

    matches = []
    for person in all_people:
        kiek = person.kiek or []
        common = _longest_common_subsequence(names, kiek)
        if len(common) >= 2:  # require at least 2 consecutive name matches
            kiek_norm = [_normalise(x) for x in kiek]
            pos = 0
            for i in range(len(kiek_norm) - len(common) + 1):
                if kiek_norm[i:i + len(common)] == common:
                    pos = i
                    break
            matches.append(schemas.KiekMatch(
                person_id=person.id,
                person_name=f"{person.first_name} {person.last_name}",
                clan=person.clan,
                cieng=person.cieng,
                thok_dwiel=person.thok_dwiel,
                section=person.section,
                verification_status=person.verification_status,
                verified_by=person.verified_by,
                matched_sequence=common,
                match_length=len(common),
                match_position=pos,
            ))

    matches.sort(key=lambda m: m.match_length, reverse=True)

    # Infer lineage from top matches
    inferred_clan = inferred_cieng = inferred_thok_dwiel = inferred_section = None
    confidence = "none"

    if matches:
        top = matches[0]
        if top.match_length >= 4:
            confidence = "high"
        elif top.match_length >= 2:
            confidence = "medium"
        else:
            confidence = "low"

        # Use elder-verified matches preferentially
        elder_matches = [m for m in matches if m.verification_status == "elder"]
        source = elder_matches[0] if elder_matches else top

        inferred_clan = source.clan
        inferred_cieng = source.cieng
        inferred_thok_dwiel = source.thok_dwiel
        inferred_section = source.section

    return schemas.KiekSearchResponse(
        query=names,
        matches=matches[:10],
        inferred_clan=inferred_clan,
        inferred_cieng=inferred_cieng,
        inferred_thok_dwiel=inferred_thok_dwiel,
        inferred_section=inferred_section,
        confidence=confidence,
    )


# ── Marriage compatibility ────────────────────────────────────────────────────

# Nuer marriage rules (patrilineal):
# 1. Same clan = strictly forbidden
# 2. Same cieng = forbidden
# 3. Same thok dwiel = forbidden
# 4. Shared ancestor within ~5 generations = generally forbidden
# 5. Beyond 5-6 generations of separation = typically permitted
# These are general rules; edge cases should always be verified with elders.

MIN_GENERATIONS_APART = 5


def check_compatibility(db: Session, req: schemas.CompatibilityRequest) -> schemas.CompatibilityResponse:
    steps = []
    a_kiek = req.person_a_kiek
    b_kiek = req.person_b_kiek
    a_clan = req.person_a_clan
    b_clan = req.person_b_clan
    a_cieng = req.person_a_cieng
    b_cieng = req.person_b_cieng

    # Step 1: Clan check
    steps.append(f"Checking clan: Person A = '{a_clan or 'unknown'}', Person B = '{b_clan or 'unknown'}'")
    if a_clan and b_clan and _normalise(a_clan) == _normalise(b_clan):
        return schemas.CompatibilityResponse(
            compatible=False,
            verdict="not_permitted",
            reason="Same clan. Nuer custom strictly forbids marriage within the same clan regardless of lineage distance.",
            reasoning_steps=steps + ["❌ Same clan detected — marriage not permitted."],
            divergence_point=None,
            generations_apart=0,
            recommendation="This marriage is not permitted under Nuer custom. Please consult an elder to confirm.",
        )
    steps.append("✓ Different clans (or clan unknown) — proceeding.")

    # Step 2: Cieng check
    steps.append(f"Checking cieng: Person A = '{a_cieng or 'unknown'}', Person B = '{b_cieng or 'unknown'}'")
    if a_cieng and b_cieng and _normalise(a_cieng) == _normalise(b_cieng):
        return schemas.CompatibilityResponse(
            compatible=False,
            verdict="not_permitted",
            reason="Same cieng (lineage segment). Marriage within the same cieng is not permitted.",
            reasoning_steps=steps + ["❌ Same cieng detected — marriage not permitted."],
            divergence_point=None,
            generations_apart=None,
            recommendation="This marriage is not permitted. Consult an elder to verify cieng boundaries.",
        )
    steps.append("✓ Different cieng (or cieng unknown) — proceeding.")

    # Step 3: Kiek overlap analysis
    if not a_kiek or not b_kiek:
        steps.append("⚠ One or both kiek are missing — cannot perform sequence analysis.")
        return schemas.CompatibilityResponse(
            compatible=None,
            verdict="uncertain",
            reason="Insufficient kiek information to determine compatibility with confidence.",
            reasoning_steps=steps,
            divergence_point=None,
            generations_apart=None,
            recommendation="Enter both full kiek sequences and clan/cieng information, then consult an elder to verify.",
        )

    steps.append(f"Comparing kiek sequences: A has {len(a_kiek)} names, B has {len(b_kiek)} names.")
    common = _longest_common_subsequence(a_kiek, b_kiek)

    if not common:
        steps.append("✓ No shared ancestor names found in kiek sequences.")
        return schemas.CompatibilityResponse(
            compatible=True,
            verdict="permitted",
            reason="No shared lineage detected in the kiek sequences, and clans/cieng are different.",
            reasoning_steps=steps + ["✓ No overlap found — lineages appear unrelated."],
            divergence_point=None,
            generations_apart=None,
            recommendation="This marriage appears compatible, but always verify with a knowledgeable elder before proceeding.",
        )

    # Found overlap — calculate depth
    divergence_name = common[0]
    a_norm = [_normalise(x) for x in a_kiek]
    b_norm = [_normalise(x) for x in b_kiek]
    div_norm = _normalise(divergence_name)

    pos_a = a_norm.index(div_norm) if div_norm in a_norm else -1
    pos_b = b_norm.index(div_norm) if div_norm in b_norm else -1

    generations_apart = None
    if pos_a >= 0 and pos_b >= 0:
        generations_apart = pos_a + pos_b
        steps.append(f"Shared ancestor '{divergence_name}' found at generation {pos_a} in A's kiek and {pos_b} in B's kiek.")
        steps.append(f"Total generational distance: {generations_apart} generations.")
    else:
        steps.append(f"Shared sequence starting at '{divergence_name}' found but exact position unclear.")

    if generations_apart is not None and generations_apart >= MIN_GENERATIONS_APART:
        steps.append(f"✓ {generations_apart} generations apart meets the minimum threshold of {MIN_GENERATIONS_APART}.")
        return schemas.CompatibilityResponse(
            compatible=True,
            verdict="permitted",
            reason=f"Shared ancestor '{divergence_name}' is {generations_apart} generations removed, which is generally sufficient under Nuer custom.",
            reasoning_steps=steps,
            divergence_point=divergence_name,
            generations_apart=generations_apart,
            recommendation=f"This marriage appears compatible ({generations_apart} generations of separation). Always verify with an elder familiar with both lineages.",
        )
    else:
        steps.append(f"❌ Shared ancestor '{divergence_name}' is too recent (fewer than {MIN_GENERATIONS_APART} generations).")
        return schemas.CompatibilityResponse(
            compatible=False,
            verdict="not_permitted",
            reason=f"Shared ancestor '{divergence_name}' appears within {generations_apart or 'an unknown number of'} generations. Nuer custom generally requires at least {MIN_GENERATIONS_APART} generations of separation.",
            reasoning_steps=steps,
            divergence_point=divergence_name,
            generations_apart=generations_apart,
            recommendation="This marriage may not be permitted. Consult an elder with knowledge of both lineages before proceeding.",
        )


# ── Stats ──────────────────────────────────────────────────────────────────────

def get_stats(db: Session) -> dict:
    total = db.query(models.Person).count()
    clans = db.query(models.Person.clan).distinct().count()
    rels = db.query(models.Relationship).count()
    elder_verified = db.query(models.Person).filter(
        models.Person.verification_status == "elder"
    ).count()
    return {
        "total_people": total,
        "total_clans": clans,
        "total_relationships": rels,
        "elder_verified": elder_verified,
    }


# ── GEDCOM export ─────────────────────────────────────────────────────────────

def export_gedcom(db: Session) -> str:
    people = db.query(models.Person).all()
    lines = ["0 HEAD", "1 GEDC", "2 VERS 5.5.1", "1 CHAR UTF-8"]
    for p in people:
        lines.append(f"0 @I{p.id}@ INDI")
        lines.append(f"1 NAME {p.first_name} /{p.last_name}/")
        if p.gender == "male": lines.append("1 SEX M")
        elif p.gender == "female": lines.append("1 SEX F")
        if p.birth_date:
            lines.append("1 BIRT")
            lines.append(f"2 DATE {p.birth_date.strftime('%d %b %Y').upper()}")
        if p.clan: lines.append(f"1 NOTE Clan: {p.clan}")
        if p.cieng: lines.append(f"1 NOTE Cieng: {p.cieng}")
        if p.thok_dwiel: lines.append(f"1 NOTE Thok Dwiel: {p.thok_dwiel}")
        if p.kiek: lines.append(f"1 NOTE Kiek: {' > '.join(p.kiek)}")
    lines.append("0 TRLR")
    return "\n".join(lines)
