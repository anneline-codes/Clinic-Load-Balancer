# Smart Clinic Load Balancer - Backend API Documentation

## Overview

A Flask-based backend for a clinic load-balancing system that recommends the best clinics to patients based on real-time congestion, wait times, and historical data. The system includes AI-like predictions to forecast busy times and help patients schedule appointments at optimal times.

## Features

✅ **Clinic Management**: Load clinic data from JSON files with coordinates, capacity, and doctors
✅ **Smart Recommendations**: Recommend clinics based on wait time, distance, available doctors, or capacity
✅ **Busy Time Predictions**: Predict patient loads using historical data for each day of the week
✅ **User Authentication**: Simple user registration and login system
✅ **Appointment Booking**: Patients can book appointments at clinics with validation
✅ **Real-time Statistics**: System-wide analytics on congestion levels and wait times

## Project Structure

```
SmartClinicLoadBalancer/main/
├── app.py                    # Flask application & routes
├── models.py                 # Data models (Clinic, Appointment, User)
├── utils.py                  # Utility functions (recommendations, predictions)
├── data/
│   └── clinics.json         # Clinic data file
├── templates/
│   ├── index.html           # Dashboard
│   ├── login.html           # Login page
│   └── signup.html          # Sign-up page
├── static/
│   ├── script.js            # Frontend JavaScript
│   └── style.css            # Frontend CSS
├── requirements.txt          # Python dependencies
├── README.md                 # Project documentation
└── clinic.db                # SQLite database (auto-created)
```

## Installation & Setup

### Prerequisites

- Python 3.8 or higher
- pip (Python package manager)

### 1. Clone or Extract the Project

```bash
cd SmartClinicLoadBalancer/main
```

### 2. Create Virtual Environment

**On Windows:**

```bash
python -m venv venv
venv\Scripts\activate
```

**On macOS/Linux:**

```bash
python -m venv venv
source venv/bin/activate
```

### 3. Install Dependencies

```bash
pip install -r requirements.txt
```

### 4. Run the Server

```bash
python app.py
```

You should see:

```
============================================================
Smart Clinic Load Balancer - Flask Backend
============================================================
✓ Loaded 5 clinics from JSON file
✓ Database path: .../clinic.db
✓ Data file: .../data/clinics.json

Starting server...
Visit http://127.0.0.1:5000 to access the application
============================================================
```

### 5. Open in Browser

Navigate to: **http://127.0.0.1:5000**

## Data Models

### Clinic Model

```python
{
    "id": 1,
    "name": "Downtown Health Center",
    "address": "100 Main Street",
    "city": "Kigali City",
    "distance": 0.5,           # km
    "wait_time": 42,           # minutes
    "capacity": 120,           # max patients
    "doctors": 8,
    "phone": "(250) 123-4567",
    "hours": "Mon-Fri: 8am-6pm",
    "lat": -1.9536,
    "lng": 30.0606,
    "congestion": "high",      # calculated: low/medium/high
    "occupancy": 35.0,         # percentage
    "historical_data": {
        "monday": [8, 12, 18, ...],    # hourly wait times
        "tuesday": [...],
        ...
    }
}
```

### Appointment Model

```python
{
    "id": 1234567890.123,
    "patient_name": "John Doe",
    "clinic_id": 1,
    "date": "2024-04-25",
    "time": "14:30",
    "visit_type": "General Consultation",
    "status": "confirmed",
    "created_at": "2024-04-20T10:30:00.123456"
}
```

### User Model

```python
{
    "id": 1234567890.123,
    "username": "johndoe",
    "email": "john@example.com",
    "created_at": "2024-04-20T10:30:00.123456"
}
```

## API Endpoints

### Authentication

#### Sign Up

```
POST /signup
Content-Type: application/json

Request:
{
    "username": "johndoe",
    "email": "john@example.com",
    "password": "securepass123"
}

Response (201):
{
    "success": true,
    "message": "Signup successful! Please log in.",
    "user": {
        "id": 1234567890.123,
        "username": "johndoe",
        "email": "john@example.com",
        "created_at": "2024-04-20T10:30:00"
    }
}
```

#### Log In

```
POST /login
Content-Type: application/json

Request:
{
    "username": "johndoe",
    "password": "securepass123"
}

Response (200):
{
    "success": true,
    "message": "Welcome back, johndoe!",
    "user": {
        "id": 1234567890.123,
        "username": "johndoe",
        "email": "john@example.com",
        "created_at": "2024-04-20T10:30:00"
    }
}
```

#### Log Out

```
GET /logout
OR
POST /logout

Response: Clears session and redirects to home page
```

#### Check Authentication Status

```
GET /api/auth/check

Response (200):
{
    "logged_in": true,
    "username": "johndoe"
}
```

### Clinics

#### Get Nearby Clinics

```
GET /api/clinics?location=Kigali&limit=5

Query Parameters:
- location: User's city/location (default: 'all')
- limit: Max number of results (default: 5)

Response (200):
{
    "success": true,
    "location": "Kigali",
    "count": 3,
    "clinics": [
        {
            "id": 1,
            "name": "Downtown Health Center",
            "address": "100 Main Street",
            "distance": 0.5,
            "wait_time": 42,
            "congestion": "high",
            "occupancy": 35.0,
            ...
        },
        ...
    ],
    "timestamp": "2024-04-20T10:30:00.123456"
}
```

#### Get Clinic Details

```
GET /api/clinics/1

Response (200):
{
    "success": true,
    "clinic": {
        "id": 1,
        "name": "Downtown Health Center",
        "address": "100 Main Street",
        "city": "Kigali City",
        "distance": 0.5,
        "wait_time": 42,
        "capacity": 120,
        "doctors": 8,
        "phone": "(250) 123-4567",
        "hours": "Mon-Fri: 8am-6pm",
        "congestion": "high",
        "occupancy": 35.0,
        ...
    }
}
```

### Recommendations

#### Get Clinic Recommendation

```
GET /api/recommend?criteria=wait_time

Query Parameters:
- criteria: Selection criteria
  - 'wait_time' (default): Clinic with shortest wait
  - 'distance': Closest clinic
  - 'doctors': Clinic with most doctors
  - 'capacity': Clinic with highest capacity

Response (200):
{
    "success": true,
    "criteria": "wait_time",
    "recommendation": {
        "id": 5,
        "name": "Western Care Center",
        "wait_time": 12,
        "reason": "Shortest wait time: 12 minutes",
        ...
    }
}
```

#### Predict Busy Times

```
GET /api/busy-times/1?day=Monday

Query Parameters:
- day: Day of week (Monday, Tuesday, Wednesday, Thursday, Friday)

Response (200):
{
    "success": true,
    "prediction": {
        "clinic_id": 1,
        "clinic_name": "Downtown Health Center",
        "day": "Monday",
        "average_wait": 22.5,
        "peak_hour": 40,
        "best_hour": 8,
        "hourly_breakdown": [8, 12, 18, 25, 30, 35, 38, 40, 35, 28, 18],
        "recommendation": "Best time: 8:00 AM with ~8 min wait"
    }
}
```

#### Get System Statistics

```
GET /api/statistics

Response (200):
{
    "success": true,
    "statistics": {
        "total_clinics": 5,
        "average_wait_time": 27.0,
        "min_wait_time": 12,
        "max_wait_time": 42,
        "average_distance": 3.18,
        "total_doctors": 26,
        "total_capacity": 410,
        "congestion_levels": {
            "low": 2,
            "medium": 2,
            "high": 1
        }
    }
}
```

### Bookings

#### Book Appointment (Requires Login)

```
POST /api/book
Content-Type: application/json

Request:
{
    "clinic_id": 1,
    "date": "2024-04-25",
    "time": "14:30",
    "visit_type": "Follow-up",
    "patient_name": "John Doe"
}

Response (201):
{
    "success": true,
    "message": "Appointment booked at Downtown Health Center",
    "appointment": {
        "id": 1234567890.123,
        "patient_name": "John Doe",
        "clinic_id": 1,
        "date": "2024-04-25",
        "time": "14:30",
        "visit_type": "Follow-up",
        "status": "confirmed",
        "created_at": "2024-04-20T10:30:00.123456"
    }
}
```

#### Get My Appointments (Requires Login)

```
GET /api/my-appointments

Response (200):
{
    "success": true,
    "count": 2,
    "appointments": [
        {
            "id": 1234567890.123,
            "patient_name": "John Doe",
            "clinic_id": 1,
            "date": "2024-04-25",
            "time": "14:30",
            ...
        },
        ...
    ]
}
```

#### Get Clinic Appointments

```
GET /api/appointments/clinic/1

Response (200):
{
    "success": true,
    "clinic_id": 1,
    "count": 3,
    "appointments": [...]
}
```

### System Information

#### API Info

```
GET /api/info

Response (200):
{
    "service": "Smart Clinic Load Balancer",
    "version": "1.0",
    "description": "AI-powered clinic recommendation and appointment booking system",
    "endpoints": {...},
    "timestamp": "2024-04-20T10:30:00.123456"
}
```

#### Health Check

```
GET /health

Response (200):
{
    "status": "healthy",
    "service": "Smart Clinic Load Balancer API",
    "version": "1.0",
    "clinics_loaded": 5,
    "timestamp": "2024-04-20T10:30:00.123456"
}
```

## Error Handling

All errors follow a consistent JSON format:

```json
{
  "success": false,
  "message": "Error description"
}
```

### Error Codes

| Code | Meaning                                  |
| ---- | ---------------------------------------- |
| 200  | Success                                  |
| 201  | Created (booking successful)             |
| 400  | Bad Request (validation error)           |
| 401  | Unauthorized (login required)            |
| 404  | Not Found (clinic/appointment not found) |
| 500  | Internal Server Error                    |

## Example Workflows

### 1. Patient Finds Best Clinic and Books Appointment

```bash
# 1. Get recommendation
curl "http://localhost:5000/api/recommend?criteria=wait_time"

# 2. View clinic details
curl "http://localhost:5000/api/clinics/1"

# 3. Check busy times for preferred day
curl "http://localhost:5000/api/busy-times/1?day=Monday"

# 4. Sign up (if new user)
curl -X POST http://localhost:5000/signup \
  -H "Content-Type: application/json" \
  -d '{"username":"john","email":"john@example.com","password":"secure123"}'

# 5. Log in
curl -X POST http://localhost:5000/login \
  -H "Content-Type: application/json" \
  -d '{"username":"john","password":"secure123"}'

# 6. Book appointment
curl -X POST http://localhost:5000/api/book \
  -H "Content-Type: application/json" \
  -d '{"clinic_id":1,"date":"2024-04-25","time":"09:00","visit_type":"General Consultation"}'
```

### 2. Get System Overview

```bash
# Get all available clinics
curl "http://localhost:5000/api/clinics?location=all"

# Get system statistics
curl "http://localhost:5000/api/statistics"

# Get API documentation
curl "http://localhost:5000/api/info"
```

## Testing with Python

```python
import requests
import json

BASE_URL = "http://localhost:5000"

# 1. Sign up
signup_data = {
    "username": "testuser",
    "email": "test@example.com",
    "password": "testpass123"
}
response = requests.post(f"{BASE_URL}/signup", json=signup_data)
print(response.json())

# 2. Log in
login_data = {
    "username": "testuser",
    "password": "testpass123"
}
session = requests.Session()
response = session.post(f"{BASE_URL}/login", json=login_data)
print(response.json())

# 3. Get recommendation
response = session.get(f"{BASE_URL}/api/recommend?criteria=wait_time")
print(response.json())

# 4. Book appointment
booking_data = {
    "clinic_id": 1,
    "date": "2024-04-25",
    "time": "14:30",
    "visit_type": "General Consultation"
}
response = session.post(f"{BASE_URL}/api/book", json=booking_data)
print(response.json())

# 5. Get my appointments
response = session.get(f"{BASE_URL}/api/my-appointments")
print(response.json())
```

## Congestion Level Logic

Congestion levels are calculated based on wait time:

- **Low**: 0-15 minutes → Good availability
- **Medium**: 16-35 minutes → Moderate congestion
- **High**: 36+ minutes → High congestion, consider alternatives

## Data Storage

### In-Memory Storage

- **Users**: Stored in `data_store.users` dictionary
- **Appointments**: Stored in `data_store.appointments` list
- **Clinics**: Loaded from `data/clinics.json` at startup

### Optional Database Integration

The system is designed to easily integrate with SQLite or any other database:

```python
# Currently uses in-memory storage via models.py
# To add database support, extend the DataStore class
```

## Performance Tips

1. **Cache clinic data**: Load clinics once at startup (done automatically)
2. **Limit results**: Use the `limit` parameter on `/api/clinics`
3. **Batch recommendations**: Get all recommendations with one API call
4. **Use predictions wisely**: Generate predictions only when needed

## Security Notes

⚠️ **This is a demo application. For production use:**

1. **Hash passwords**: Use `bcrypt` or `werkzeug.security.generate_password_hash`
2. **Use HTTPS**: Encrypt all API traffic
3. **Add rate limiting**: Prevent API abuse
4. **Validate all input**: Current validation is minimal
5. **Use JWT tokens**: Replace session-based auth for APIs
6. **Database**: Replace in-memory storage with persistent database
7. **Environment variables**: Store secrets in `.env` file

## Troubleshooting

### Issue: "No clinics loaded"

- Check if `data/clinics.json` exists
- Verify JSON file is valid: `python -m json.tool data/clinics.json`

### Issue: "Port 5000 already in use"

- Change port: `app.run(port=5001)`
- Or kill process: `lsof -i :5000` (macOS/Linux) or `netstat -ano | findstr 5000` (Windows)

### Issue: Module not found errors

- Reinstall dependencies: `pip install -r requirements.txt`
- Verify virtual environment is activated

## Contributing

To extend the system:

1. Add new clinics in `data/clinics.json`
2. Add new recommendation criteria in `utils.py`
3. Extend models in `models.py`
4. Add new routes in `app.py`

## License

This project is for educational purposes.

## Support

For issues or questions:

1. Check error messages in console
2. Review this documentation
3. Check `/api/info` endpoint for available routes
