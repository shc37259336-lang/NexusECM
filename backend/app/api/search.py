from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.schemas.package import SearchDrawingRead
from app.services import package_service
from app.api.packages import package_drawing_payload

router = APIRouter(prefix="/api/search", tags=["search"])


@router.get("/drawings", response_model=list[SearchDrawingRead])
def search_drawings(
    drawing_no: str = Query(..., min_length=1),
    db: Session = Depends(get_db),
):
    drawings = package_service.search_drawings_by_no(db, drawing_no=drawing_no)
    return [
        {
            **package_drawing_payload(drawing),
            "project": drawing.project,
        }
        for drawing in drawings
    ]
