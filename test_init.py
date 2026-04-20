from app import init_dashboard_data
try:
    init_dashboard_data()
    print("Dashboard data initialized successfully")
except Exception as e:
    print(f"Error initializing dashboard data: {e}")
    import traceback
    traceback.print_exc()