"""
Utility functions for Smart Clinic Load Balancer
Handles clinic loading, recommendations, and calculations
"""

import json
import os
from typing import List, Dict, Optional, Tuple
from models import Clinic, data_store


BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_FILE = os.path.join(BASE_DIR, 'data', 'clinics.json')


def load_clinics_from_json() -> List[Clinic]:
    """
    Load clinic data from JSON file
    Returns: List of Clinic objects
    """
    try:
        if not os.path.exists(DATA_FILE):
            print(f"⚠️  Clinic data file not found: {DATA_FILE}")
            return []
        
        with open(DATA_FILE, 'r') as f:
            data = json.load(f)
        
        clinics = [Clinic(clinic_data) for clinic_data in data.get('clinics', [])]
        print(f"✓ Loaded {len(clinics)} clinics from JSON file")
        return clinics
    
    except json.JSONDecodeError as e:
        print(f"❌ Error parsing JSON file: {e}")
        return []
    except Exception as e:
        print(f"❌ Error loading clinics: {e}")
        return []


def get_nearby_clinics(user_location: str, clinics: List[Clinic], limit: int = 5) -> List[Dict]:
    """
    Get nearby clinics for a user's location
    In a real app, this would use geolocation APIs
    
    Args:
        user_location: User's city/location (mocked)
        clinics: List of all clinics
        limit: Maximum number of clinics to return
    
    Returns: List of clinic dictionaries sorted by distance
    """
    # Filter clinics by location (simple string matching)
    matching_clinics = [c for c in clinics if user_location.lower() in c.city.lower() or user_location == "all"]
    
    # If no match found, return all clinics
    if not matching_clinics:
        matching_clinics = clinics
    
    # Sort by distance
    matching_clinics.sort(key=lambda c: c.distance)
    
    # Return as list of dicts
    return [c.to_dict() for c in matching_clinics[:limit]]


def recommend_best_clinic(clinics: List[Clinic]) -> Optional[Dict]:
    """
    Recommend the best clinic based on lowest wait time
    
    Args:
        clinics: List of all clinics
    
    Returns: Recommended clinic dictionary or None
    """
    if not clinics:
        return None
    
    # Sort by wait time (ascending)
    best = min(clinics, key=lambda c: c.wait_time)
    
    return {
        **best.to_dict(),
        'reason': f'Shortest wait time: {best.wait_time} minutes'
    }


def recommend_by_criteria(clinics: List[Clinic], criteria: str = 'wait_time') -> Optional[Dict]:
    """
    Recommend a clinic based on specific criteria
    
    Args:
        clinics: List of all clinics
        criteria: 'wait_time', 'distance', 'doctors', or 'capacity'
    
    Returns: Recommended clinic dictionary or None
    """
    if not clinics:
        return None
    
    criteria_map = {
        'wait_time': lambda c: c.wait_time,
        'distance': lambda c: c.distance,
        'doctors': lambda c: -c.doctors,  # Negative for descending
        'capacity': lambda c: -c.capacity  # Negative for descending
    }
    
    if criteria not in criteria_map:
        return recommend_best_clinic(clinics)
    
    best = min(clinics, key=criteria_map[criteria])
    
    reason_map = {
        'wait_time': f'Shortest wait time: {best.wait_time} minutes',
        'distance': f'Closest clinic: {best.distance} km away',
        'doctors': f'Most doctors available: {best.doctors}',
        'capacity': f'Highest capacity: {best.capacity} patients'
    }
    
    return {
        **best.to_dict(),
        'reason': reason_map[criteria]
    }


def get_busy_times_prediction(clinic: Clinic, day: str) -> Dict:
    """
    Predict busy times for a clinic on a specific day
    
    Args:
        clinic: Clinic object
        day: Day of week (e.g., 'Monday')
    
    Returns: Dictionary with predictions
    """
    prediction = clinic.predict_busy_time(day)
    
    if not prediction:
        return {'error': f'No historical data for {day}'}
    
    return {
        'clinic_id': clinic.id,
        'clinic_name': clinic.name,
        **prediction,
        'recommendation': f"Best time: {format_hour(prediction['best_hour'])} with ~{prediction['best_hour']} min wait"
    }


def format_hour(hour_index: int) -> str:
    """Convert hour index to readable time format"""
    start_hour = 8 + hour_index
    if start_hour < 12:
        return f"{start_hour}:00 AM"
    elif start_hour == 12:
        return "12:00 PM"
    else:
        return f"{start_hour - 12}:00 PM"


def calculate_statistics(clinics: List[Clinic]) -> Dict:
    """
    Calculate system-wide statistics
    
    Args:
        clinics: List of all clinics
    
    Returns: Statistics dictionary
    """
    if not clinics:
        return {}
    
    wait_times = [c.wait_time for c in clinics]
    distances = [c.distance for c in clinics]
    
    return {
        'total_clinics': len(clinics),
        'average_wait_time': round(sum(wait_times) / len(wait_times), 1),
        'min_wait_time': min(wait_times),
        'max_wait_time': max(wait_times),
        'average_distance': round(sum(distances) / len(distances), 1),
        'total_doctors': sum(c.doctors for c in clinics),
        'total_capacity': sum(c.capacity for c in clinics),
        'congestion_levels': {
            'low': len([c for c in clinics if c.get_congestion_level() == 'low']),
            'medium': len([c for c in clinics if c.get_congestion_level() == 'medium']),
            'high': len([c for c in clinics if c.get_congestion_level() == 'high'])
        }
    }


def validate_appointment(clinic_id: int, date: str, time: str, clinics: List[Clinic]) -> Tuple[bool, str]:
    """
    Validate appointment booking details
    
    Args:
        clinic_id: Clinic ID
        date: Appointment date (YYYY-MM-DD format)
        time: Appointment time (HH:MM format)
        clinics: List of all clinics
    
    Returns: Tuple of (is_valid, message)
    """
    # Check if clinic exists
    if not any(c.id == clinic_id for c in clinics):
        return False, "Clinic not found"
    
    # Check date format
    try:
        from datetime import datetime
        datetime.strptime(date, '%Y-%m-%d')
    except ValueError:
        return False, "Invalid date format. Use YYYY-MM-DD"
    
    # Check time format
    try:
        datetime.strptime(time, '%H:%M')
    except ValueError:
        return False, "Invalid time format. Use HH:MM"
    
    return True, "Valid"
