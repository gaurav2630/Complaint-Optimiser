from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
from database import get_db, init_db
from models import Complaint, User
from ml_engine import compute_urgency_score, get_department, run_clustering
from auth import get_current_user, require_admin, hash_password
from auth_routes import router as auth_router
from datetime import datetime

app = FastAPI(title="Smart City Complaint Optimizer")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)

@app.on_event("startup")
def startup():
    init_db()
    # Create default admin on first run
    from database import SessionLocal
    db = SessionLocal()
    existing = db.query(User).filter(User.username == "admin").first()
    if not existing:
        admin = User(
            username="admin",
            email="admin@smartcity.com",
            password_hash=hash_password("admin123"),
            role="admin"
        )
        db.add(admin)
        db.commit()
    db.close()

class ComplaintCreate(BaseModel):
    title: str
    description: str
    category: str
    subcategory: Optional[str] = ""
    latitude: float
    longitude: float
    location_name: Optional[str] = ""
    citizen_name: Optional[str] = ""
    citizen_phone: Optional[str] = ""

class ComplaintUpdate(BaseModel):
    status: Optional[str] = None
    resolution_rating: Optional[int] = None

# ─── CITIZEN ROUTES ───────────────────────────────────────

@app.post("/complaints/")
def submit_complaint(
    data: ComplaintCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)  # any logged in user
):
    urgency_score, urgency_level = compute_urgency_score(
        data.description, data.location_name, data.category
    )
    department = get_department(data.category)

    complaint = Complaint(
        title=data.title,
        description=data.description,
        category=data.category,
        subcategory=data.subcategory,
        latitude=data.latitude,
        longitude=data.longitude,
        location_name=data.location_name,
        urgency_score=urgency_score,
        urgency_level=urgency_level,
        department=department,
        citizen_name=data.citizen_name,
        citizen_phone=data.citizen_phone,
    )
    db.add(complaint)
    db.commit()
    db.refresh(complaint)

    all_complaints = db.query(Complaint).all()
    cluster_data = [{"id": c.id, "latitude": c.latitude, "longitude": c.longitude} for c in all_complaints]
    clusters = run_clustering(cluster_data)
    for c in all_complaints:
        c.cluster_id = clusters.get(c.id, -1)
    db.commit()

    return {
        "id": complaint.id,
        "urgency_score": urgency_score,
        "urgency_level": urgency_level,
        "department": department,
        "message": "Complaint submitted successfully"
    }

@app.get("/my-complaints/")
def get_my_complaints(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    complaints = db.query(Complaint).filter(
        Complaint.citizen_name == current_user.username
    ).order_by(Complaint.created_at.desc()).all()
    return complaints

# ─── ADMIN ROUTES ─────────────────────────────────────────

@app.get("/complaints/")
def get_all_complaints(
    db: Session = Depends(get_db),
    current_user=Depends(require_admin)  # admin only
):
    return db.query(Complaint).order_by(Complaint.created_at.desc()).all()

@app.get("/complaints/{complaint_id}")
def get_complaint(
    complaint_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(require_admin)
):
    c = db.query(Complaint).filter(Complaint.id == complaint_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Not found")
    return c

@app.patch("/complaints/{complaint_id}")
def update_complaint(
    complaint_id: int,
    data: ComplaintUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(require_admin)
):
    c = db.query(Complaint).filter(Complaint.id == complaint_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Not found")
    if data.status:
        c.status = data.status
        if data.status == "resolved":
            c.resolved_at = datetime.utcnow()
    if data.resolution_rating:
        c.resolution_rating = data.resolution_rating
    db.commit()
    return {"message": "Updated"}

@app.get("/dashboard/stats")
def get_stats(
    db: Session = Depends(get_db),
    current_user=Depends(require_admin)
):
    complaints = db.query(Complaint).all()
    total = len(complaints)
    by_status, by_category, by_urgency, by_department = {}, {}, {}, {}

    for c in complaints:
        by_status[c.status] = by_status.get(c.status, 0) + 1
        by_category[c.category] = by_category.get(c.category, 0) + 1
        by_urgency[c.urgency_level] = by_urgency.get(c.urgency_level, 0) + 1
        by_department[c.department] = by_department.get(c.department, 0) + 1

    clusters = {}
    for c in complaints:
        if c.cluster_id != -1:
            clusters[c.cluster_id] = clusters.get(c.cluster_id, 0) + 1

    incidents = {k: v for k, v in clusters.items() if v >= 3}

    return {
        "total": total,
        "by_status": by_status,
        "by_category": by_category,
        "by_urgency": by_urgency,
        "by_department": by_department,
        "active_incidents": len(incidents),
        "cluster_summary": clusters
    }

@app.get("/complaints/map/heatmap")
def get_heatmap(
    db: Session = Depends(get_db),
    current_user=Depends(require_admin)
):
    complaints = db.query(Complaint).all()
    return [
        {
            "lat": c.latitude,
            "lng": c.longitude,
            "urgency": c.urgency_score,
            "category": c.category,
            "status": c.status,
            "cluster_id": c.cluster_id
        }
        for c in complaints
    ]