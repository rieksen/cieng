from fastapi import FastAPI, Depends, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from typing import Optional
import models, schemas, crud
from database import engine, get_db

models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="Cieng API", version="1.0.0", description="Nuer Family Lineage Platform")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── People ────────────────────────────────────────────────────────────────────

@app.post("/people", response_model=schemas.PersonOut)
def create_person(person: schemas.PersonCreate, db: Session = Depends(get_db)):
    return crud.create_person(db, person)

@app.get("/people", response_model=list[schemas.PersonOut])
def list_people(skip: int = 0, limit: int = 200, search: Optional[str] = Query(None), db: Session = Depends(get_db)):
    return crud.get_people(db, skip=skip, limit=limit, search=search)

@app.get("/people/{person_id}", response_model=schemas.PersonOut)
def get_person(person_id: int, db: Session = Depends(get_db)):
    p = crud.get_person(db, person_id)
    if not p: raise HTTPException(404, "Person not found")
    return p

@app.put("/people/{person_id}", response_model=schemas.PersonOut)
def update_person(person_id: int, updates: schemas.PersonUpdate, db: Session = Depends(get_db)):
    p = crud.update_person(db, person_id, updates)
    if not p: raise HTTPException(404, "Person not found")
    return p

@app.delete("/people/{person_id}")
def delete_person(person_id: int, db: Session = Depends(get_db)):
    if not crud.delete_person(db, person_id): raise HTTPException(404, "Person not found")
    return {"ok": True}

# ── Relationships ─────────────────────────────────────────────────────────────

@app.post("/relationships", response_model=schemas.RelationshipOut)
def create_relationship(rel: schemas.RelationshipCreate, db: Session = Depends(get_db)):
    return crud.create_relationship(db, rel)

@app.get("/relationships", response_model=list[schemas.RelationshipOut])
def list_relationships(person_id: Optional[int] = None, db: Session = Depends(get_db)):
    return crud.get_relationships(db, person_id=person_id)

@app.delete("/relationships/{rel_id}")
def delete_relationship(rel_id: int, db: Session = Depends(get_db)):
    if not crud.delete_relationship(db, rel_id): raise HTTPException(404, "Not found")
    return {"ok": True}

# ── Tree ──────────────────────────────────────────────────────────────────────

@app.get("/tree/{person_id}")
def get_tree(person_id: int, depth: int = 4, db: Session = Depends(get_db)):
    return crud.get_tree(db, person_id, depth)

# ── Kiek search ───────────────────────────────────────────────────────────────

@app.post("/kiek/search", response_model=schemas.KiekSearchResponse)
def search_kiek(req: schemas.KiekSearchRequest, db: Session = Depends(get_db)):
    """
    Submit a kiek (list of ancestor names in order) and find matching lineages.
    Returns inferred clan, cieng, thok dwiel and confidence level.
    """
    return crud.search_kiek(db, req.names)

# ── Marriage compatibility ────────────────────────────────────────────────────

@app.post("/compatibility", response_model=schemas.CompatibilityResponse)
def check_compatibility(req: schemas.CompatibilityRequest, db: Session = Depends(get_db)):
    """
    Submit two kiek sequences (and optionally clan/cieng) to check
    whether a marriage between them is compatible under Nuer custom.
    """
    return crud.check_compatibility(db, req)

# ── Stats & export ────────────────────────────────────────────────────────────

@app.get("/stats")
def get_stats(db: Session = Depends(get_db)):
    return crud.get_stats(db)

@app.get("/export/gedcom")
def export_gedcom(db: Session = Depends(get_db)):
    from fastapi.responses import PlainTextResponse
    content = crud.export_gedcom(db)
    return PlainTextResponse(content, media_type="text/plain",
                             headers={"Content-Disposition": "attachment; filename=cieng.ged"})
