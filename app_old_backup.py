"""
Smart Clinic Load Balancer - Backend API
A Flask application for clinic recommendation and appointment booking
with AI-like predictive features for patient load balancing.
"""

from flask import Flask, jsonify, render_template, request, session, redirect, url_for
import os
from functools import wraps
from datetime import datetime

# Import our custom modules
from models import Clinic, Appointment, User, data_store
from utils import (
    load_clinics_from_json, get_nearby_clinics, recommend_best_clinic,
    recommend_by_criteria, get_busy_times_prediction, calculate_statistics,
    validate_appointment
)

# ==================== INITIALIZATION ====================

BASE_DIR = os.path.abspath(os.path.dirname(__file__))
app = Flask(__name__)
app.secret_key = 'smart-clinic-secret-key-change-in-production'

# Load clinics from JSON file on startup
CLINICS = load_clinics_from_json()

if not CLINICS:
    print("⚠️  Warning: No clinics loaded. Using empty list.")


# ==================== MIDDLEWARE & DECORATORS ====================

def login_required(f):
    """Decorator to require user login for certain endpoints"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session:
            return jsonify({"success": False, "message": "Please log in to continue"}), 401
        return f(*args, **kwargs)
    return decorated_function


# ==================== AUTH ROUTES ====================

@app.route("/signup", methods=["GET", "POST"])
def signup():
    """
    User signup page (GET) and registration endpoint (POST)
    
    POST parameters (JSON):
    - username: Desired username
    - email: User email
    - password: User password
    
    Returns: User object and success message on success
    """
    if request.method == "POST":
        data = request.get_json() or {}
        username = data.get("username", "").strip()
        email = data.get("email", "").strip()
        password = data.get("password", "").strip()
        
        # Validate input
        if not username or not email or not password:
            return jsonify({
                "success": False,
                "message": "Username, email, and password are required"
            }), 400
        
        if len(password) < 6:
            return jsonify({
                "success": False,
                "message": "Password must be at least 6 characters long"
            }), 400
        
        # Check if username already exists
        if data_store.user_exists(username):
            return jsonify({
                "success": False,
                "message": "Username already taken. Please try another."
            }), 400
        
        # Create new user
        user = User(username, email, password)
        if data_store.add_user(user):
            return jsonify({
                "success": True,
                "message": "Signup successful! Please log in.",
                "user": user.to_dict()
            }), 201
        else:
            return jsonify({
                "success": False,
                "message": "Signup failed. Please try again."
            }), 500
    
    # GET request - already logged in users should go to the dashboard
    if 'user_id' in session:
        return redirect(url_for('index'))

    return render_template("auth.html")


@app.route("/login", methods=["GET", "POST"])
def login():
    """
    User login page (GET) and authentication endpoint (POST)
    
    POST parameters (JSON):
    - username: User username
    - password: User password
    
    Returns: User object and session token on successful login
    """
    if request.method == "POST":
        data = request.get_json() or {}
        username = data.get("username", "").strip()
        password = data.get("password", "").strip()
        
        # Validate input
        if not username or not password:
            return jsonify({
                "success": False,
                "message": "Username and password are required"
            }), 400
        
        # Verify credentials
        user = data_store.get_user(username)
        if user and user.password == password:
            session['user_id'] = str(user.id)
            session['username'] = user.username
            
            return jsonify({
                "success": True,
                "message": f"Welcome back, {user.username}!",
                "user": user.to_dict()
            }), 200
        else:
            return jsonify({
                "success": False,
                "message": "Invalid username or password"
            }), 401
    
    # GET request - already logged in users should go to the dashboard
    if 'user_id' in session:
        return redirect(url_for('index'))

    return render_template("auth.html")


@app.route("/logout", methods=["POST", "GET"])
def logout():
    """Logout user and clear session"""
    session.clear()
    if request.headers.get('Content-Type') == 'application/json':
        return jsonify({"success": True, "message": "Logged out successfully"})
    return redirect(url_for('index'))


@app.route("/api/auth/check", methods=["GET"])
def check_auth():
    """Check current authentication status"""
    if 'user_id' in session:
        return jsonify({
            "logged_in": True,
            "username": session.get('username')
        })
    return jsonify({"logged_in": False})


# ==================== CLINIC ROUTES ====================

@app.route("/api/clinics", methods=["GET"])
def api_clinics():
    """
    Get nearby clinics based on user location
    
    Query parameters:
    - location: User's city/location (default: 'all')
    - limit: Maximum number of results (default: 5)
    
    Returns: List of clinics sorted by distance
    Example: /api/clinics?location=Kigali&limit=3
    """
    location = request.args.get("location", "all")
    limit = request.args.get("limit", 5, type=int)
    
    # Validate limit
    limit = max(1, min(limit, len(CLINICS)))
    
    # Get nearby clinics
    nearby = get_nearby_clinics(location, CLINICS, limit)
    
    return jsonify({
        "success": True,
        "location": location,
        "count": len(nearby),
        "clinics": nearby,
        "timestamp": datetime.now().isoformat()
    }), 200


@app.route("/api/clinics/<int:clinic_id>", methods=["GET"])
def is_time_in_range(current_time: str, start_time: str, end_time: str) -> bool:
    """Return true if the current_time falls between the start and end times."""
    try:
        current = datetime.strptime(current_time, '%H:%M')
        start = datetime.strptime(start_time, '%H:%M')
        end = datetime.strptime(end_time, '%H:%M')
        return start <= current <= end
    except ValueError:
        return False


def api_clinic_detail(clinic_id):
    """
    Get detailed information about a specific clinic
    
    Parameters:
    - clinic_id: ID of the clinic
    
    Returns: Clinic details including historical data
    """
    clinic = next((c for c in CLINICS if c.id == clinic_id), None)
    
    if not clinic:
        return jsonify({
            "success": False,
            "message": f"Clinic with ID {clinic_id} not found"
        }), 404
    
    return jsonify({
        "success": True,
        "clinic": clinic.to_dict()
    }), 200


@app.route('/api/clinics/<int:clinic_id>/specialists', methods=['GET'])
def api_clinic_specialists(clinic_id):
    """Get specialists available at a clinic for a given time."""
    clinic = next((c for c in CLINICS if c.id == clinic_id), None)
    if not clinic:
        return jsonify({"success": False, "message": f"Clinic with ID {clinic_id} not found"}), 404

    filter_time = request.args.get('time')
    specialists = clinic.specialists if hasattr(clinic, 'specialists') else []

    if filter_time:
        available = [s for s in specialists if is_time_in_range(filter_time, s.get('available_from', '00:00'), s.get('available_to', '23:59'))]
    else:
        available = specialists

    return jsonify({
        "success": True,
        "clinic_id": clinic_id,
        "time": filter_time,
        "specialists": available,
        "count": len(available)
    }), 200


# ==================== RECOMMENDATION ROUTES ====================

@app.route("/api/recommend", methods=["GET"])
def api_recommend():
    """
    Get clinic recommendation based on criteria
    
    Query parameters:
    - criteria: Selection criteria
      - 'wait_time': Shortest wait time (default)
      - 'distance': Closest clinic
      - 'doctors': Most doctors available
      - 'capacity': Highest patient capacity
    
    Returns: Recommended clinic with reason for recommendation
    Example: /api/recommend?criteria=distance
    """
    criteria = request.args.get("criteria", "wait_time")
    
    if not CLINICS:
        return jsonify({
            "success": False,
            "message": "No clinics available"
        }), 404
    
    recommendation = recommend_by_criteria(CLINICS, criteria)
    
    if not recommendation:
        return jsonify({
            "success": False,
            "message": "Unable to generate recommendation"
        }), 500
    
    return jsonify({
        "success": True,
        "criteria": criteria,
        "recommendation": recommendation
    }), 200


@app.route("/api/busy-times/<int:clinic_id>", methods=["GET"])
def api_busy_times(clinic_id):
    """
    Get busy time predictions for a clinic
    
    Query parameters:
    - day: Day of week (Monday, Tuesday, Wednesday, Thursday, Friday)
    
    Uses historical data to predict hourly patient load and wait times.
    
    Returns: Hourly predictions and best times to visit
    Example: /api/busy-times/1?day=Monday
    """
    day = request.args.get("day", "Monday")
    
    clinic = next((c for c in CLINICS if c.id == clinic_id), None)
    
    if not clinic:
        return jsonify({
            "success": False,
            "message": f"Clinic with ID {clinic_id} not found"
        }), 404
    
    prediction = get_busy_times_prediction(clinic, day)
    
    if 'error' in prediction:
        return jsonify({
            "success": False,
            "message": prediction['error']
        }), 400
    
    return jsonify({
        "success": True,
        "prediction": prediction
    }), 200


@app.route("/api/statistics", methods=["GET"])
def api_statistics():
    """
    Get system-wide statistics about all clinics
    
    Returns:
    - Total clinics
    - Average wait time across all clinics
    - Min and max wait times
    - Average distance
    - Total doctors available
    - Total capacity
    - Distribution of congestion levels
    """
    if not CLINICS:
        return jsonify({
            "success": False,
            "message": "No clinic data available"
        }), 404
    
    stats = calculate_statistics(CLINICS)
    
    return jsonify({
        "success": True,
        "statistics": stats
    }), 200


# ==================== BOOKING ROUTES ====================

@app.route("/api/book", methods=["POST"])
@login_required
def api_book():
    """
    Book an appointment at a clinic
    Requires: User must be logged in
    
    POST parameters (JSON):
    - clinic_id: ID of the clinic
    - date: Appointment date (YYYY-MM-DD format)
    - time: Appointment time (HH:MM format)
    - visit_type: Type of visit (default: "General Consultation")
    - patient_name: Patient full name (default: logged-in username)
    
    Returns: Appointment confirmation with ID
    Example:
    {
      "clinic_id": 1,
      "date": "2024-04-25",
      "time": "14:30",
      "visit_type": "Follow-up",
      "patient_name": "John Doe"
    }
    """
    data = request.get_json() or {}
    
    clinic_id = data.get("clinic_id")
    date = data.get("date")
    time = data.get("time")
    visit_type = data.get("visit_type", "General Consultation")
    patient_name = data.get("patient_name", session.get('username', 'Guest'))
    
    # Validate input
    if not clinic_id or not date or not time:
        return jsonify({
            "success": False,
            "message": "Clinic ID, date, and time are required"
        }), 400
    
    # Validate appointment details
    is_valid, message = validate_appointment(clinic_id, date, time, CLINICS)
    if not is_valid:
        return jsonify({
            "success": False,
            "message": message
        }), 400
    
    # Create appointment
    appointment = Appointment(patient_name, clinic_id, date, time, visit_type)
    data_store.add_appointment(appointment)
    
    clinic = next(c for c in CLINICS if c.id == clinic_id)
    
    return jsonify({
        "success": True,
        "message": f"Appointment booked at {clinic.name}",
        "appointment": appointment.to_dict()
    }), 201


@app.route("/api/my-appointments", methods=["GET"])
@login_required
def api_my_appointments():
    """
    Get all appointments for the logged-in user
    Requires: User must be logged in
    
    Returns: List of user's appointments
    """
    appointments = data_store.get_appointments()
    
    return jsonify({
        "success": True,
        "count": len(appointments),
        "appointments": appointments
    }), 200


@app.route("/api/appointments/clinic/<int:clinic_id>", methods=["GET"])
def api_clinic_appointments(clinic_id):
    """
    Get all appointments for a specific clinic
    
    Parameters:
    - clinic_id: ID of the clinic
    
    Returns: List of appointments at the clinic
    """
    appointments = data_store.get_appointments(clinic_id)
    
    return jsonify({
        "success": True,
        "clinic_id": clinic_id,
        "count": len(appointments),
        "appointments": appointments
    }), 200


# ==================== HEALTH & INFO ROUTES ====================

@app.route("/", methods=["GET"])
def index():
    """Main dashboard page"""
    return render_template(
        "index.html",
        user_logged_in='user_id' in session,
        username=session.get('username')
    )


@app.route("/health", methods=["GET"])
def health():
    """Health check endpoint"""
    return jsonify({
        "status": "healthy",
        "service": "Smart Clinic Load Balancer API",
        "version": "1.0",
        "clinics_loaded": len(CLINICS),
        "timestamp": datetime.now().isoformat()
    }), 200


@app.route("/api/info", methods=["GET"])
def api_info():
    """Get API information and available endpoints"""
    return jsonify({
        "service": "Smart Clinic Load Balancer",
        "version": "1.0",
        "description": "AI-powered clinic recommendation and appointment booking system",
        "endpoints": {
            "auth": {
                "GET /login": "Combined authentication page (login/signup tabs)",
                "GET /signup": "Combined authentication page (login/signup tabs)",
                "POST /api/auth/check": "Check authentication status",
                "POST /logout": "Logout user"
            },
            "clinics": {
                "GET /api/clinics": "Get nearby clinics",
                "GET /api/clinics/<id>": "Get clinic details"
            },
            "recommendations": {
                "GET /api/recommend": "Get clinic recommendation",
                "GET /api/busy-times/<id>": "Predict busy times",
                "GET /api/statistics": "Get system statistics"
            },
            "bookings": {
                "POST /api/book": "Book appointment (requires login)",
                "GET /api/my-appointments": "Get user appointments (requires login)",
                "GET /api/appointments/clinic/<id>": "Get clinic appointments"
            }
        },
        "timestamp": datetime.now().isoformat()
    }), 200


# ==================== ERROR HANDLERS ====================

@app.errorhandler(404)
def not_found(error):
    """Handle 404 errors"""
    return jsonify({
        "success": False,
        "message": "Endpoint not found",
        "error": str(error)
    }), 404


@app.errorhandler(500)
def internal_error(error):
    """Handle 500 errors"""
    return jsonify({
        "success": False,
        "message": "Internal server error",
        "error": str(error)
    }), 500


# ==================== STARTUP ====================

if __name__ == '__main__':
    print("=" * 60)
    print("Smart Clinic Load Balancer - Flask Backend")
    print("=" * 60)
    print(f"✓ Loaded {len(CLINICS)} clinics")
    print(f"✓ Database path: {BASE_DIR}/clinic.db")
    print(f"✓ Data file: {BASE_DIR}/data/clinics.json")
    print()
    print("Starting server...")
    print("Visit http://127.0.0.1:5000 to access the application")
    print("=" * 60)
    
    app.run(debug=True, host='0.0.0.0', port=5000)
