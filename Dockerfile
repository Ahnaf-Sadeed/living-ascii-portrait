FROM python:3.11-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    libgomp1 \
    && rm -rf /var/lib/apt/lists/*

COPY tools/requirements.txt ./tools/requirements.txt
RUN pip install --no-cache-dir -r tools/requirements.txt

COPY . .

RUN python -c "from rembg import new_session; new_session('u2net')"

ENV HOST=0.0.0.0
ENV PORT=7860
EXPOSE 7860

CMD ["python", "tools/server.py"]