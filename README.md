# Student Management System

A web-based student management system that allows administrators to manage courses and teachers to mark student attendance.

## Features

- Admin can add courses and specify the number of sections
- Teachers can mark students as present or absent
- **Face Recognition Authentication** for teachers
- **Student Face Recognition Attendance** - Mark attendance automatically using facial recognition (available for both teachers and admins)
- **Student Face Registration** - Register student faces for attendance (available for both teachers and admins)
- Secure login system for both admin and teachers
- Excel-based attendance tracking
- Modern and responsive UI
- PDF report generation for attendance

## Setup Instructions

### Python Setup (Required for Face Recognition)

1. Install Python 3.7 or higher from [python.org](https://www.python.org/downloads/)

2. Install required Python packages:
   ```bash
   pip install opencv-python opencv-contrib-python numpy
   ```

3. Verify installation:
   ```bash
   python test_setup.py
   ```
   This will test your Python environment, OpenCV installation, and camera access.

For detailed Python setup instructions and troubleshooting, see [PYTHON_SETUP.md](PYTHON_SETUP.md)

### Server Setup

1. Navigate to the server directory:
   ```bash
   cd server
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the server:
   ```bash
   npm run dev
   ```

### Client Setup

1. Navigate to the client directory:
   ```bash
   cd client
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the client:
   ```bash
   npm start
   ```

## Login Credentials

### Admin
- Username: admin
- Password: admin123

### Teacher
- Username: teacher
- Password: admin123

## File Structure

- `server/`: Backend Node.js server
  - `data/`: JSON and Excel files for storing data
  - `index.js`: Main server file
- `client/`: React frontend
  - `src/components/`: React components
  - `src/App.js`: Main React component
  - `src/index.js`: React entry point

## Technologies Used

- Frontend: React with Pure CSS, react-webcam
- Backend: Node.js, Express
- Data Storage: JSON files, Excel files
- Authentication: JWT
- Face Recognition: Python, OpenCV (cv2), LBPH Face Recognizer
- PDF Generation: jsPDF

## Face Recognition Features

### Teacher Face Login
- Teachers can register their face for biometric authentication
- Login using facial recognition instead of password
- Secure and convenient access to the dashboard

### Student Attendance with Face Recognition
- Register student faces for each course and section (teachers and admins)
- Mark attendance automatically by capturing student faces (teachers and admins)
- Quick and efficient attendance marking
- Reduces manual errors and saves time
- Available in both Teacher Dashboard and Admin Dashboard

For detailed instructions on using the face recognition features, see [FACE_ATTENDANCE_GUIDE.md](FACE_ATTENDANCE_GUIDE.md) 