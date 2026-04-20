# Smart Clinic Load Balancer

A beginner-friendly web application that helps patients find the least crowded healthcare clinics near them. The system displays real-time clinic congestion levels and uses AI-like predictions to recommend the best times to visit.

## Features

- **Clinic Directory**: Display a list of clinics with simulated real-time congestion levels (low, medium, high)
- **Location Selection**: Users can select their location to get personalized recommendations
- **Smart Recommendations**: Automatically recommends the least crowded clinic based on congestion and location
- **Appointment Booking**: Simple booking form to reserve appointments (mock data, no real database)
- **AI Predictions**: Historical data analysis to suggest the best times to visit each clinic

## Project Structure

```
SmartClinicLoadBalancer/
├── app.py                 # Flask backend application
├── requirements.txt      # Python dependencies
├── templates/
│   └── index.html       # Main HTML page
└── static/
    ├── style.css       # CSS styling
    └── script.js      # JavaScript client
```

## Prerequisites

- Python 3.11 or newer
- Web browser (Chrome, Firefox, Edge, etc.)

## Setup Instructions

### 1. Create a Virtual Environment (Recommended)

On Windows:
```bash
python -m venv venv
venv\Scripts\activate
```

On macOS/Linux:
```bash
python -m venv venv
source venv/bin/activate
```

### 2. Install Dependencies

```bash
pip install -r requirements.txt
```

### 3. Run the Application

```bash
python app.py
```

### 4. Open in Browser

Navigate to: `http://127.0.0.1:5000`

## How It Works

### Backend (app.py)

- **`/api/clinics`**: Returns list of clinics with simulated congestion levels
- **`/api/book`**: Handles appointment booking form submissions
- Mock data simulates real-time congestion using random values
- Recommendations are based on congestion levels and user location

### Frontend

- **index.html**: Main UI with clinic cards, booking form, and predictions
- **style.css**: Clean, modern blue-toned healthcare design
- **script.js**: Fetches data from API and updates the UI dynamically

## Sample Data

The application uses mock clinic data:

1. **Downtown Health Center** - Central City
2. **Green Valley Clinic** - Northside
3. **Lakeside Family Care** - Westside
4. **Sunnybrook Medical** - Eastside

Each clinic has historical "best time" data for AI predictions.

## Learning Points

This project demonstrates:

- Flask web application structure
- RESTful API design
- Frontend-backend communication
- DOM manipulation with JavaScript
- CSS styling and responsive design
- Form handling and validation

## Future Enhancements

- Add a real database for storing bookings
- Integrate with real hospital APIs
- Add user authentication
- Implement maps integration
- Add real-time updates with WebSockets

## License

This project is for educational purposes.