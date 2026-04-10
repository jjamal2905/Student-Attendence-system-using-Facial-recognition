import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './TeachersManagement.css';

function TeachersManagement() {
  const [teachers, setTeachers] = useState([]);
  const [courses, setCourses] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [selectedTeacher, setSelectedTeacher] = useState('');
  const [selectedCourse, setSelectedCourse] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    fetchTeachers();
    fetchCourses();
    fetchAssignments();
  }, []);

  const fetchTeachers = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('http://localhost:5000/api/teachers', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setTeachers(response.data);
    } catch (error) {
      console.error('Error fetching teachers:', error);
      setError('Failed to fetch teachers');
    }
  };

  const fetchCourses = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('http://localhost:5000/api/courses', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setCourses(response.data);
    } catch (error) {
      console.error('Error fetching courses:', error);
      setError('Failed to fetch courses');
    }
  };

  const fetchAssignments = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('http://localhost:5000/api/subject-assignments', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setAssignments(response.data);
    } catch (error) {
      console.error('Error fetching assignments:', error);
      setError('Failed to fetch subject assignments');
    }
  };

  const handleAssignSubject = async () => {
    try {
      setError('');
      setSuccess('');

      if (!selectedTeacher || !selectedCourse || !selectedSection) {
        setError('Please select teacher, course, and section');
        return;
      }

      const token = localStorage.getItem('token');
      await axios.post('http://localhost:5000/api/subject-assignments', 
        {
          teacherUsername: selectedTeacher,
          courseId: selectedCourse,
          section: selectedSection
        },
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      setSuccess('Course and section assigned successfully');
      fetchAssignments();
      setSelectedTeacher('');
      setSelectedCourse('');
      setSelectedSection('');
    } catch (error) {
      console.error('Error assigning course:', error);
      setError(error.response?.data?.message || 'Failed to assign course');
    }
  };

  const handleRemoveAssignment = async (teacherUsername, courseId) => {
    try {
      setError('');
      setSuccess('');

      const token = localStorage.getItem('token');
      await axios.delete(`http://localhost:5000/api/subject-assignments/${teacherUsername}/${courseId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      setSuccess('Subject assignment removed successfully');
      fetchAssignments();
    } catch (error) {
      console.error('Error removing assignment:', error);
      setError('Failed to remove subject assignment');
    }
  };

  const handleRemoveTeacher = async (username) => {
    try {
      setError('');
      setSuccess('');

      const token = localStorage.getItem('token');
      await axios.delete(`http://localhost:5000/api/teachers/${username}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      setSuccess('Teacher removed successfully');
      fetchTeachers();
      fetchAssignments();
    } catch (error) {
      console.error('Error removing teacher:', error);
      setError('Failed to remove teacher');
    }
  };

  return (
    <div className="teachers-management">
      <h2>Teachers Management</h2>

      {/* Course Assignment Form */}
      <div className="assignment-form">
        <h3>Assign Course</h3>
        <div className="form-group">
          <select
            value={selectedTeacher}
            onChange={(e) => setSelectedTeacher(e.target.value)}
          >
            <option value="">Select Teacher</option>
            {teachers.map((teacher) => (
              <option key={teacher.username} value={teacher.username}>
                {teacher.username}
              </option>
            ))}
          </select>

          <select
            value={selectedCourse}
            onChange={(e) => {
              setSelectedCourse(e.target.value);
              setSelectedSection('');
            }}
          >
            <option value="">Select Course</option>
            {courses.map((course) => (
              <option key={course.name} value={course.name}>
                {course.name}
              </option>
            ))}
          </select>

          <select
            value={selectedSection}
            onChange={(e) => setSelectedSection(e.target.value)}
            disabled={!selectedCourse}
          >
            <option value="">Select Section</option>
            {selectedCourse && courses.find(c => c.name === selectedCourse)?.sections &&
              Array.from({ length: courses.find(c => c.name === selectedCourse).sections }, (_, i) => (
                <option key={i + 1} value={i + 1}>Section {i + 1}</option>
              ))}
          </select>

          <button onClick={handleAssignSubject} className="assign-button">
            Assign Course
          </button>
        </div>
      </div>

      {/* Error and Success Messages */}
      {error && <div className="error-message">{error}</div>}
      {success && <div className="success-message">{success}</div>}

      {/* Teachers List */}
      <div className="teachers-list">
        <h3>Teachers</h3>
        {teachers.map((teacher) => (
          <div key={teacher.username} className="teacher-card">
            <div className="teacher-info">
              <h4>{teacher.username}</h4>
              <div className="assigned-courses">
                {assignments
                  .filter(a => a.teacherUsername === teacher.username)
                  .map(assignment => (
                    <div key={`${assignment.teacherUsername}-${assignment.courseId}-${assignment.section}`} className="course-tag">
                      {assignment.courseId} - Section {assignment.section}
                      <button
                        onClick={() => handleRemoveAssignment(assignment.teacherUsername, assignment.courseId)}
                        className="remove-course"
                      >
                        ×
                      </button>
                    </div>
                  ))
                }
              </div>
            </div>
            <button
              onClick={() => handleRemoveTeacher(teacher.username)}
              className="remove-button"
            >
              Remove
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default TeachersManagement; 