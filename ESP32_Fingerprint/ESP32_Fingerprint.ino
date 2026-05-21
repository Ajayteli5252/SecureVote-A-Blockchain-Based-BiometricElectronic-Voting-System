#include <WiFi.h>
#include <HTTPClient.h>
#include <Adafruit_Fingerprint.h>

// ==========================================
// 1. वाईफाई की जानकारी
// ==========================================
const char* ssid = "YOUR_WIFI_SSID";
const char* password = "YOUR_WIFI_PASSWORD";

// ==========================================
// 2. आपके लैपटॉप का IP Address
// ==========================================
const String serverName = "http://192.168.63.156:3000/vote";

// ==========================================
// 3. Fingerprint Sensor Setup
// ESP32 Hardware Serial Pins (Serial2): 
// Sensor TX -> ESP32 RX2 (Pin 16)
// Sensor RX -> ESP32 TX2 (Pin 17)
// ==========================================
#define mySerial Serial2
Adafruit_Fingerprint finger = Adafruit_Fingerprint(&mySerial);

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
  Serial.print("ESP32 IP Address: ");
  Serial.println(WiFi.localIP());

  // Fingerprint Sensor Initialize
  Serial.println("\n🔍 Fingerprint Sensor Test");
  finger.begin(57600);
  
  if (finger.verifyPassword()) {
    Serial.println("✅ Found fingerprint sensor!");
  } else {
    Serial.println("❌ Did not find fingerprint sensor :(");
    Serial.println("Please check your wiring!");
    while (1) { delay(1); } // अगर सेंसर नहीं मिला तो यही रुक जाएं
  }

  Serial.println("👉 Please place your finger on the sensor...");
}

void loop() {
  // सेंसर से फिंगरप्रिंट स्कैन करें
  int fingerID = getFingerprintIDez();
  
  // अगर कोई फिंगर मैच होती है (ID 0 से ज्यादा आती है)
  if (fingerID > 0) {
    Serial.println("\n----------------------------------");
    Serial.print("👆 Fingerprint matched! ID: ");
    Serial.println(fingerID);
    
    // ID को String में बदलकर सर्वर पर भेजें
    sendVoteToServer(String(fingerID));
    
    // एक स्कैन के बाद 3 सेकंड का डिले ताकि बार-बार तुरंत वोट न भेजे
    delay(3000); 
  }
  delay(50);
}

// ==========================================
// फिंगरप्रिंट स्कैन करने का फंक्शन
// ==========================================
int getFingerprintIDez() {
  uint8_t p = finger.getImage();
  if (p != FINGERPRINT_OK)  return -1;

  p = finger.image2Tz();
  if (p != FINGERPRINT_OK)  return -1;

  p = finger.fingerFastSearch();
  if (p != FINGERPRINT_OK)  return -1;
  
  // फिंगर मैच हो गई है! उसका ID वापस भेजें
  return finger.fingerID;
}

// ==========================================
// बैकएंड (Node.js) पर डेटा भेजने का फंक्शन
// ==========================================
void sendVoteToServer(String voterId) {
  if (WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    http.begin(serverName);
    http.addHeader("Content-Type", "application/json");
    
    String httpRequestData = "{\"voter_id\":\"" + voterId + "\"}";
    Serial.println("📤 Sending data: " + httpRequestData);
    
    int httpResponseCode = http.POST(httpRequestData);
    
    if (httpResponseCode > 0) {
      Serial.print("📥 HTTP Response code: ");
      Serial.println(httpResponseCode);
      String payload = http.getString();
      Serial.println("💬 Server Response: " + payload);
    } else {
      Serial.print("❌ Error code: ");
      Serial.println(httpResponseCode);
    }
    http.end();
  } else {
    Serial.println("❌ WiFi Disconnected!");
  }
}
