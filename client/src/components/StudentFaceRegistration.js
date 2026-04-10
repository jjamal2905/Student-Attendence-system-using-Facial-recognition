import React, { useState } from 'react';
import axios from 'axios';
import './Modal.css';

function StudentFaceRegistration({ student, courseId, section, onClose, onSuccess }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRegister = async () => {
    try {
      setLoading(true);
      setError('');
      
      const token = localStorage.getItem('token');
      const response = await axios.post(
        'http://localhost:5000/api/student/register-face',
        {
          rollNumber: student.rollNumber || student['Roll Number'],
          courseId: courseId,
          section: section
        },
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      if (response.data.success) {
        onSuccess('Face registration completed successfully!');
        onClose();
      }
    } catch (error) {
      console.error('Face registration error:', error);
      setError(error.response?.data?.message || 'Failed to register face');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Are you sure you want to delete facial data for ${student.name || student.Name}?`)) {
      return;
    }

    try {
      setLoading(true);
      setError('');
      
      const token = localStorage.getItem('token');
      const rollNumber = student.rollNumber || student['Roll Number'];
      const response = await axios.delete(
        `http://localhost:5000/api/student/facial-data/${courseId}/${section}/${rollNumber}`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      if (response.data.success) {
        onSuccess('Facial data deleted successfully!');
        onClose();
      }
    } catch (error) {
      console.error('Error deleting facial data:', error);
      setError(error.response?.data?.message || 'Failed to delete facial data');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <h2>Student Face Registration</h2>
        <div className="modal-body">
          <p><strong>Student:</strong> {student.name || student.Name}</p>
          <p><strong>Roll Number:</strong> {student.rollNumber || student['Roll Number']}</p>
          <p><strong>Course:</strong> {courseId}</p>
          <p><strong>Section:</strong> {section}</p>
          
          <div style={{ marginTop: '20px', padding: '15px', background: '#f8f9fa', borderRadius: '8px' }}>
            <p style={{ margin: '0 0 10px 0', fontSize: '14px', color: '#666' }}>
              <strong>Instructions:</strong>
            </p>
            <ul style={{ margin: 0, paddingLeft: '20px', fontSize: '14px', color: '#666' }}>
              <li>A camera window will open on the server</li>
              <li>The student should look at the camera</li>
              <li>Move head slightly for better training</li>
              <li>100 images will be captured automatically</li>
              <li>Press 'q' to stop early if needed</li>
            </ul>
          </div>

          {error && <div className="error-message" style={{ marginTop: '15px' }}>{error}</div>}
        </div>
        
        <div className="modal-actions">
          <button
            onClick={handleRegister}
            disabled={loading}
            className="modal-button primary"
          >
            {loading ? 'Processing...' : '📷 Start Registration'}
          </button>
          <button
            onClick={handleDelete}
            disabled={loading}
            className="modal-button danger"
            style={{ background: '#dc3545' }}
          >
            {loading ? 'Processing...' : '🗑️ Delete Facial Data'}
          </button>
          <button
            onClick={onClose}
            disabled={loading}
            className="modal-button"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

export default StudentFaceRegistration;
