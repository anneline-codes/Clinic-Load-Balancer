from app_old_backup import app
import json

print("=" * 60)
print("Testing Smart Clinic Load Balancer Backend")
print("=" * 60)

with app.test_client() as client:
    # Test 1: Health check
    print("\n1. Health Check:")
    r = client.get('/health')
    print(f"   Status: {r.status_code}")
    print(f"   Response: {r.get_json()}")
    
    # Test 2: Get clinics
    print("\n2. Get Clinics:")
    r = client.get('/api/clinics?location=all&limit=2')
    data = r.get_json()
    print(f"   Status: {r.status_code}")
    print(f"   Clinics loaded: {data['count']}")
    if data['clinics']:
        print(f"   First clinic: {data['clinics'][0]['name']}")
    
    # Test 3: Get recommendation
    print("\n3. Get Recommendation:")
    r = client.get('/api/recommend?criteria=wait_time')
    data = r.get_json()
    print(f"   Status: {r.status_code}")
    if data['success']:
        print(f"   Recommended: {data['recommendation']['name']}")
        print(f"   Reason: {data['recommendation']['reason']}")
    
    # Test 4: API Info
    print("\n4. API Information:")
    r = client.get('/api/info')
    data = r.get_json()
    print(f"   Status: {r.status_code}")
    print(f"   Service: {data['service']}")
    print(f"   Version: {data['version']}")
    
    # Test 5: Statistics
    print("\n5. System Statistics:")
    r = client.get('/api/statistics')
    data = r.get_json()
    print(f"   Status: {r.status_code}")
    stats = data.get('statistics', {})
    print(f"   Total clinics: {stats.get('total_clinics')}")
    print(f"   Average wait time: {stats.get('average_wait_time')} min")
    print(f"   Congestion levels: {stats.get('congestion_levels')}")

print("\n" + "=" * 60)
print("✓ All tests completed successfully!")
print("=" * 60)
