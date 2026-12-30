FROM python:3.12-slim-bookworm
# FLAVOR: cpu hoặc cu130
ARG FLAVOR=cpu
ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
RUN apt-get update && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 libgomp1 \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
RUN pip install torch==2.14.0 torchvision==0.29.0 --index-url https://download.pytorch.org/whl/$FLAVOR
COPY requirements.txt ./
# insightface kéo theo onnxruntime bản CPU; với GPU phải gỡ rồi cài bản GPU
RUN apt-get update && apt-get install -y --no-install-recommends build-essential \
    && pip install -r requirements.txt onnxruntime==1.30.0 \
    && if [ "$FLAVOR" != "cpu" ]; then pip uninstall -y onnxruntime \
    && pip install onnxruntime-gpu==1.30.0; fi \
    && apt-get purge -y build-essential && apt-get autoremove -y && rm -rf /var/lib/apt/lists/*
RUN useradd -u 1000 -m app && mkdir -p /models/insightface && chown -R app:app /models /app
COPY --chown=app:app app.py proctoring_pipeline.py face_proctoring.py ./
USER app
ENV HOPENET_PATH=/models/hopenet_final.pth L2CS_PATH=/models/l2cs_gaze_final.pth \
    YOLO_PATH=/models/yolov8_exam_proctor_final.pt INSIGHTFACE_ROOT=/models/insightface
EXPOSE 8001
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8001", "--workers", "1"]