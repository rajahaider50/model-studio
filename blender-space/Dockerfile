FROM python:3.11-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    blender \
    libgl1 \
    libxi6 \
    libxkbcommon0 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY process_model.py server.py ./

EXPOSE 7860
CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "7860"]
