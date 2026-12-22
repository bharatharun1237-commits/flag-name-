from contextlib import asynccontextmanager
import asyncio
import logging

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from starlette.concurrency import run_in_threadpool

from .ai_model import classify_image, load_classifier


MAX_UPLOAD_BYTES = 10 * 1024 * 1024
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
logger = logging.getLogger(__name__)


async def initialize_classifier(app: FastAPI):
    try:
        app.state.classifier = await run_in_threadpool(load_classifier)
    except Exception as error:
        app.state.model_error = f"{type(error).__name__}: {error}" or "Model initialization failed."
        logger.exception("Failed to initialize the flag classifier")
    finally:
        app.state.model_loading = False


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.classifier = None
    app.state.model_error = None
    app.state.model_loading = True
    model_task = asyncio.create_task(initialize_classifier(app))
    try:
        yield
    finally:
        if not model_task.done():
            model_task.cancel()
        app.state.classifier = None


app = FastAPI(title="FlagGenius API", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:\d+)?",
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)
@app.get("/")
async def home():
    return {
        "message": "Welcome to Flag Genius API",
        "status": "running",
        "health": "/api/health",
        "documentation": "/docs"
    }

@app.get("/api/health")
async def health():
    model_ready = getattr(app.state, "classifier", None) is not None
    model_loading = getattr(app.state, "model_loading", False)
    model_error = getattr(app.state, "model_error", None)
    return {
        "backend": "running",
        "status": "ok",
        "model_status": "ready" if model_ready else "error" if model_error else "loading" if model_loading else "not_started",
        "model_ready": model_ready,
        "model_loaded": model_ready,
        "model_loading": model_loading,
        "model_error": model_error,
    }


@app.post("/api/predict")
async def predict(file: UploadFile = File(...)):
    filename = (file.filename or "").lower()
    extension = "." + filename.rsplit(".", 1)[-1] if "." in filename else ""
    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=415,
            detail="Unsupported image format. Use JPG, JPEG, PNG, or WEBP.",
        )

    image_bytes = await file.read(MAX_UPLOAD_BYTES + 1)
    if not image_bytes:
        raise HTTPException(status_code=400, detail="The uploaded file is empty.")
    if len(image_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Image must be 10 MB or smaller.")

    classifier = getattr(app.state, "classifier", None)
    if classifier is None:
        detail = getattr(app.state, "model_error", None) or "The AI model is not ready yet."
        raise HTTPException(status_code=503, detail=detail)

    try:
        return await run_in_threadpool(classify_image, image_bytes, classifier)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail="Prediction failed. Please try another image.",
        ) from error


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=True)
