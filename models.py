"""
Data models for Smart Clinic Load Balancer
Handles clinic objects and booking records
"""

import json
import os
from datetime import datetime, timedelta
from typing import List, Dict, Optional


class Clinic:
    """Represents a clinic with wait times and historical data"""
    
    def __init__(self, clinic_data: Dict):
        """Initialize clinic from dictionary"""
        self.id = clinic_data.get('id')
        self.name = clinic_data.get('name')
        self.address = clinic_data.get('address')
        self.city = clinic_data.get('city')
        self.distance = clinic_data.get('distance')  # in km
        self.wait_time = clinic_data.get('wait_time')  # in minutes
        self.capacity = clinic_data.get('capacity')
        self.doctors = clinic_data.get('doctors')
        self.phone = clinic_data.get('phone')
        self.hours = clinic_data.get('hours')
        self.lat = clinic_data.get('lat')
        self.lng = clinic_data.get('lng')
        self.historical_data = clinic_data.get('historical_data', {})
        self.specialists = clinic_data.get('specialists', [])
    
    def get_congestion_level(self) -> str:
        """
        Calculate congestion level based on wait time
        Returns: 'low' (0-15 min), 'medium' (16-35 min), 'high' (36+ min)
        """
        if self.wait_time <= 15:
            return 'low'
        elif self.wait_time <= 35:
            return 'medium'
        else:
            return 'high'
    
    def get_occupancy_percentage(self) -> float:
        """Calculate occupancy percentage based on wait time and capacity"""
        if self.capacity == 0:
            return 0
        estimated_patients = (self.wait_time / 5)  # rough estimate
        return min(100, (estimated_patients / self.capacity) * 100)
    
    def predict_busy_time(self, day: str) -> Dict:
        """
        Predict busy times for a specific day using historical data
        Returns average wait times by hour
        """
        if day.lower() not in self.historical_data:
            return {}
        
        hourly_data = self.historical_data[day.lower()]
        return {
            'day': day,
            'average_wait': sum(hourly_data) / len(hourly_data) if hourly_data else 0,
            'peak_hour': max(hourly_data) if hourly_data else 0,
            'best_hour': min(hourly_data) if hourly_data else 0,
            'hourly_breakdown': hourly_data
        }
    
    def to_dict(self) -> Dict:
        """Convert clinic object to dictionary for JSON response"""
        return {
            'id': self.id,
            'name': self.name,
            'address': self.address,
            'city': self.city,
            'distance': self.distance,
            'wait_time': self.wait_time,
            'capacity': self.capacity,
            'doctors': self.doctors,
            'phone': self.phone,
            'hours': self.hours,
            'lat': self.lat,
            'lng': self.lng,
            'congestion': self.get_congestion_level(),
            'occupancy': round(self.get_occupancy_percentage(), 1),
            'specialists': self.specialists
        }


class Appointment:
    """Represents a booked appointment"""
    
    def __init__(self, patient_name: str, clinic_id: int, date: str, time: str, visit_type: str):
        """Initialize appointment"""
        self.id = datetime.now().timestamp()  # Simple ID generation
        self.patient_name = patient_name
        self.clinic_id = clinic_id
        self.date = date
        self.time = time
        self.visit_type = visit_type
        self.duration_minutes = 30
        self.status = 'confirmed'
        self.created_at = datetime.now().isoformat()
    
    def get_expected_end_time(self) -> str:
        """Calculate the expected finish time for the appointment"""
        try:
            appointment_time = datetime.strptime(self.time, '%H:%M')
            end_time = appointment_time + timedelta(minutes=self.duration_minutes)
            return end_time.strftime('%I:%M %p')
        except ValueError:
            return self.time

    def to_dict(self) -> Dict:
        """Convert appointment to dictionary"""
        return {
            'id': self.id,
            'patient_name': self.patient_name,
            'clinic_id': self.clinic_id,
            'date': self.date,
            'time': self.time,
            'visit_type': self.visit_type,
            'duration_minutes': self.duration_minutes,
            'expected_end_time': self.get_expected_end_time(),
            'status': self.status,
            'created_at': self.created_at
        }


class User:
    """Represents a registered user"""
    
    def __init__(self, username: str, email: str, password: str):
        """Initialize user"""
        self.id = datetime.now().timestamp()
        self.username = username
        self.email = email
        self.password = password  # In production, this should be hashed!
        self.created_at = datetime.now().isoformat()
    
    def to_dict(self) -> Dict:
        """Convert user to dictionary (excludes password)"""
        return {
            'id': self.id,
            'username': self.username,
            'email': self.email,
            'created_at': self.created_at
        }


class DataStore:
    """In-memory data store for clinics, appointments, and users"""
    
    def __init__(self):
        """Initialize data store"""
        self.appointments: List[Appointment] = []
        self.users: Dict[str, User] = {}
        self.clinics: List[Clinic] = []
    
    def add_appointment(self, appointment: Appointment) -> bool:
        """Add appointment to store"""
        self.appointments.append(appointment)
        return True
    
    def get_appointments(self, clinic_id: Optional[int] = None) -> List[Dict]:
        """Get all appointments, optionally filtered by clinic"""
        if clinic_id:
            return [a.to_dict() for a in self.appointments if a.clinic_id == clinic_id]
        return [a.to_dict() for a in self.appointments]
    
    def add_user(self, user: User) -> bool:
        """Add user to store"""
        if user.username in self.users:
            return False
        self.users[user.username] = user
        return True
    
    def get_user(self, username: str) -> Optional[User]:
        """Get user by username"""
        return self.users.get(username)
    
    def user_exists(self, username: str) -> bool:
        """Check if user exists"""
        return username in self.users


# Global data store instance
data_store = DataStore()
