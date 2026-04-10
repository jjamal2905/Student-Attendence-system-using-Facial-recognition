import React, { useState } from 'react';
import './Modal.css';

function AddCourseModal({ onClose, onAdd }) {
  const [courseName, setCourseName] = useState('');
  const [sections, setSections] = useState(1);

  const handleSubmit = (e) => {
    e.preventDefault();
    onAdd({
      name: courseName,
      sections: sections
    });
    onClose();
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <h2>Add New Course</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Course Name:</label>
            <input
              type="text"
              value={courseName}
              onChange={(e) => setCourseName(e.target.value)}
              placeholder="Enter course name"
              required
            />
          </div>
          <div className="form-group">
            <label>Number of Sections:</label>
            <input
              type="number"
              value={sections}
              onChange={(e) => setSections(Math.max(1, parseInt(e.target.value) || 1))}
              min="1"
              required
            />
          </div>
          <div className="modal-actions">
            <button type="submit" className="save-button">Add Course</button>
            <button type="button" className="cancel-button" onClick={onClose}>
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AddCourseModal; 