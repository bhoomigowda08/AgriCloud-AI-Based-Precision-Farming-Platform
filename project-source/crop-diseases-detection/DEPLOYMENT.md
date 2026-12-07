# Deployment Guide

This guide covers various deployment options for the Crop Disease Detection System.

---

## 📋 Table of Contents

- [Prerequisites](#prerequisites)
- [Local Deployment](#local-deployment)
- [Docker Deployment](#docker-deployment)
- [Cloud Deployment](#cloud-deployment)
- [Production Best Practices](#production-best-practices)

---

## Prerequisites

- Python 3.12+
- Node.js 18+
- Docker (optional)
- Cloud account (AWS/Azure/GCP) (optional)

---

## Local Deployment

### Development Mode

```bash
# Terminal 1: Backend
python api_server.py

# Terminal 2: Frontend  
npm run dev
```

### Production Build

```bash
# Build frontend
npm run build

# Serve with Python
python -m http.server 5173 --directory dist &
python api_server.py
```

---

## Docker Deployment

### Using Docker Compose

**docker-compose.yml:**
```yaml
version: '3.8'

services:
  frontend:
    build:
      context: .
      dockerfile: Dockerfile.frontend
    ports:
      - "80:80"
    depends_on:
      - backend
    environment:
      - VITE_API_URL=http://backend:5000

  backend:
    build:
      context: .
      dockerfile: Dockerfile.backend
    ports:
      - "5000:5000"
    volumes:
      - ./models:/app/models
      - ./public/models:/app/public/models
    environment:
      - FLASK_ENV=production
```

**Build and run:**
```bash
# Build images
docker-compose build

# Start services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

---

## Cloud Deployment

### AWS Deployment

#### Option 1: EC2 Instance

```bash
# 1. Launch EC2 instance (t2.medium or larger)
# Ubuntu 22.04 LTS

# 2. SSH into instance
ssh -i your-key.pem ubuntu@your-ec2-ip

# 3. Install dependencies
sudo apt update
sudo apt install python3.12 python3-pip nodejs npm nginx -y

# 4. Clone repository
git clone https://github.com/YOUR_USERNAME/crop-disease-detector.git
cd crop-disease-detector

# 5. Setup backend
pip3 install -r requirements.txt

# 6. Setup frontend
npm install
npm run build

# 7. Configure Nginx
sudo cp nginx.conf /etc/nginx/sites-available/crop-disease
sudo ln -s /etc/nginx/sites-available/crop-disease /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx

# 8. Start API server
nohup python3 api_server.py &

# 9. Setup SSL (optional)
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
```

#### Option 2: AWS Elastic Beanstalk

```bash
# Install EB CLI
pip install awsebcli

# Initialize EB
eb init -p python-3.12 crop-disease-detector

# Create environment
eb create crop-disease-prod

# Deploy
eb deploy

# Open app
eb open
```

---

### Google Cloud Platform

#### Cloud Run Deployment

```bash
# 1. Build container
gcloud builds submit --tag gcr.io/PROJECT_ID/crop-disease-detector

# 2. Deploy to Cloud Run
gcloud run deploy crop-disease-detector \
  --image gcr.io/PROJECT_ID/crop-disease-detector \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --memory 2Gi \
  --cpu 2

# 3. Get URL
gcloud run services describe crop-disease-detector \
  --platform managed \
  --region us-central1 \
  --format 'value(status.url)'
```

---

### Microsoft Azure

#### Azure App Service

```bash
# 1. Create resource group
az group create --name crop-disease-rg --location eastus

# 2. Create App Service plan
az appservice plan create \
  --name crop-disease-plan \
  --resource-group crop-disease-rg \
  --sku B2 \
  --is-linux

# 3. Create web app
az webapp create \
  --resource-group crop-disease-rg \
  --plan crop-disease-plan \
  --name crop-disease-detector \
  --runtime "PYTHON|3.12"

# 4. Deploy code
az webapp up \
  --name crop-disease-detector \
  --resource-group crop-disease-rg
```

---

### Heroku Deployment

```bash
# 1. Login to Heroku
heroku login

# 2. Create app
heroku create crop-disease-detector

# 3. Add buildpacks
heroku buildpacks:add heroku/python
heroku buildpacks:add heroku/nodejs

# 4. Deploy
git push heroku main

# 5. Open app
heroku open
```

---

## Production Best Practices

### 1. Environment Variables

Create `.env.production`:
```bash
# API Configuration
FLASK_ENV=production
FLASK_DEBUG=False
API_HOST=0.0.0.0
API_PORT=5000

# Security
SECRET_KEY=your-secret-key-here
ALLOWED_ORIGINS=https://your-domain.com

# Model Configuration
MODEL_PATH=/app/public/models/final_deployed_model/best_model.h5
IMAGE_SIZE=224

# Gemini API
VITE_GEMINI_API_KEY=your-api-key

# Database (optional)
DATABASE_URL=postgresql://user:pass@host:5432/dbname
```

### 2. Nginx Configuration

**nginx.conf:**
```nginx
server {
    listen 80;
    server_name your-domain.com;

    # Frontend
    location / {
        root /var/www/crop-disease-detector/dist;
        try_files $uri $uri/ /index.html;
    }

    # Backend API
    location /api {
        proxy_pass http://localhost:5000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Static files
    location /static {
        alias /var/www/crop-disease-detector/dist/assets;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

### 3. Process Manager (PM2)

```bash
# Install PM2
npm install -g pm2

# Create ecosystem file
pm2 ecosystem

# Edit ecosystem.config.js
module.exports = {
  apps: [{
    name: 'crop-disease-api',
    script: 'api_server.py',
    interpreter: 'python3',
    instances: 4,
    exec_mode: 'cluster',
    env: {
      FLASK_ENV: 'production',
      PORT: 5000
    }
  }]
};

# Start with PM2
pm2 start ecosystem.config.js

# Save process list
pm2 save

# Setup startup script
pm2 startup
```

### 4. Monitoring

#### Application Monitoring

```python
# Add to api_server.py
from flask import Flask, request
import logging
import time

app = Flask(__name__)

# Setup logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler('app.log'),
        logging.StreamHandler()
    ]
)

@app.before_request
def before_request():
    request.start_time = time.time()

@app.after_request
def after_request(response):
    duration = time.time() - request.start_time
    logging.info(f'{request.method} {request.path} - {response.status_code} - {duration:.2f}s')
    return response
```

#### Health Check Endpoint

```python
@app.route('/health')
def health_check():
    return {
        'status': 'healthy',
        'timestamp': datetime.now().isoformat(),
        'model_loaded': model is not None,
        'uptime': time.time() - start_time
    }
```

### 5. Security

```python
# Add security headers
from flask_talisman import Talisman

app = Flask(__name__)
Talisman(app, 
    force_https=True,
    strict_transport_security=True,
    content_security_policy={
        'default-src': "'self'",
        'img-src': '*',
        'script-src': ["'self'", "'unsafe-inline'"],
        'style-src': ["'self'", "'unsafe-inline'"]
    }
)

# Rate limiting
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

limiter = Limiter(
    app=app,
    key_func=get_remote_address,
    default_limits=["100 per hour"]
)

@app.route('/api/predict', methods=['POST'])
@limiter.limit("20 per minute")
def predict():
    # Your prediction code
    pass
```

### 6. Database (Optional)

For storing predictions and analytics:

```python
# requirements.txt
psycopg2-binary==2.9.9
sqlalchemy==2.0.23

# database.py
from sqlalchemy import create_engine, Column, Integer, String, Float, DateTime
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
from datetime import datetime

Base = declarative_base()

class Prediction(Base):
    __tablename__ = 'predictions'
    
    id = Column(Integer, primary_key=True)
    image_path = Column(String)
    disease = Column(String)
    confidence = Column(Float)
    user_id = Column(String)
    location = Column(String)
    created_at = Column(DateTime, default=datetime.utcnow)

engine = create_engine(os.getenv('DATABASE_URL'))
Base.metadata.create_all(engine)
Session = sessionmaker(bind=engine)
```

---

## Performance Optimization

### 1. Model Optimization

```python
# Convert to TensorFlow Lite for faster inference
import tensorflow as tf

converter = tf.lite.TFLiteConverter.from_keras_model(model)
converter.optimizations = [tf.lite.Optimize.DEFAULT]
tflite_model = converter.convert()

with open('model.tflite', 'wb') as f:
    f.write(tflite_model)
```

### 2. Image Caching

```python
from werkzeug.contrib.cache import SimpleCache
cache = SimpleCache()

@app.route('/api/predict', methods=['POST'])
def predict():
    image_hash = hashlib.md5(image_data).hexdigest()
    
    # Check cache
    cached = cache.get(image_hash)
    if cached:
        return cached
    
    # Make prediction
    result = model.predict(image)
    
    # Cache for 1 hour
    cache.set(image_hash, result, timeout=3600)
    return result
```

### 3. CDN for Static Assets

Use Cloudflare or AWS CloudFront for static assets:

```nginx
# Serve static files from CDN
location /assets {
    proxy_pass https://cdn.your-domain.com/assets;
}
```

---

## Scaling

### Horizontal Scaling

```bash
# AWS Auto Scaling
aws autoscaling create-auto-scaling-group \
  --auto-scaling-group-name crop-disease-asg \
  --launch-configuration-name crop-disease-lc \
  --min-size 2 \
  --max-size 10 \
  --desired-capacity 2 \
  --target-group-arns arn:aws:elasticloadbalancing:...
```

### Load Balancing

```nginx
# Nginx load balancer
upstream backend {
    least_conn;
    server backend1:5000;
    server backend2:5000;
    server backend3:5000;
}

server {
    location /api {
        proxy_pass http://backend;
    }
}
```

---

## Backup & Recovery

```bash
# Backup models
aws s3 sync ./models s3://crop-disease-models/backup/

# Backup database
pg_dump -h localhost -U user dbname > backup.sql

# Restore
psql -h localhost -U user dbname < backup.sql
```

---

## Troubleshooting

### Common Issues

1. **Model not loading**
   ```bash
   # Check file permissions
   ls -la public/models/final_deployed_model/
   
   # Verify model file
   python -c "from tensorflow import keras; keras.models.load_model('public/models/final_deployed_model/best_model.h5')"
   ```

2. **CORS errors**
   ```python
   # Update CORS settings in api_server.py
   CORS(app, origins=['https://your-domain.com'])
   ```

3. **High memory usage**
   ```bash
   # Monitor memory
   htop
   
   # Adjust gunicorn workers
   gunicorn -w 2 --threads 4 api_server:app
   ```

---

## Support

For deployment issues:
- GitHub Issues: https://github.com/YOUR_USERNAME/crop-disease-detector/issues
- Email: support@crop-disease-detector.com

---

<div align="center">

**Happy Deploying! 🚀**

[⬆ Back to Top](#deployment-guide)

</div>
