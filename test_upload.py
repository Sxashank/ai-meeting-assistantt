import requests
import json

url = "http://127.0.0.1:8000/api/v1/meetings/upload"
params = {"user_name": "SHASHANK"}
file_path = r"E:\downloads\sample (2).mp3"

print(f"Uploading {file_path} to {url}...")
try:
    with open(file_path, "rb") as f:
        files = {"file": f}
        res = requests.post(url, params=params, files=files)
        
    print(f"Status Code: {res.status_code}")
    if res.status_code == 200:
        data = res.json()
        print(f"Success! Summary: {data.get('summary', {}).get('summary', '')[:200]}...")
        with open("test_result.json", "w") as out:
            json.dump(data, out, indent=2)
        print("Full response saved to test_result.json")
    else:
        print("Error Response:")
        print(res.text)
except Exception as e:
    print(f"Exception exactly: {e}")
