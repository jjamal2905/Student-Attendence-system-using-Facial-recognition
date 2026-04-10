import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import StudentFaceAttendance from './StudentFaceAttendance';
import StudentFaceRegistration from './StudentFaceRegistration';
import './TeacherDashboard.css';

function TeacherDashboard() {
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState('courses');
  const [courses, setCourses] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedCourse, setSelectedCourse] = useState('');
  const [selectedSection, setSelectedSection] = useState('1');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [attendanceData, setAttendanceData] = useState([]);
  const [courseStudents, setCourseStudents] = useState([]);
  const [attendanceError, setAttendanceError] = useState('');
  const [attendanceStats, setAttendanceStats] = useState({});
  const [success, setSuccess] = useState('');
  const [selectedStudentForFace, setSelectedStudentForFace] = useState(null);

  const fetchCourses = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('http://localhost:5000/api/courses', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setCourses(response.data);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching courses:', error);
      setError('Failed to fetch courses');
      setLoading(false);
    }
  }, []);

  const fetchStudents = useCallback(async () => {
    if (!selectedCourse || !selectedSection) return;
    
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      if (!token) {
        console.error('No token found in localStorage');
        setError('No authentication token found. Please login again.');
        navigate('/teacher/login');
        return;
      }

      console.log('Fetching students for:', {
        courseId: selectedCourse,
        section: selectedSection
      });

      const response = await axios.get(
        `http://localhost:5000/api/courses/${encodeURIComponent(selectedCourse)}/sections/${encodeURIComponent(selectedSection)}/students`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      console.log('Students API response:', response.data);
      setStudents(response.data);
      setError('');
    } catch (error) {
      console.error('Error fetching students:', error);
      setError(error.response?.data?.message || 'Failed to fetch students');
      setStudents([]);
    } finally {
      setLoading(false);
    }
  }, [selectedCourse, selectedSection, navigate]);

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
      setAttendanceError('Failed to fetch students for this course');
    }
  }, [selectedCourse, selectedSection]);

  const fetchAttendance = useCallback(async () => {
    if (!selectedCourse || !selectedSection || !selectedDate) return;

    try {
      setAttendanceError('');
      const token = localStorage.getItem('token');
      
      console.log('Fetching attendance with:', {
        courseId: selectedCourse,
        section: selectedSection,
        date: selectedDate
      });

      const response = await axios.get(
        `http://localhost:5000/api/attendance/${encodeURIComponent(selectedCourse)}/${encodeURIComponent(selectedSection)}/${encodeURIComponent(selectedDate)}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      console.log('Attendance response:', response.data);
      setAttendanceData(response.data);

      // Calculate statistics
      const total = response.data.length;
      const present = response.data.filter(record => record.status === 'present').length;
      const absent = total - present;
      
      setAttendanceStats({
        total,
        present,
        absent,
        presentPercentage: total ? ((present / total) * 100).toFixed(2) : 0
      });

    } catch (error) {
      console.error('Error fetching attendance:', error.response || error);
      setAttendanceError(error.response?.data?.message || 'Failed to fetch attendance data');
      setAttendanceData([]);
      setAttendanceStats({});
    }
  }, [selectedCourse, selectedSection, selectedDate]);

  const generateSummaryPDF = () => {
    try {
      // Create new jsPDF instance
      const doc = new jsPDF();
      
      // Add title
      doc.setFontSize(20);
      doc.setTextColor(66, 133, 244);
      doc.text('Attendance Summary Report', doc.internal.pageSize.getWidth() / 2, 20, { align: 'center' });
      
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

      // Save the PDF
      const fileName = `attendance_summary_${selectedCourse}_${selectedSection}_${selectedDate}.pdf`;
      doc.save(fileName);
      
      setError('');
    } catch (error) {
      console.error('Error generating PDF:', error);
      setError('Failed to generate PDF report. Please try again.');
    }
  };

  const generateDetailedPDF = () => {
    try {
      // Create new jsPDF instance
      const doc = new jsPDF();
      
      // Add title
      doc.setFontSize(20);
      doc.setTextColor(66, 133, 244);
      doc.text('Detailed Attendance Report', doc.internal.pageSize.getWidth() / 2, 20, { align: 'center' });
      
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
      if (courseStudents && courseStudents.length > 0) {
        const tableHeaders = [['Roll Number', 'Name', 'Status', 'Marked By', 'Time']];
        const tableData = courseStudents.map(student => {
          const studentRollNumber = student.rollNumber || student['Roll Number'];
          const studentName = student.name || student.Name;
          const record = attendanceData.find(r => r.studentId === studentRollNumber);
          
          return [
            studentRollNumber || '',
            studentName || 'N/A',
            record ? record.status.toUpperCase() : 'NOT MARKED',
            record ? record.markedBy : '-',
            record ? new Date(record.timestamp).toLocaleString() : '-'
          ];
        });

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
      const fileName = `attendance_detailed_${selectedCourse}_${selectedSection}_${selectedDate}.pdf`;
      doc.save(fileName);
      
      setError('');
    } catch (error) {
      console.error('Error generating PDF:', error);
      setError('Failed to generate PDF report. Please try again.');
    }
  };

  const handleAttendanceChange = async (studentId, status) => {
    try {
      setAttendanceError('');
      const token = localStorage.getItem('token');
      
      // Get the course ID from the selected course name
      const courseId = selectedCourse;

      console.log('Marking attendance with:', {
        courseId,
        section: selectedSection,
        date: selectedDate,
        studentId,
        status,
        token: token ? 'present' : 'missing',
        course: courses.find(c => c.name === selectedCourse)
      });

      const response = await axios.post(
        'http://localhost:5000/api/attendance',
        {
          courseId,
          section: selectedSection,
          date: selectedDate,
          studentId,
          status
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      console.log('Attendance marked response:', response.data);
      
      // Update local state with the new attendance status
      setAttendanceData(prev => {
        // Remove any existing record for this student
        const filteredData = prev.filter(r => r.studentId !== studentId);
        // Add the new record
        return [
          ...filteredData,
          {
            studentId,
            status,
            markedBy: response.data.record.markedBy,
            timestamp: response.data.record.timestamp
          }
        ];
      });

      // Fetch updated attendance data to ensure UI is in sync
      fetchAttendance();
    } catch (error) {
      console.error('Error marking attendance:', error.response?.data || error);
      const errorMessage = error.response?.data?.details 
        ? `${error.response.data.message} (Section ${error.response.data.details.section})`
        : error.response?.data?.message || 'Failed to mark attendance. Please try again.';
      setAttendanceError(errorMessage);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    navigate('/teacher/login');
  };

  const handleFaceRegistration = async () => {
    try {
      setError('');
      const token = localStorage.getItem('token');
      const response = await axios.post(
        'http://localhost:5000/api/teacher/register-face',
        {},
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      if (response.data.success) {
        setSuccess('Face registration completed successfully!');
      }
    } catch (error) {
      console.error('Face registration error:', error);
      setError(error.response?.data?.message || 'Failed to initiate face registration');
    }
  };

  const handleDeleteFacialData = async () => {
    try {
      if (!window.confirm('Are you sure you want to delete your facial recognition data? You will need to register again to use facial login.')) {
        return;
      }

      setError('');
      const token = localStorage.getItem('token');
      const response = await axios.delete(
        'http://localhost:5000/api/teacher/facial-data',
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      if (response.data.success) {
        setSuccess('Facial data deleted successfully');
      }
    } catch (error) {
      console.error('Error deleting facial data:', error);
      setError(error.response?.data?.message || 'Failed to delete facial data');
    }
  };

  const renderCourses = () => (
    <div className="dashboard-content">
      <h2>My Courses</h2>
      {loading ? (
        <p>Loading courses...</p>
      ) : error ? (
        <p className="error-message">{error}</p>
      ) : courses.length === 0 ? (
        <p>No courses available</p>
      ) : (
        <div className="courses-grid">
          {courses.map((course, index) => (
            <div key={index} className="course-card">
              <h3>{course.name}</h3>
              <p>Sections: {course.sections}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderStudents = () => (
    <div className="dashboard-content">
      <h2>Students</h2>
      <div className="student-controls">
        <div className="control-group">
          <label>Course:</label>
          <select 
            value={selectedCourse} 
            onChange={(e) => {
              setSelectedCourse(e.target.value);
              setStudents([]); // Clear students when course changes
              setError(''); // Clear any previous errors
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
                setStudents([]); // Clear students when section changes
                setError(''); // Clear any previous errors
              }}
            >
              {Array.from({ length: courses.find(c => c.name === selectedCourse)?.sections || 0 }, (_, i) => (
                <option key={i + 1} value={i + 1}>Section {i + 1}</option>
              ))}
            </select>
          </div>
        )}

        <button
          className="fetch-button"
          onClick={fetchStudents}
          disabled={!selectedCourse || !selectedSection || loading}
        >
          {loading ? 'Loading...' : 'View Students'}
        </button>
      </div>

      {error && <div className="error-message">{error}</div>}
      {success && <div className="success-message">{success}</div>}

      {loading ? (
        <div className="loading-message">Loading students...</div>
      ) : students.length === 0 ? (
        selectedCourse && selectedSection ? (
          <p>No students found in this section. Click "View Students" to load student data.</p>
        ) : (
          <p>Please select a course and section to view students.</p>
        )
      ) : (
        <div className="students-list">
          {students.map((student) => {
            // Log the student data to see its structure
            console.log('Rendering student:', student);
            
            // Extract student data, handling both camelCase and snake_case
            const studentData = {
              name: student.Name || student.name,
              rollNumber: student.Roll_Number || student.rollNumber || student['Roll Number'],
              email: student.Email || student.email,
              phone: student.Phone || student.phone
            };

            return (
              <div key={studentData.rollNumber} className="student-card">
                <h3>{studentData.name}</h3>
                <p><strong>Roll Number:</strong> {studentData.rollNumber}</p>
                <p><strong>Course:</strong> {selectedCourse}</p>
                <p><strong>Section:</strong> {selectedSection}</p>
                {studentData.email && 
                  <p><strong>Email:</strong> {studentData.email}</p>
                }
                {studentData.phone && 
                  <p><strong>Phone:</strong> {studentData.phone}</p>
                }
                <button
                  className="face-register-button"
                  onClick={() => setSelectedStudentForFace(student)}
                  style={{ marginTop: '10px', padding: '8px 16px', fontSize: '14px' }}
                >
                  📷 Manage Face Data
                </button>
              </div>
            );
          })}
        </div>
      )}

      {selectedStudentForFace && (
        <StudentFaceRegistration
          student={selectedStudentForFace}
          courseId={selectedCourse}
          section={selectedSection}
          onClose={() => setSelectedStudentForFace(null)}
          onSuccess={(message) => {
            setSuccess(message);
            setTimeout(() => setSuccess(''), 5000);
          }}
        />
      )}
    </div>
  );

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
                  fetchCourseStudents();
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

        {attendanceData.length > 0 && (
          <div className="report-buttons">
            <button 
              className="download-button"
              onClick={generateSummaryPDF}
            >
              Download Summary Report
            </button>
            <button 
              className="download-button"
              onClick={generateDetailedPDF}
            >
              Download Detailed Report
            </button>
          </div>
        )}
      </div>

      {attendanceError && <div className="error-message">{attendanceError}</div>}

      {selectedCourse && selectedSection && selectedDate && (
        <>
          <StudentFaceAttendance
            courseId={selectedCourse}
            section={selectedSection}
            date={selectedDate}
            onSuccess={(studentId, message) => {
              setSuccess(`${message} - Student ID: ${studentId}`);
              setTimeout(() => setSuccess(''), 5000);
              fetchAttendance(); // Refresh attendance data
            }}
            onError={(message) => {
              setAttendanceError(message);
              setTimeout(() => setAttendanceError(''), 5000);
            }}
          />

          <div className="attendance-stats">
            <div className="stat-card">
              <h3>Total Students</h3>
              <p>{attendanceStats.total || 0}</p>
            </div>
            <div className="stat-card">
              <h3>Present</h3>
              <p>{attendanceStats.present || 0}</p>
            </div>
            <div className="stat-card">
              <h3>Absent</h3>
              <p>{attendanceStats.absent || 0}</p>
            </div>
            <div className="stat-card">
              <h3>Attendance Rate</h3>
              <p>{attendanceStats.presentPercentage || 0}%</p>
            </div>
          </div>

          <div className="attendance-list">
            <h3>Mark Attendance</h3>
            {courseStudents.length === 0 ? (
              <p>No students found in this section</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Roll Number</th>
                    <th>Name</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {courseStudents.map((student) => {
                    const studentRollNumber = student.rollNumber || student['Roll Number'];
                    const studentName = student.name || student.Name;
                    const record = attendanceData.find(r => r.studentId === studentRollNumber);
                    
                    return (
                      <tr key={studentRollNumber}>
                        <td>{studentRollNumber}</td>
                        <td>{studentName}</td>
                        <td>{record?.status || 'Not marked'}</td>
                        <td>
                          <button
                            className={`attendance-button ${record?.status === 'present' ? 'present' : ''}`}
                            onClick={() => handleAttendanceChange(studentRollNumber, 'present')}
                          >
                            Present
                          </button>
                          <button
                            className={`attendance-button ${record?.status === 'absent' ? 'absent' : ''}`}
                            onClick={() => handleAttendanceChange(studentRollNumber, 'absent')}
                          >
                            Absent
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {attendanceData.length > 0 && (
            <div className="attendance-details">
              <h3>Attendance Details</h3>
              <table>
                <thead>
                  <tr>
                    <th>Student ID</th>
                    <th>Status</th>
                    <th>Marked By</th>
                    <th>Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {attendanceData.map((record, index) => (
                    <tr key={index}>
                      <td>{record.studentId}</td>
                      <td className={`status ${record.status}`}>{record.status}</td>
                      <td>{record.markedBy}</td>
                      <td>{new Date(record.timestamp).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );

  const renderProfile = () => (
    <div className="dashboard-content">
      <h2>Profile Settings</h2>
      <div className="profile-section">
        <div className="face-registration-card">
          <h3>Face Recognition Setup</h3>
          <p>Register your face for biometric login</p>
          <div className="face-recognition-buttons">
            <button
              className="face-register-button"
              onClick={handleFaceRegistration}
            >
              Register Face
            </button>
            <button
              className="face-delete-button"
              onClick={handleDeleteFacialData}
            >
              Delete Facial Data
            </button>
          </div>
          {error && <div className="error-message">{error}</div>}
          {success && <div className="success-message">{success}</div>}
        </div>
      </div>
    </div>
  );

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/teacher/login');
      return;
    }

    fetchCourses();
  }, [navigate, fetchCourses]);

  useEffect(() => {
    if (selectedCourse && selectedSection) {
      fetchCourseStudents();
      fetchAttendance();
    }
  }, [selectedCourse, selectedSection, selectedDate, fetchCourseStudents, fetchAttendance]);

  return (
    <div className="dashboard-container">
      <nav className="dashboard-nav">
        <div className="nav-header">
          <h1>Teacher Dashboard</h1>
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
              className={activeSection === 'attendance' ? 'active' : ''}
              onClick={() => setActiveSection('attendance')}
            >
              Attendance
            </button>
          </li>
          <li>
            <button
              className={activeSection === 'profile' ? 'active' : ''}
              onClick={() => setActiveSection('profile')}
            >
              Profile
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
        {activeSection === 'attendance' && renderAttendance()}
        {activeSection === 'profile' && renderProfile()}
      </main>
    </div>
  );
}

export default TeacherDashboard; 