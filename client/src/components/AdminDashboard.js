import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import './AdminDashboard.css';
import AddCourseModal from './AddCourseModal';
import TeachersManagement from './TeachersManagement';
import StudentFaceAttendance from './StudentFaceAttendance';
import StudentFaceRegistration from './StudentFaceRegistration';

function AdminDashboard() {
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState('courses');
  const [courses, setCourses] = useState([]);
  const [students, setStudents] = useState([]);
  // eslint-disable-next-line no-unused-vars
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // eslint-disable-next-line no-unused-vars
  const [newCourse, setNewCourse] = useState({ name: '', sections: 1 });
  const [selectedCourse, setSelectedCourse] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [newStudent, setNewStudent] = useState({
    name: '',
    rollNumber: '',
    email: '',
    phone: ''
  });
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [attendanceData, setAttendanceData] = useState([]);
  const [attendanceStats, setAttendanceStats] = useState({});
  const [editStudentData, setEditStudentData] = useState({
    name: '',
    rollNumber: '',
    email: '',
    phone: ''
  });
  const [editingCourse, setEditingCourse] = useState(null);
  const [editCourseData, setEditCourseData] = useState({
    name: '',
    sections: 1
  });
  // eslint-disable-next-line no-unused-vars
  const [showTransferModal, setShowTransferModal] = useState(false);
  // eslint-disable-next-line no-unused-vars
  const [sectionsToRemove, setSectionsToRemove] = useState([]);
  const [studentsToTransfer, setStudentsToTransfer] = useState([]);
  const [targetSection, setTargetSection] = useState('1');
  const [showAddCourse, setShowAddCourse] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  // eslint-disable-next-line no-unused-vars
  const [showEditStudentModal, setShowEditStudentModal] = useState(false);
  const [selectedStudentForFace, setSelectedStudentForFace] = useState(null);
  // eslint-disable-next-line no-unused-vars
  const [courseStudents, setCourseStudents] = useState([]);

  const fetchCourses = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        console.error('No token found in localStorage');
        setError('No authentication token found. Please login again.');
        setLoading(false);
        navigate('/admin/login');
        return;
      }

      console.log('Fetching courses with token:', token);
      const response = await axios.get('http://localhost:5000/api/courses', {
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      // Ensure course data is properly formatted
      const formattedCourses = response.data.map(course => ({
        ...course,
        name: course.name.trim().toUpperCase()
      }));
      
      console.log('Courses API response:', formattedCourses);
      setCourses(formattedCourses);
      setLoading(false);
      setError('');
    } catch (error) {
      console.error('Error fetching courses:', error.response || error);
      if (error.response?.status === 401) {
        localStorage.removeItem('token');
        navigate('/admin/login');
        setError('Session expired. Please login again.');
      } else {
        setError(
          error.response?.data?.message || 
          error.response?.data?.error || 
          'Failed to fetch courses. Please check your connection and try again.'
        );
      }
      setLoading(false);
    }
  }, [navigate]);

  // eslint-disable-next-line no-unused-vars
  const fetchStudents = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        console.error('No token found in localStorage');
        setError('No authentication token found. Please login again.');
        navigate('/admin/login');
        return;
      }

      console.log('Fetching students with token:', token);
      const response = await axios.get('http://localhost:5000/api/students', {
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      console.log('Students API response:', response.data);
      setStudents(response.data);
      setError('');
    } catch (error) {
      console.error('Error fetching students:', error.response || error);
      if (error.response?.status === 401) {
        localStorage.removeItem('token');
        navigate('/admin/login');
        setError('Session expired. Please login again.');
      } else {
        setError(
          error.response?.data?.message || 
          error.response?.data?.error || 
          'Failed to fetch students. Please check your connection and try again.'
        );
      }
    }
  }, [navigate]);

  const fetchTeachers = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        console.error('No token found in localStorage');
        setError('No authentication token found. Please login again.');
        navigate('/admin/login');
        return;
      }

      console.log('Fetching teachers with token:', token);
      const response = await axios.get('http://localhost:5000/api/teachers', {
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      console.log('Teachers API response:', response.data);
      setTeachers(response.data);
      setError('');
    } catch (error) {
      console.error('Error fetching teachers:', error.response || error);
      if (error.response?.status === 401) {
        localStorage.removeItem('token');
        navigate('/admin/login');
        setError('Session expired. Please login again.');
      } else {
        setError(
          error.response?.data?.message || 
          error.response?.data?.error || 
          'Failed to fetch teachers. Please check your connection and try again.'
        );
      }
    }
  }, [navigate]);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/admin/login');
      return;
    }

    fetchCourses();
    fetchTeachers();
  }, [navigate, fetchCourses, fetchTeachers]);

  const fetchCourseStudents = useCallback(async () => {
    if (!selectedCourse || !selectedSection) return;
    
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `http://localhost:5000/api/courses/${selectedCourse}/sections/${selectedSection}/students`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setCourseStudents(response.data);
    } catch (error) {
      console.error('Error fetching course students:', error);
    }
  }, [selectedCourse, selectedSection]);

  useEffect(() => {
    if (selectedCourse && selectedSection) {
      fetchCourseStudents();
      fetchAttendance();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCourse, selectedSection, selectedDate, fetchCourseStudents]);

  const fetchAttendance = async () => {
    if (!selectedCourse || !selectedSection || !selectedDate) return;

    try {
      setError('');
      const token = localStorage.getItem('token');
      
      console.log('Fetching attendance for:', {
        courseId: selectedCourse,
        section: selectedSection,
        date: selectedDate
      });
      
      // Fetch attendance for specific date
      const response = await axios.get(
        `http://localhost:5000/api/attendance/${encodeURIComponent(selectedCourse)}/${encodeURIComponent(selectedSection)}/${encodeURIComponent(selectedDate)}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      console.log('Attendance response:', response.data);
      setAttendanceData(response.data);
      
      // Calculate statistics
      const total = response.data.length;
      const present = response.data.filter(record => record.status === 'present').length;
      const absent = response.data.filter(record => record.status === 'absent').length;
      
      setAttendanceStats({
        total,
        present,
        absent,
        presentPercentage: total ? ((present / total) * 100).toFixed(2) : 0
      });

    } catch (error) {
      console.error('Error fetching attendance:', error.response?.data || error);
      setError(error.response?.data?.message || 'Failed to fetch attendance data');
      setAttendanceData([]);
      setAttendanceStats({});
    }
  };

  const handleAddStudent = async (e) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      await axios.post('http://localhost:5000/api/students', {
        courseId: selectedCourse,
        section: selectedSection,
        studentData: newStudent
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      setNewStudent({
        name: '',
        rollNumber: '',
        email: '',
        phone: ''
      });
      
      // Refresh students list
      if (selectedCourse && selectedSection) {
        fetchStudentsByCourseAndSection(selectedCourse, selectedSection);
      }
      
      setError('');
    } catch (error) {
      console.error('Error adding student:', error);
      setError(error.response?.data?.message || 'Failed to add student');
    }
  };

  const fetchStudentsByCourseAndSection = async (courseId, section) => {
    try {
      setError('');
      const token = localStorage.getItem('token');
      if (!token) {
        setError('Authentication token not found. Please login again.');
        navigate('/admin/login');
        return;
      }

      if (!courseId || !section) {
        console.log('Missing courseId or section:', { courseId, section });
        return;
      }

      const formattedCourse = courseId.trim().toUpperCase();
      console.log('Fetching students:', {
        courseId: formattedCourse,
        section: section
      });

      const url = `http://localhost:5000/api/courses/${encodeURIComponent(formattedCourse)}/sections/${encodeURIComponent(section)}/students`;
      console.log('Making request to:', url);

      const response = await axios.get(url, {
        headers: { Authorization: `Bearer ${token}` }
      });

      console.log('Students fetched:', response.data);
      setStudents(response.data);
      setError('');
    } catch (error) {
      console.error('Error fetching students:', error.response || error);
      setError(error.response?.data?.message || 'Failed to fetch students');
      setStudents([]);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    navigate('/admin/login');
  };

  const handleEditCourse = async (course) => {
    try {
      setError('');
      const token = localStorage.getItem('token');
      if (!token) {
        setError('Authentication token not found. Please login again.');
        navigate('/admin/login');
        return;
      }

      // Format course name for API call
      const formattedName = editCourseData.name.trim().toUpperCase();
      
      // If reducing sections, check for students first
      if (parseInt(editCourseData.sections) < course.sections) {
        console.log('Attempting to reduce sections:', {
          current: course.sections,
          new: editCourseData.sections
        });

        // Get students from sections that will be removed
        const sectionsToCheck = [];
        for (let i = parseInt(editCourseData.sections) + 1; i <= course.sections; i++) {
          sectionsToCheck.push(i);
        }

        console.log('Sections to check:', sectionsToCheck);

        let hasStudents = false;
        const studentsData = [];

        for (const section of sectionsToCheck) {
          try {
            console.log(`Checking section ${section} for students...`);
            const studentsResponse = await axios.get(
              `http://localhost:5000/api/courses/${course.name}/sections/${section}/students`,
              { headers: { Authorization: `Bearer ${token}` } }
            );
            
            console.log(`Section ${section} data:`, studentsResponse.data);
            
            // Check if there are any students (excluding header)
            if (studentsResponse.data && studentsResponse.data.length > 0) {
              hasStudents = true;
              studentsData.push(...studentsResponse.data.map(student => ({
                ...student,
                currentSection: section
              })));
            }
          } catch (error) {
            console.error(`Error checking section ${section}:`, error);
          }
        }

        console.log('Students found:', {
          hasStudents,
          studentCount: studentsData.length,
          students: studentsData
        });

        if (hasStudents) {
          console.log('Showing transfer modal');
          setEditingCourse(course);
          setSectionsToRemove(sectionsToCheck);
          setStudentsToTransfer(studentsData);
          setShowTransferModal(true);
          return;
        } else {
          console.log('No students found, proceeding with section removal');
        }
      }

      // Proceed with course update
      console.log('Updating course:', {
        name: formattedName,
        sections: parseInt(editCourseData.sections)
      });

      const updateResponse = await axios({
        method: 'PUT',
        url: `http://localhost:5000/api/courses/${course.name}`,
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        data: {
          name: formattedName,
          sections: parseInt(editCourseData.sections)
        }
      });

      console.log('Course updated:', updateResponse.data);
      setEditingCourse(null);
      setEditCourseData({ name: '', sections: 1 });
      await fetchCourses();
      setError('');
    } catch (error) {
      console.error('Error updating course:', error);
      setError(error.response?.data?.message || 'Failed to update course');
    }
  };

  // eslint-disable-next-line no-unused-vars
  const handleTransferStudents = async () => {
    try {
      const token = localStorage.getItem('token');
      console.log('Starting student transfer process', {
        studentsToTransfer,
        targetSection,
        editingCourse
      });
      
      for (const student of studentsToTransfer) {
        console.log(`Transferring student ${student.rollNumber} from section ${student.currentSection} to ${targetSection}`);
        
        try {
          const transferResponse = await axios.put(
            'http://localhost:5000/api/students/transfer',
            {
              courseId: editingCourse.name,
              studentId: student.rollNumber,
              fromSection: student.currentSection,
              toSection: targetSection
            },
            { headers: { Authorization: `Bearer ${token}` } }
          );
          console.log('Transfer response:', transferResponse.data);
        } catch (transferError) {
          console.error('Transfer error:', transferError);
          throw transferError;
        }
      }

      // Now proceed with the course update
      await handleEditCourse(editingCourse);
      
      // Reset transfer modal state
      setShowTransferModal(false);
      setSectionsToRemove([]);
      setStudentsToTransfer([]);
      setTargetSection('1');
    } catch (error) {
      console.error('Error in transfer process:', error);
      setError(error.response?.data?.message || 'Failed to transfer students. Please try again.');
    }
  };

  // eslint-disable-next-line no-unused-vars
  const handleEditStudent = async (student) => {
    try {
      setError('');
      const token = localStorage.getItem('token');
      if (!token) {
        setError('Authentication token not found. Please login again.');
        navigate('/admin/login');
        return;
      }
      
      // Validate required fields
      if (!editStudentData.name?.trim()) {
        setError('Student name is required');
        return;
      }

      if (!editStudentData.rollNumber?.trim()) {
        setError('Roll number is required');
        return;
      }

      if (!selectedCourse || !selectedSection) {
        setError('Course and section must be selected');
        return;
      }

      // Format the course name for API call
      const formattedCourse = selectedCourse.trim().toUpperCase();
      
      // Get the original roll number from the student parameter
      const originalRollNumber = student['Roll Number'] || student.rollNumber;
      
      console.log('Updating student:', {
        courseId: formattedCourse,
        section: selectedSection,
        originalRollNumber,
        updatedData: editStudentData
      });

      const editResponse = await axios({
        method: 'PUT',
        url: `http://localhost:5000/api/students/${encodeURIComponent(formattedCourse)}/${encodeURIComponent(selectedSection)}/${encodeURIComponent(originalRollNumber)}`,
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        data: {
          name: editStudentData.name.trim(),
          rollNumber: editStudentData.rollNumber.trim(),
          email: editStudentData.email?.trim() || '',
          phone: editStudentData.phone?.trim() || ''
        }
      });

      console.log('Student updated:', editResponse.data);

      // Update the local students array
      setStudents(prevStudents => {
        const updatedStudents = [...prevStudents];
        const index = updatedStudents.findIndex(s => 
          (s.rollNumber || s['Roll Number']) === originalRollNumber
        );
        if (index !== -1) {
          updatedStudents[index] = {
            ...editResponse.data.student,
            'Roll Number': editResponse.data.student.rollNumber || editResponse.data.student['Roll Number'],
            Name: editResponse.data.student.name || editResponse.data.student.Name,
            Email: editResponse.data.student.email || editResponse.data.student.Email || '',
            Phone: editResponse.data.student.phone || editResponse.data.student.Phone || ''
          };
        }
        return updatedStudents;
      });

      // Reset edit state
      setShowEditStudentModal(false);
      setEditStudentData({
        name: '',
        rollNumber: '',
        email: '',
        phone: ''
      });

      // Show success message
      setSuccessMessage('Student updated successfully');
      setTimeout(() => setSuccessMessage(''), 5000);

      // Refresh the student list to ensure we have the latest data
      await fetchStudentsByCourseAndSection(formattedCourse, selectedSection);
      setError('');
    } catch (error) {
      console.error('Error updating student:', error.response || error);
      setError(error.response?.data?.message || 'Failed to update student');
    }
  };

  const handleDeleteStudent = async (student) => {
    try {
      setError('');
      if (!window.confirm(`Are you sure you want to remove ${student.name || student.Name} from this course?`)) {
        return;
      }

      const token = localStorage.getItem('token');
      if (!token) {
        setError('Authentication token not found. Please login again.');
        navigate('/admin/login');
        return;
      }

      if (!selectedCourse || !selectedSection) {
        setError('Course and section must be selected');
        return;
      }

      // Format the course name for API call
      const formattedCourse = selectedCourse.trim().toUpperCase();
      
      console.log('Deleting student:', {
        courseId: formattedCourse,
        section: selectedSection,
        rollNumber: student.rollNumber || student['Roll Number']
      });

      const url = `http://localhost:5000/api/students/${encodeURIComponent(formattedCourse)}/${encodeURIComponent(selectedSection)}/${encodeURIComponent(student.rollNumber || student['Roll Number'])}`;
      console.log('Making request to:', url);

      const deleteResponse = await axios({
        method: 'DELETE',
        url: url,
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      console.log('Student deleted:', deleteResponse.data);

      // Update the local students array
      setStudents(prevStudents => 
        prevStudents.filter(s => 
          (s.rollNumber || s['Roll Number']) !== (student.rollNumber || student['Roll Number'])
        )
      );

      // Refresh the student list to ensure we have the latest data
      await fetchStudentsByCourseAndSection(formattedCourse, selectedSection);
      setError('');
    } catch (error) {
      console.error('Error deleting student:', error.response || error);
      setError(error.response?.data?.message || 'Failed to delete student');
    }
  };

  const handleDeleteCourse = async (courseName) => {
    try {
      if (!window.confirm(`Are you sure you want to delete the course "${courseName}"? This will also delete all attendance records.`)) {
        return;
      }

      const token = localStorage.getItem('token');
      const deleteResponse = await axios.delete(`http://localhost:5000/api/courses/${courseName}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      console.log('Course deleted:', deleteResponse.data);
      // Update the courses list
      setCourses(prevCourses => prevCourses.filter(course => course.name !== courseName));
      setSuccessMessage('Course deleted successfully');
      
      // Clear any selected course if it was the deleted one
      if (selectedCourse?.name === courseName) {
        setSelectedCourse(null);
      }
    } catch (error) {
      console.error('Error deleting course:', error);
      setError(error.response?.data?.message || 'Failed to delete course');
    }
  };

  const handleAddCourse = async (courseData) => {
    try {
      setError('');
      const token = localStorage.getItem('token');
      
      console.log('Adding course:', courseData);
      const addResponse = await axios.post(
        'http://localhost:5000/api/courses',
        {
          courseName: courseData.name,
          sections: parseInt(courseData.sections)
        },
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      
      console.log('Course added:', addResponse.data);
      setNewCourse({ name: '', sections: 1 }); // Reset the new course form
      await fetchCourses();
      setShowAddCourse(false);
      setSuccessMessage('Course added successfully');
      setTimeout(() => setSuccessMessage(''), 5000);
      setError('');
    } catch (error) {
      console.error('Error adding course:', error.response?.data || error);
      setError(error.response?.data?.message || 'Failed to add course. Please try again.');
    }
  };

  // eslint-disable-next-line no-unused-vars
  const handleRemoveTeacher = async (username) => {
    try {
      if (!window.confirm(`Are you sure you want to remove teacher "${username}"?`)) {
        return;
      }

      const token = localStorage.getItem('token');
      const removeResponse = await axios.delete(`http://localhost:5000/api/teachers/${username}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      console.log('Teacher removed:', removeResponse.data);
      setTeachers(prevTeachers => prevTeachers.filter(t => t.username !== username));
      setSuccessMessage('Teacher removed successfully');
      setTimeout(() => setSuccessMessage(''), 5000);
    } catch (error) {
      console.error('Error removing teacher:', error);
      setError(error.response?.data?.message || 'Failed to remove teacher');
    }
  };

  const renderCourseCard = (course) => {
    if (editingCourse?.name === course.name) {
      return (
        <div key={course.name} className="course-card">
          <div className="edit-course-form">
            <input
              type="text"
              value={editCourseData.name}
              onChange={(e) => setEditCourseData({ ...editCourseData, name: e.target.value })}
              placeholder="Course Name"
              required
            />
            <input
              type="number"
              value={editCourseData.sections}
              onChange={(e) => setEditCourseData({ 
                ...editCourseData, 
                sections: Math.max(1, parseInt(e.target.value) || 1)
              })}
              min="1"
              required
            />
            <div className="edit-buttons">
              <button 
                className="save-button"
                onClick={() => handleEditCourse(course)}
              >
                Save
              </button>
              <button 
                className="cancel-button"
                onClick={() => {
                  setEditingCourse(null);
                  setEditCourseData({ name: '', sections: 1 });
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div key={course.name} className="course-card">
        <h3>{course.name}</h3>
        <p>Sections: {course.sections}</p>
        <div className="course-actions">
          <button 
            className="edit-button"
            onClick={() => {
              setEditingCourse(course);
              setEditCourseData({
                name: course.name,
                sections: course.sections
              });
            }}
          >
            Edit
          </button>
          <button 
            className="delete-button"
            onClick={() => handleDeleteCourse(course.name)}
          >
            Delete
          </button>
        </div>
      </div>
    );
  };

  const renderCourses = () => (
    <div className="dashboard-content">
      <div className="content-header">
        <h2>Courses</h2>
        <button className="add-button" onClick={() => setShowAddCourse(true)}>
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M10 4V16M4 10H16" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          </svg>
          Add Course
        </button>
      </div>

      {error && <div className="error-message">{error}</div>}
      {successMessage && <div className="success-message">{successMessage}</div>}

      {loading ? (
        <p>Loading courses...</p>
      ) : courses.length === 0 ? (
        <p>No courses available</p>
      ) : (
        <div className="courses-grid">
          {courses.map(course => renderCourseCard(course))}
        </div>
      )}

      {showAddCourse && (
        <AddCourseModal
          onClose={() => setShowAddCourse(false)}
          onAdd={handleAddCourse}
        />
      )}
    </div>
  );

  const renderStudents = () => (
    <div className="dashboard-content">
      <div className="content-header">
        <h2>Students Management</h2>
        <form className="add-student-form" onSubmit={handleAddStudent}>
          <div className="form-row">
            <select
              value={selectedCourse}
              onChange={(e) => {
                setSelectedCourse(e.target.value);
                setStudents([]); // Clear students when course changes
              }}
              required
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
              onChange={(e) => {
                setSelectedSection(e.target.value);
                setStudents([]); // Clear students when section changes
              }}
              required
              disabled={!selectedCourse}
            >
              <option value="">Select Section</option>
              {selectedCourse && courses.find(c => c.name === selectedCourse)?.sections &&
                Array.from({ length: courses.find(c => c.name === selectedCourse).sections }, (_, i) => (
                  <option key={i + 1} value={i + 1}>Section {i + 1}</option>
                ))}
            </select>

            <button
              type="button"
              className="fetch-button"
              onClick={() => {
                if (selectedCourse && selectedSection) {
                  fetchStudentsByCourseAndSection(selectedCourse, selectedSection);
                }
              }}
              disabled={!selectedCourse || !selectedSection}
            >
              View Students
            </button>
          </div>

          <div className="form-row">
            <input
              type="text"
              placeholder="Student Name"
              value={newStudent.name}
              onChange={(e) => setNewStudent({ ...newStudent, name: e.target.value })}
              required
            />
            <input
              type="text"
              placeholder="Roll Number"
              value={newStudent.rollNumber}
              onChange={(e) => setNewStudent({ ...newStudent, rollNumber: e.target.value })}
              required
            />
          </div>

          <div className="form-row">
            <input
              type="email"
              placeholder="Email (optional)"
              value={newStudent.email}
              onChange={(e) => setNewStudent({ ...newStudent, email: e.target.value })}
            />
            <input
              type="tel"
              placeholder="Phone (optional)"
              value={newStudent.phone}
              onChange={(e) => setNewStudent({ ...newStudent, phone: e.target.value })}
            />
          </div>

          <button type="submit">Add Student</button>
        </form>
      </div>

      {error && <div className="error-message">{error}</div>}

      <div className="students-list">
        {students.length > 0 ? (
          students.map((student) => {
            const studentRollNumber = student.rollNumber || student['Roll Number'];
            const studentName = student.name || student.Name;
            
            return (
              <div key={studentRollNumber} className="student-card">
                <h3>{studentName}</h3>
                <p>Roll Number: {studentRollNumber}</p>
                <p>Email: {student.email || student.Email || 'N/A'}</p>
                <p>Phone: {student.phone || student.Phone || 'N/A'}</p>
                <button
                  className="face-register-button"
                  onClick={() => setSelectedStudentForFace(student)}
                  style={{ marginTop: '10px', padding: '8px 16px', fontSize: '14px', width: '100%' }}
                >
                  📷 Manage Face Data
                </button>
                <div className="student-actions">
                  <button
                    className="edit-button"
                    onClick={() => {
                      setEditStudentData({
                        name: studentName || '',
                        rollNumber: studentRollNumber || '',
                        email: student.email || student.Email || '',
                        phone: student.phone || student.Phone || ''
                      });
                      setShowEditStudentModal(true);
                    }}
                  >
                    Edit
                  </button>
                  <button
                    className="delete-button"
                    onClick={() => handleDeleteStudent(student)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            );
          })
        ) : (
          selectedCourse && selectedSection ? (
            <p>No students found. Click "View Students" to load student data.</p>
          ) : (
            <p>Please select a course and section to view students.</p>
          )
        )}
      </div>

      {selectedStudentForFace && (
        <StudentFaceRegistration
          student={selectedStudentForFace}
          courseId={selectedCourse}
          section={selectedSection}
          onClose={() => setSelectedStudentForFace(null)}
          onSuccess={(message) => {
            setSuccessMessage(message);
            setTimeout(() => setSuccessMessage(''), 5000);
          }}
        />
      )}
    </div>
  );

  const renderTeachers = () => (
    <div className="dashboard-content">
      <TeachersManagement />
    </div>
  );

  const generatePDF = () => {
    try {
      // Create new jsPDF instance
      const doc = new jsPDF();
      
      // Add title
      doc.setFontSize(20);
      doc.setTextColor(66, 133, 244);
      doc.text('Attendance Report', doc.internal.pageSize.getWidth() / 2, 20, { align: 'center' });
      
      // Add course info
      doc.setFontSize(12);
      doc.setTextColor(0, 0, 0);
      doc.text(`Course: ${selectedCourse}`, 20, 35);
      doc.text(`Section: ${selectedSection}`, 20, 42);
      doc.text(`Date: ${selectedDate}`, 20, 49);
      doc.text(`Report Generated: ${new Date().toLocaleString()}`, 20, 56);
      
      // Add statistics
      doc.setFontSize(14);
      doc.setTextColor(66, 133, 244);
      doc.text('Attendance Statistics', 20, 70);
      
      doc.setFontSize(12);
      doc.setTextColor(0, 0, 0);
      doc.text(`Total Students: ${attendanceStats.total || 0}`, 25, 80);
      doc.text(`Present: ${attendanceStats.present || 0}`, 25, 87);
      doc.text(`Absent: ${attendanceStats.absent || 0}`, 25, 94);
      doc.text(`Attendance Rate: ${attendanceStats.presentPercentage || 0}%`, 25, 101);

      // Add attendance details table
      if (attendanceData && attendanceData.length > 0) {
        const tableHeaders = [['Roll Number', 'Name', 'Status', 'Marked By', 'Time']];
        const tableData = attendanceData.map(record => [
          record.studentId || '',
          record.studentName || 'N/A',
          record.status.toUpperCase() || '',
          record.markedBy || '',
          new Date(record.timestamp).toLocaleString() || ''
        ]);

        // Generate table
        autoTable(doc, {
          startY: 115,
          head: tableHeaders,
          body: tableData,
          theme: 'grid',
          styles: {
            fontSize: 10,
            cellPadding: 3,
            overflow: 'linebreak',
            halign: 'left'
          },
          headStyles: {
            fillColor: [66, 133, 244],
            textColor: [255, 255, 255],
            fontStyle: 'bold'
          },
          columnStyles: {
            0: { cellWidth: 25 }, // Roll Number
            1: { cellWidth: 40 }, // Name
            2: { cellWidth: 25 }, // Status
            3: { cellWidth: 30 }, // Marked By
            4: { cellWidth: 40 }  // Time
          },
          margin: { top: 20 }
        });
      }

      // Save the PDF
      const fileName = `attendance_report_${selectedCourse}_${selectedSection}_${selectedDate}.pdf`;
      doc.save(fileName);
      
      setSuccessMessage('Report downloaded successfully!');
      setTimeout(() => setSuccessMessage(''), 3000);
      setError('');

    } catch (error) {
      console.error('Error generating PDF:', error);
      setError('Failed to generate PDF report. Please try again.');
    }
  };

  const renderAttendance = () => (
    <div className="dashboard-content">
      <h2>Attendance Management</h2>
      <div className="attendance-controls">
        <div className="control-group">
          <label>Course:</label>
          <select 
            value={selectedCourse} 
            onChange={(e) => {
              setSelectedCourse(e.target.value);
              setSelectedSection('');
              setStudents([]);
            }}
          >
            <option value="">Select Course</option>
            {courses.map((course, index) => (
              <option key={index} value={course.name}>
                {course.name}
              </option>
            ))}
          </select>
        </div>

        {selectedCourse && (
          <div className="control-group">
            <label>Section:</label>
            <select
              value={selectedSection}
              onChange={(e) => {
                setSelectedSection(e.target.value);
                if (selectedCourse && e.target.value) {
                  fetchStudentsByCourseAndSection(selectedCourse, e.target.value);
                }
              }}
            >
              <option value="">Select Section</option>
              {Array.from({ length: courses.find(c => c.name === selectedCourse)?.sections || 0 }, (_, i) => (
                <option key={i + 1} value={i + 1}>Section {i + 1}</option>
              ))}
            </select>
          </div>
        )}

        <div className="control-group">
          <label>Date:</label>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => {
              setSelectedDate(e.target.value);
              if (selectedCourse && selectedSection) {
                fetchAttendance();
              }
            }}
            max={new Date().toISOString().split('T')[0]}
          />
        </div>

        <div className="button-group">
          <button 
            className="fetch-button"
            onClick={fetchAttendance}
            disabled={!selectedCourse || !selectedSection || !selectedDate}
          >
            View Attendance
          </button>
          {attendanceData.length > 0 && (
            <button 
              className="download-button"
              onClick={generatePDF}
            >
              Download Report
            </button>
          )}
        </div>
      </div>

      {error && <div className="error-message">{error}</div>}
      {successMessage && <div className="success-message">{successMessage}</div>}

      {selectedCourse && selectedSection && selectedDate && (
        <>
          <StudentFaceAttendance
            courseId={selectedCourse}
            section={selectedSection}
            date={selectedDate}
            onSuccess={(studentId, message) => {
              setSuccessMessage(`${message} - Student ID: ${studentId}`);
              setTimeout(() => setSuccessMessage(''), 5000);
              fetchAttendance(); // Refresh attendance data
            }}
            onError={(message) => {
              setError(message);
              setTimeout(() => setError(''), 5000);
            }}
          />
        </>
      )}

      {attendanceData.length > 0 && (
        <>
          <div className="attendance-stats">
            <div className="stat-card">
              <h3>Total Students</h3>
              <p>{attendanceStats.total}</p>
            </div>
            <div className="stat-card">
              <h3>Present</h3>
              <p>{attendanceStats.present}</p>
            </div>
            <div className="stat-card">
              <h3>Absent</h3>
              <p>{attendanceStats.absent}</p>
            </div>
            <div className="stat-card">
              <h3>Attendance Rate</h3>
              <p>{attendanceStats.presentPercentage}%</p>
            </div>
          </div>

          <div className="attendance-list">
            <h3>Attendance Details</h3>
            <table>
              <thead>
                <tr>
                  <th>Roll Number</th>
                  <th>Name</th>
                  <th>Status</th>
                  <th>Marked By</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {attendanceData.map((record, index) => (
                  <tr key={index}>
                    <td>{record.studentId}</td>
                    <td>{record.studentName || 'N/A'}</td>
                    <td className={`status ${record.status}`}>{record.status}</td>
                    <td>{record.markedBy}</td>
                    <td>{new Date(record.timestamp).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );

  // eslint-disable-next-line no-unused-vars
  const renderTransferModal = () => {
    // ... rest of the code ...
  };

  return (
    <div className="dashboard-container">
      <nav className="dashboard-nav">
        <div className="nav-header">
          <h1>Admin Dashboard</h1>
        </div>
        <ul className="nav-links">
          <li>
            <button
              className={activeSection === 'courses' ? 'active' : ''}
              onClick={() => setActiveSection('courses')}
            >
              Courses
            </button>
          </li>
          <li>
            <button
              className={activeSection === 'students' ? 'active' : ''}
              onClick={() => setActiveSection('students')}
            >
              Students
            </button>
          </li>
          <li>
            <button
              className={activeSection === 'teachers' ? 'active' : ''}
              onClick={() => setActiveSection('teachers')}
            >
              Teachers
            </button>
          </li>
          <li>
            <button
              className={activeSection === 'attendance' ? 'active' : ''}
              onClick={() => setActiveSection('attendance')}
            >
              Attendance
            </button>
          </li>
        </ul>
        <button className="logout-button" onClick={handleLogout}>
          Logout
        </button>
      </nav>

      <main className="dashboard-main">
        {activeSection === 'courses' && renderCourses()}
        {activeSection === 'students' && renderStudents()}
        {activeSection === 'teachers' && renderTeachers()}
        {activeSection === 'attendance' && renderAttendance()}
      </main>
    </div>
  );
}

export default AdminDashboard;