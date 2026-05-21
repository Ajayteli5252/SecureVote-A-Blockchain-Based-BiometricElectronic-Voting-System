# EVM Dashboard - Electronic Voting Machine

A modern, real-time web-based dashboard for an AI-based Electronic Voting Machine (EVM) system. The dashboard receives vote data from STM32 + ESP8266 modules and displays real-time voting results with statistical analysis.

## Features

✅ **Real-Time Vote Updates** - Using Socket.io for instant data synchronization
✅ **Live Vote Counting** - Real-time vote count by candidate with percentage distribution
✅ **Statistical Dashboard** - Total votes, active devices, and voting locations
✅ **Visual Analytics** - Bar chart showing vote distribution across candidates
✅ **Recent Votes Feed** - Rolling display of the latest votes cast
✅ **Responsive Design** - Mobile-friendly interface that works on all devices
✅ **Database Storage** - SQLite database for persistent vote storage
✅ **API Endpoints** - RESTful API for integrating with EVM hardware

## Project Structure

```
evm-dashboard/
├── backend/
│   ├── server.js                 # Express server with Socket.io
│   ├── routes/
│   │   └── votes.js             # Vote API endpoints
│   ├── models/
│   │   └── Vote.js              # Vote data model
│   ├── config/
│   │   └── db.js                # Database configuration
│   └── package.json             # Node.js dependencies
├── frontend/
│   ├── index.html               # Dashboard HTML
│   ├── css/
│   │   └── style.css            # Dashboard styling
│   └── js/
│       └── dashboard.js         # Real-time dashboard logic
├── package.json
└── README.md
```

## Prerequisites

- Node.js (v14 or higher)
- npm (v6 or higher)
- Modern web browser with WebSocket support

## Installation

### 1. Clone or Extract the Project

```bash
cd evm-dashboard
```

### 2. Install Dependencies

```bash
npm install
```

This will install the following packages:
- **express** - Web framework for Node.js
- **socket.io** - Real-time bidirectional communication
- **cors** - Cross-Origin Resource Sharing middleware
- **sqlite3** - Lightweight database
- **body-parser** - JSON request parsing
- **dotenv** - Environment variable management

### 3. Create Data Directory

```bash
mkdir data
```

The database will be automatically created in this directory on first run.

## Running the Application

### Start the Server (Production)

```bash
npm start
```

### Start with Auto-Reload (Development)

```bash
npm run dev
```

The server will start on `http://localhost:3000` by default.

Access the dashboard:
- **Dashboard URL**: http://localhost:3000
- **API Base URL**: http://localhost:3000/api

## API Endpoints

### 1. Cast a Vote
**Endpoint**: `POST /api/votes/cast`

**Request Body**:
```json
{
  "candidateId": 1,
  "candidateName": "Candidate A",
  "deviceId": "ESP8266_001",
  "location": "Polling Station A"
}
```

**Response**:
```json
{
  "success": true,
  "message": "Vote recorded successfully",
  "vote": {
    "id": 1,
    "candidateId": 1,
    "candidateName": "Candidate A",
    "timestamp": "2026-02-12T10:30:45.123Z",
    "deviceId": "ESP8266_001",
    "location": "Polling Station A"
  }
}
```

### 2. Get Vote Results
**Endpoint**: `GET /api/votes/results`

**Response**:
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "name": "Candidate A",
      "party": "Party A",
      "symbol": "☆",
      "vote_count": 150
    },
    {
      "id": 2,
      "name": "Candidate B",
      "party": "Party B",
      "symbol": "◆",
      "vote_count": 120
    }
  ]
}
```

### 3. Get Statistics
**Endpoint**: `GET /api/votes/statistics`

**Response**:
```json
{
  "success": true,
  "data": {
    "total_votes": 270,
    "unique_devices": 4,
    "locations": 3
  }
}
```

### 4. Get Total Votes
**Endpoint**: `GET /api/votes/total`

**Response**:
```json
{
  "success": true,
  "total": 270
}
```

### 5. Get Recent Votes
**Endpoint**: `GET /api/votes/recent?limit=50`

**Response**:
```json
{
  "success": true,
  "data": [
    {
      "id": 270,
      "candidate_id": 1,
      "candidate_name": "Candidate A",
      "timestamp": "2026-02-12T10:45:30.123Z",
      "device_id": "ESP8266_001",
      "location": "Polling Station A"
    }
  ]
}
```

### 6. Reset All Votes (Admin Only)
**Endpoint**: `DELETE /api/votes/reset`

**Headers**:
```
x-admin-key: your-admin-key
```

**Response**:
```json
{
  "success": true,
  "message": "All votes reset successfully"
}
```

## Hardware Integration (STM32 + ESP8266)

### Arduino/ESP8266 Code Example

```cpp
#include <WiFi.h>
#include <HTTPClient.h>

const char* ssid = "Your_SSID";
const char* password = "Your_PASSWORD";
const char* serverName = "http://your-server-ip:3000/api/votes/cast";

void setup() {
  Serial.begin(115200);
  WiFi.begin(ssid, password);
  
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("WiFi connected");
}

void castVote(int candidateId, String candidateName) {
  if (WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    http.begin(serverName);
    http.addHeader("Content-Type", "application/json");
    
    String jsonPayload = "{\"candidateId\":" + String(candidateId) + 
                        ",\"candidateName\":\"" + candidateName + 
                        "\",\"deviceId\":\"ESP8266_001\",\"location\":\"Poll_1\"}";
    
    int httpResponseCode = http.POST(jsonPayload);
    
    if (httpResponseCode > 0) {
      String response = http.getString();
      Serial.println("Vote sent successfully");
      Serial.println(response);
    }
    http.end();
  }
}

void loop() {
  // Call castVote when button pressed
  castVote(1, "Candidate A");
  delay(5000);
}
```

## Environment Variables

Create a `.env` file in the root directory:

```env
PORT=3000
NODE_ENV=development
ADMIN_KEY=your-secure-admin-key
DATABASE_PATH=./data/evm.db
```

## Default Candidates

The system comes with 4 default candidates:

| ID | Name | Party | Symbol |
|----|------|-------|--------|
| 1 | Candidate A | Party A | ☆ |
| 2 | Candidate B | Party B | ◆ |
| 3 | Candidate C | Party C | ● |
| 4 | Candidate D | Party D | ■ |

You can modify these in `backend/config/db.js`

## Real-Time Features

### Socket.io Events

**Server Emits**:
- `voteUpdated` - When a new vote is received
- `initialData` - Initial candidate data on connection
- `statsUpdate` - Updated statistics
- `resultsUpdate` - Updated vote results
- `votesReset` - When votes are reset

**Client Emits**:
- `requestUpdate` - Request updated results from server

## Security Considerations

1. **HTTPS**: Use HTTPS in production
2. **CORS**: Configure CORS properly for your domain
3. **Admin Key**: Change the default admin key in `.env`
4. **Rate Limiting**: Implement rate limiting for API endpoints
5. **Authentication**: Add authentication for admin functions
6. **Input Validation**: All inputs are validated on the server

## Troubleshooting

### Port Already in Use
```bash
# Change port in .env
PORT=3001
```

### Database Issues
```bash
# Delete and recreate database
rm -rf data/evm.db
npm start
```

### Socket.io Connection Issues
- Check CORS settings in `server.js`
- Ensure firewall allows WebSocket connections
- Check browser console for connection errors

## Performance Optimization

- Database indexes are automatically created
- Real-time updates use efficient Socket.io protocol
- Frontend uses efficient DOM manipulation
- Chart updates are optimized with Canvas rendering

## License

MIT License - Free to use for educational and commercial purposes

## Support

For issues or questions:
1. Check the troubleshooting section
2. Review API endpoint documentation
3. Check browser console for errors
4. Review server logs for backend issues

## Future Enhancements

- [ ] Multi-user authentication
- [ ] Advanced reporting and analytics
- [ ] Data export to CSV/PDF
- [ ] Admin dashboard
- [ ] Multi-language support
- [ ] Two-factor authentication
- [ ] Audit logging
- [ ] Machine learning predictions

## Contributors

EVM System Development Team

---

**Version**: 1.0.0  
**Last Updated**: February 12, 2026  
**Status**: Production Ready ✓
