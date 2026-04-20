from flask import Flask, jsonify, render_template, request, session, redirect, url_for
import sqlite3
import random
import datetime
from functools import wraps

app = Flask(__name__)
app.secret_key = 'smart-clinic-secret-key-change-in-production'

# Database initialization
def init_db():
    conn = sqlite3.connect('clinic.db')
    c = conn.cursor()
    
    # Users table
    c.execute('''CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )''')
    
    # Bookings table
    c.execute('''CREATE TABLE IF NOT EXISTS bookings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        clinic_id INTEGER NOT NULL,
        clinic_name TEXT NOT NULL,
        patient_name TEXT NOT NULL,
        visit_time TEXT NOT NULL,
        status TEXT DEFAULT 'confirmed',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users (id)
    )''')
    
    conn.commit()
    conn.close()

# Initialize database on startup
init_db()

# Sample clinic data with coordinates for maps
clinics = [
    {
        "id": 1,
        "name": "Downtown Health Center",
        "address": "100 Main Street",
        "city": "Kigali City",
        "historical_best_time": "Weekdays 9am - 11am",
        "lat": -1.9536,
        "lng": 30.0606,
        "phone": "(250) 123-4567",
        "hours": "Mon-Fri: 8am-6pm"
    },
    {
        "id": 2,
        "name": "Green Valley Clinic",
        "address": "45 Oak Avenue",
        "city": "Northern Province",
        "historical_best_time": "Monday and Wednesday mornings",
        "lat": -1.4536,
        "lng": 29.8753,
        "phone": "(250) 234-5678",
        "hours": "Mon-Fri: 9am-5pm"
    },
    {
        "id": 3,
        "name": "Lakeside Family Care",
        "address": "22 Lake Road",
        "city": "Southern Province",
        "historical_best_time": "Tuesdays after 2pm",
        "lat": -2.3345,
        "lng": 29.7524,
        "phone": "(250) 345-6789",
        "hours": "Mon-Fri: 8am-7pm"
    },
    {
        "id": 4,
        "name": "Sunnybrook Medical",
        "address": "8 Hill Street",
        "city": "Eastern Province",
        "historical_best_time": "Fridays before noon",
        "lat": -1.8312,
        "lng": 30.4372,
        "phone": "(250) 456-7890",
        "hours": "Mon-Fri: 7am-4pm"
    },
    {
        "id": 5,
        "name": "Western Care Center",
        "address": "15 River Road",
        "city": "Western Province",
        "historical_best_time": "Thursdays after 3pm",
        "lat": -2.0694,
        "lng": 29.3547,
        "phone": "(250) 567-8901",
        "hours": "Mon-Fri: 8am-5pm"
    },
]

congestion_labels = ["low", "medium", "high"]

def simulate_congestion():
    clinic_status = []
    for clinic in clinics:
        random_value = random.randint(1, 100)
        if random_value <= 45:
            level = "low"
        elif random_value <= 75:
            level = "medium"
        else:
            level = "high"

        clinic_status.append({
            "id": clinic["id"],
            "name": clinic["name"],
            "address": clinic["address"],
            "city": clinic["city"],
            "congestion": level,
            "best_time": clinic["historical_best_time"],
            "lat": clinic["lat"],
            "lng": clinic["lng"],
            "phone": clinic["phone"],
            "hours": clinic["hours"],
        })
    return clinic_status


def recommend_clinic(clinic_status, user_location):
    priority = {"low": 0, "medium": 1, "high": 2}
    sorted_clinics = sorted(clinic_status, key=lambda c: (priority[c["congestion"]], c["name"]))

    if user_location:
        for clinic in sorted_clinics:
            if clinic["city"].lower() == user_location.lower():
                return clinic
    return sorted_clinics[0]


def login_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session:
            return jsonify({"success": False, "message": "Please log in to continue"}), 401
        return f(*args, **kwargs)
    return decorated_function


def get_db_connection():
    conn = sqlite3.connect('clinic.db')
    conn.row_factory = sqlite3.Row
    return conn


@app.route("/")
def index():
    return render_template("index.html", user_logged_in='user_id' in session)


@app.route("/api/clinics")
def api_clinics():
    user_location = request.args.get("location", "")
    clinic_status = simulate_congestion()
    recommendation = recommend_clinic(clinic_status, user_location)

    response = {
        "timestamp": datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "clinics": clinic_status,
        "recommendation": recommendation,
        "location": user_location,
    }
    return jsonify(response)


@app.route("/api/register", methods=["POST"])
def register():
    data = request.get_json() or {}
    username = data.get("username", "")
    password = data.get("password", "")
    email = data.get("email", "")

    if not username or not password or not email:
        return jsonify({"success": False, "message": "Please fill in all fields"}), 400

    try:
        conn = get_db_connection()
        c = conn.cursor()
        c.execute("INSERT INTO users (username, password, email) VALUES (?, ?, ?)", 
                  (username, password, email))
        conn.commit()
        conn.close()
        return jsonify({"success": True, "message": "Registration successful! Please log in."})
    except sqlite3.IntegrityError:
        return jsonify({"success": False, "message": "Username or email already exists"}), 400


@app.route("/api/login", methods=["POST"])
def login():
    data = request.get_json() or {}
    username = data.get("username", "")
    password = data.get("password", "")

    if not username or not password:
        return jsonify({"success": False, "message": "Please provide username and password"}), 400

    conn = get_db_connection()
    c = conn.cursor()
    c.execute("SELECT id, username FROM users WHERE username = ? AND password = ?", (username, password))
    user = c.fetchone()
    conn.close()

    if user:
        session['user_id'] = user['id']
        session['username'] = user['username']
        return jsonify({"success": True, "message": f"Welcome back, {user['username']}!"})
    else:
        return jsonify({"success": False, "message": "Invalid username or password"}), 401


@app.route("/api/logout", methods=["POST"])
def logout():
    session.clear()
    return jsonify({"success": True, "message": "Logged out successfully"})


@app.route("/api/book", methods=["POST"])
@login_required
def api_book():
    data = request.get_json() or {}
    clinic_id = data.get("clinicId")
    visit_time = data.get("visitTime", "")

    if clinic_id is None or not visit_time:
        return jsonify({"success": False, "message": "Please select a clinic and visit time"}), 400

    selected_clinic = next((c for c in clinics if c["id"] == int(clinic_id)), None)
    if not selected_clinic:
        return jsonify({"success": False, "message": "Selected clinic not found"}), 400

    conn = get_db_connection()
    c = conn.cursor()
    c.execute("SELECT username FROM users WHERE id = ?", (session['user_id'],))
    user = c.fetchone()
    
    c.execute("""INSERT INTO bookings (user_id, clinic_id, clinic_name, patient_name, visit_time) 
                 VALUES (?, ?, ?, ?, ?)""",
              (session['user_id'], clinic_id, selected_clinic['name'], user['username'], visit_time))
    booking_id = c.lastrowid
    conn.commit()
    conn.close()

    message = f"Your appointment at {selected_clinic['name']} is booked for {visit_time}. Booking ID: {booking_id}"
    return jsonify({"success": True, "message": message})


@app.route("/api/my-bookings")
@login_required
def my_bookings():
    conn = get_db_connection()
    c = conn.cursor()
    c.execute("""SELECT id, clinic_name, patient_name, visit_time, status, created_at 
                 FROM bookings WHERE user_id = ? ORDER BY visit_time DESC""", 
              (session['user_id'],))
    bookings = c.fetchall()
    conn.close()
    
    booking_list = []
    for b in bookings:
        booking_list.append({
            "id": b["id"],
            "clinic_name": b["clinic_name"],
            "patient_name": b["patient_name"],
            "visit_time": b["visit_time"],
            "status": b["status"],
            "created_at": b["created_at"]
        })
    return jsonify({"success": True, "bookings": booking_list})


@app.route("/api/check-auth")
def check_auth():
    if 'user_id' in session:
        return jsonify({"success": True, "logged_in": True, "username": session.get('username')})
    return jsonify({"success": True, "logged_in": False})


if __name__ == "__main__":
    app.run(debug=True)