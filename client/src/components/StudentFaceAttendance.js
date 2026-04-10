import React, { useState, useRef, useCallback } from 'react';
import Webcam from 'react-webcam';
import axios from 'axios';
import './StudentFaceAttendance.css';

function StudentFaceAttendance({ courseId, section, date, onSuccess, onError }) {
  const [isCapturing, setIsCapturing] = useState(false);
  const [loading, setLoading] = useState(false);
  const webcamRef = useRef(null);

  const videoConstraints = {
    width: 640,
    height: 480,
    facingMode: "user"
  };

  const handleCapture = useCallback(async () => {
    try {
      setLoading(true);
      const imageSrc = webcamRef.current.getScreenshot();
      
      if (!imageSrc) {
        onError('Failed to capture image. Please try again.');
        setLoading(false);
        return;
      }

      // Convert base64 to blob
      const blob = await fetch(imageSrc).then(res => res.blob());
      
      const formData = new FormData();
      formData.append('image', blob, 'student_face.jpg');
      formData.append('courseId', courseId);
      formData.append('section', section);
      formData.append('date', date);

      const token = localStorage.getItem('token');
      const response = await axios.post(
        'http://localhost:5000/api/student/face-attendance',
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
            'Authorization': `Bearer ${token}`
          }
        }
      );

      if (response.data.success) {
        onSuccess(response.data.studentId, response.data.message);
        setIsCapturing(false);
      }
    } catch (error) {
      console.error('Face attendance error:', error);
      onError(error.response?.data?.message || 'Face recognition failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [courseId, section, date, onSuccess, onError]);

  if (!isCapturing) {
    return (
      <div className="face-attendance-trigger">
        <button
          className="start-face-attendance-button"
          onClick={() => setIsCapturing(true)}
        >
          📷 Mark Attendance with Face Recognition
        </button>
      </div>
    );
  }

  return (
    <div className="face-attendance-modal">
      <div className="face-attendance-content">
        <h3>Student Face Recognition Attendance</h3>
        <p>Position your face in the camera and click "Capture" to mark attendance</p>
        
        <div className="webcam-container">
          <Webcam
            audio={false}
            ref={webcamRef}
            screenshotFormat="image/jpeg"
            videoConstraints={videoConstraints}
            className="webcam"
          />
        </div>

        <div className="face-attendance-actions">
          <button
            className="capture-button"
            onClick={handleCapture}
            disabled={loading}
          >
            {loading ? 'Processing...' : '📸 Capture & Mark Attendance'}
          </button>
          <button
            className="cancel-button"
            onClick={() => setIsCapturing(false)}
            disabled={loading}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

export default StudentFaceAttendance;
