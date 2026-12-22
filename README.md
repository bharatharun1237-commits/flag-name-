# FlagGenius

FlagGenius is a React dashboard connected to a FastAPI service that uses the supplied CLIP zero-shot image classifier. The model is loaded once when the API starts; predictions are returned from the live classifier, with no sample or hardcoded results.

## Requirements

- Python 3.10 or newer
- Node.js 18 or newer and npm
- Internet access for the first model start, so Transformers can download `openai/clip-vit-base-patch32`
- Optional CUDA-compatible PyTorch setup for GPU inference

## Start the backend

From the project root, create and activate a virtual environment, then install the backend packages:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend\requirements.txt
```

Start the API from the project root:

```powershell
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

The first startup downloads and initializes the CLIP model and may take a few minutes. The API is ready when `http://127.0.0.1:8000/api/health` returns `"model_loaded": true`.

## Start the frontend

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open the Vite URL printed in the terminal (normally `http://localhost:5173`). The frontend calls `http://localhost:8000` by default. To use another API origin, define `VITE_API_URL` in the frontend environment.

## API

- `GET /api/health` reports API/model readiness.
- `POST /api/predict` accepts a multipart form field named `file` with JPG, JPEG, PNG, or WEBP content, up to 10 MB. A successful response contains the leading country, its raw model confidence score, and the top five ranked candidates.

The image is EXIF-corrected, converted to RGB, and thumbnailed to 1024x1024 before the existing classifier is called, preserving the supplied preprocessing and `The national flag of {}.` hypothesis template. Analysis history is kept only in the current browser session. Uploaded images are not saved by the API.
