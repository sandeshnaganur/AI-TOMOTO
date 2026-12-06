FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# OpenCV needs a few system libraries in slim images.
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt requirements-model.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# TensorFlow is optional. Set INSTALL_TENSORFLOW=1 only once you have a trained
# model to serve; it adds several hundred MB to the image.
ARG INSTALL_TENSORFLOW=0
RUN if [ "$INSTALL_TENSORFLOW" = "1" ]; then \
      pip install --no-cache-dir -r requirements-model.txt; \
    fi

COPY . .
RUN mkdir -p uploads models

EXPOSE 8000

CMD ["sh", "-c", "alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port 8000"]
