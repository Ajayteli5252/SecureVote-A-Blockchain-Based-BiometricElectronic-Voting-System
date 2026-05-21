#include <WiFi.h>
#include <HTTPClient.h>
#include <Adafruit_Fingerprint.h>

// ==========================================
// 1. वाईफाई की जानकारी
// ==========================================
const char* ssid = "YOUR_WIFI_SSID";
const char* password = "YOUR_WIFI_PASSWORD";

// ==========================================
// 2. आपके लैपटॉप का IP Address (API ENDPOINT)
// ==========================================
const String serverName = "http://192.168.63.156:3000/api/voters";

// ==========================================
// 3. Fingerprint Sensor Setup
// ESP32 Hardware Serial Pins (Serial2): 
// Sensor TX -> ESP32 RX2 (Pin 16)
// Sensor RX -> ESP32 TX2 (Pin 17)
// ==========================================
#define mySerial Serial2
Adafruit_Fingerprint finger = Adafruit_Fingerprint(&mySerial);

uint8_t id;
String currentVoterName = ""; // नाम स्टोर करने के लिए वेरिएबल

void setup() {
  Serial.begin(115200);
  
  // WiFi से कनेक्ट करें
  WiFi.begin(ssid, password);
  Serial.print("Connecting to WiFi");
  while(WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\n✅ Connected to WiFi!");

  // Fingerprint Sensor Initialize
  Serial.println("\n🔍 Fingerprint Enrollment Tool");
  finger.begin(57600);
  
  if (finger.verifyPassword()) {
    Serial.println("✅ Found fingerprint sensor!");
  } else {
    Serial.println("❌ Did not find fingerprint sensor :(");
    while (1) { delay(1); } // रुक जाएं
  }
}

// नंबर पढ़ने का फंक्शन
uint8_t readnumber(void) {
  uint8_t num = 0;
  while (num == 0) {
    while (! Serial.available());
    num = Serial.parseInt();
  }
  
  // पुराना कचरा (Enter बटन का स्पेस) साफ़ करें
  while (Serial.available()) { Serial.read(); }
  return num;
}

// नाम पढ़ने का फंक्शन
String readName(void) {
  String name = "";
  while (name == "") {
    while (! Serial.available());
    name = Serial.readStringUntil('\n');
    name.trim(); // फालतू स्पेस हटाएं
  }
  return name;
}

void loop() {
  Serial.println("\n==================================");
  Serial.println("👉 Ready to enroll a NEW voter!");
  
  // 1. सबसे पहले ID पूछें
  Serial.println("STEP 1: Please type the ID # (from 1 to 127) and press Enter...");
  id = readnumber();
  if (id == 0) { return; } 
  
  // 2. फिर वोटर का असली नाम पूछें
  Serial.println("STEP 2: Please type the VOTER's ACTUAL NAME and press Enter...");
  currentVoterName = readName();
  
  Serial.print("\n✨ Ready to Enroll -> ID: "); Serial.print(id); 
  Serial.print(" | Name: "); Serial.println(currentVoterName);
  
  // 3. फिंगरप्रिंट रजिस्टर करें
  while (!getFingerprintEnroll());
}

// फिंगरप्रिंट Enroll करने का मेन फंक्शन
uint8_t getFingerprintEnroll() {
  int p = -1;
  Serial.println("\nSTEP 3: ⏳ Please place finger on sensor..."); 
  while (p != FINGERPRINT_OK) {
    p = finger.getImage();
    if (p == FINGERPRINT_OK) Serial.println("📸 Image taken");
    else if (p == FINGERPRINT_NOFINGER) { Serial.print("."); delay(200); }
  }

  p = finger.image2Tz(1);
  if (p != FINGERPRINT_OK) { Serial.println("❌ Error converting image"); return p; }
  
  Serial.println("\n👆 Remove your finger...");
  delay(2000);
  p = 0;
  while (p != FINGERPRINT_NOFINGER) { p = finger.getImage(); }
  
  Serial.println("\n👇 Place the SAME finger again...");
  p = -1;
  while (p != FINGERPRINT_OK) {
    p = finger.getImage();
    if (p == FINGERPRINT_OK) Serial.println("📸 Image taken");
    else if (p == FINGERPRINT_NOFINGER) { Serial.print("."); delay(200); }
  }

  p = finger.image2Tz(2);
  if (p != FINGERPRINT_OK) { Serial.println("❌ Error converting image"); return p; }
  
  Serial.println("\n⚙️ Creating model...");
  p = finger.createModel();
  if (p == FINGERPRINT_OK) {
    Serial.println("✅ Prints matched!");
  } else {
    Serial.println("❌ Fingerprints did not match");
    return p;
  }   
  
  p = finger.storeModel(id);
  if (p == FINGERPRINT_OK) {
    Serial.println("💾 Stored in Sensor Successfully!");
    
    // ==========================================
    // सेंसर में सेव होने के बाद सीधा असली नाम के साथ MySQL में भेजें!
    // ==========================================
    sendEnrollmentToServer(String(id), currentVoterName);
    
  } else {
    Serial.println("❌ Error storing in Sensor");
    return p;
  }   
  return true;
}

// ==========================================
// बैकएंड (MySQL) पर वोटर को सेव करने का फंक्शन
// ==========================================
void sendEnrollmentToServer(String voterId, String voterName) {
  if (WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    http.begin(serverName); // POST /api/voters
    http.addHeader("Content-Type", "application/json");
    
    // JSON डेटा असली नाम के साथ: {"voter_id":"21", "name":"Sanjay Kumar", "isCitizen":true}
    String httpRequestData = "{\"voter_id\":\"" + voterId + "\", \"name\":\"" + voterName + "\", \"isCitizen\":true}";
    Serial.println("\n📤 Saving to Database: " + httpRequestData);
    
    int httpResponseCode = http.POST(httpRequestData);
    
    if (httpResponseCode == 201 || httpResponseCode == 200) {
      Serial.println("✅ Database Response: Successfully Registered with Name!");
    } else if (httpResponseCode == 409) {
      Serial.println("⚠️ Database Response: Voter ID already exists in MySQL!");
    } else {
      Serial.print("❌ Error saving to DB: ");
      Serial.println(httpResponseCode);
      Serial.println(http.getString());
    }
    http.end();
  } else {
    Serial.println("❌ WiFi Disconnected!");
  }
}
