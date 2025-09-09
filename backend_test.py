import requests
import sys
import os
import time
import json
from datetime import datetime
from pathlib import Path

class HoloForgeAPITester:
    def __init__(self, base_url="https://amazing-matsumoto.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.tests_run = 0
        self.tests_passed = 0
        self.uploaded_model_id = None

    def run_test(self, name, method, endpoint, expected_status, data=None, files=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}" if not endpoint.startswith('http') else endpoint
        headers = {}
        if data and not files:
            headers['Content-Type'] = 'application/json'

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers)
            elif method == 'POST':
                if files:
                    response = requests.post(url, files=files, data=data)
                else:
                    response = requests.post(url, json=data, headers=headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    print(f"   Response: {response_data}")
                    return True, response_data
                except:
                    return True, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    error_data = response.json()
                    print(f"   Error: {error_data}")
                except:
                    print(f"   Error: {response.text}")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_root_endpoint(self):
        """Test the root API endpoint"""
        return self.run_test("Root API Endpoint", "GET", "", 200)

    def test_status_create(self):
        """Test creating a status check"""
        test_data = {"client_name": f"test_client_{datetime.now().strftime('%H%M%S')}"}
        return self.run_test("Create Status Check", "POST", "status", 200, data=test_data)

    def test_status_get(self):
        """Test getting status checks"""
        return self.run_test("Get Status Checks", "GET", "status", 200)

    def test_upload_valid_model(self):
        """Test uploading a valid 3D model"""
        test_file_path = "/app/test_cube.obj"
        
        if not os.path.exists(test_file_path):
            print(f"❌ Test file not found: {test_file_path}")
            return False, {}
        
        with open(test_file_path, 'rb') as f:
            files = {'file': ('test_cube.obj', f, 'application/octet-stream')}
            success, response = self.run_test(
                "Upload Valid OBJ Model", 
                "POST", 
                "upload-model", 
                200, 
                files=files
            )
            
            if success and 'id' in response:
                self.uploaded_model_id = response['id']
                print(f"   Model ID: {self.uploaded_model_id}")
            
            return success, response

    def test_upload_invalid_file_type(self):
        """Test uploading an invalid file type"""
        # Create a temporary text file to test invalid upload
        test_content = b"This is not a 3D model file"
        files = {'file': ('test.txt', test_content, 'text/plain')}
        
        return self.run_test(
            "Upload Invalid File Type", 
            "POST", 
            "upload-model", 
            400, 
            files=files
        )

    def test_upload_large_file(self):
        """Test uploading a file that exceeds size limit"""
        # Create a large dummy file (simulate 51MB)
        large_content = b"x" * (51 * 1024 * 1024)  # 51MB
        files = {'file': ('large_model.obj', large_content, 'application/octet-stream')}
        
        return self.run_test(
            "Upload Large File (>50MB)", 
            "POST", 
            "upload-model", 
            400, 
            files=files
        )

    def test_get_models(self):
        """Test getting all uploaded models"""
        return self.run_test("Get All Models", "GET", "models", 200)

    def test_get_specific_model(self):
        """Test getting a specific model by ID"""
        if not self.uploaded_model_id:
            print("⚠️  Skipping - No uploaded model ID available")
            return True, {}
        
        return self.run_test(
            "Get Specific Model", 
            "GET", 
            f"model/{self.uploaded_model_id}", 
            200
        )

    def test_get_nonexistent_model(self):
        """Test getting a model that doesn't exist"""
        fake_id = "nonexistent-model-id"
        return self.run_test(
            "Get Nonexistent Model", 
            "GET", 
            f"model/{fake_id}", 
            404
        )

    def test_static_file_serving(self):
        """Test if uploaded files can be served statically"""
        if not self.uploaded_model_id:
            print("⚠️  Skipping - No uploaded model ID available")
            return True, {}
        
        # Try to access the uploaded file via static file serving
        file_url = f"{self.base_url}/uploads/{self.uploaded_model_id}_test_cube.obj"
        
        try:
            response = requests.get(file_url)
            success = response.status_code == 200
            
            if success:
                self.tests_passed += 1
                print(f"✅ Static File Serving - Status: {response.status_code}")
                print(f"   File URL: {file_url}")
                print(f"   Content Length: {len(response.content)} bytes")
            else:
                print(f"❌ Static File Serving Failed - Status: {response.status_code}")
            
            self.tests_run += 1
            return success, {}
            
        except Exception as e:
            print(f"❌ Static File Serving Failed - Error: {str(e)}")
            self.tests_run += 1
            return False, {}

    def test_delete_model(self):
        """Test deleting a model (cleanup)"""
        if not self.uploaded_model_id:
            print("⚠️  Skipping - No uploaded model ID available")
            return True, {}
        
        return self.run_test(
            "Delete Model", 
            "DELETE", 
            f"model/{self.uploaded_model_id}", 
            200
        )

def main():
    print("🚀 Starting HoloForge API Tests...")
    print("=" * 50)
    
    tester = HoloForgeAPITester()
    
    # Run all tests in sequence
    test_methods = [
        tester.test_root_endpoint,
        tester.test_status_create,
        tester.test_status_get,
        tester.test_upload_valid_model,
        tester.test_upload_invalid_file_type,
        tester.test_upload_large_file,
        tester.test_get_models,
        tester.test_get_specific_model,
        tester.test_get_nonexistent_model,
        tester.test_static_file_serving,
        tester.test_delete_model
    ]
    
    for test_method in test_methods:
        try:
            test_method()
        except Exception as e:
            print(f"❌ Test failed with exception: {str(e)}")
            tester.tests_run += 1
    
    # Print final results
    print("\n" + "=" * 50)
    print(f"📊 Test Results: {tester.tests_passed}/{tester.tests_run} tests passed")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All tests passed!")
        return 0
    else:
        print(f"⚠️  {tester.tests_run - tester.tests_passed} tests failed")
        return 1

if __name__ == "__main__":
    sys.exit(main())