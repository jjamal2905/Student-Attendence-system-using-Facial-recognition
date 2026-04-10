const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const XLSX = require('xlsx');
const fs = require('fs');
const path = require('path');
const axios = require('axios');
const { spawn } = require('child_process');
const multer = require('multer');

const app = express();
const PORT = process.env.PORT || 5000;

// Configure multer for handling file uploads
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir);
  console.log('Created uploads directory:', uploadsDir);
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadsDir)
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + '-' + file.originalname)
  }
});

const upload = multer({ 
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit
  }
});

// Middleware to authenticate token
function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'No token provided' });
  }

  const token = authHeader.split(' ')[1];
  if (!token) {
    return res.status(401).json({ message: 'No token provided' });
  }

  try {
    const decoded = jwt.verify(token, 'your-secret-key');
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Invalid token' });
  }
}

// Configure CORS
app.use(cors({
  origin: 'http://localhost:3000', // React app's default port
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
}));

app.use(express.json());

// Test route
app.get('/api/test', (req, res) => {
  res.json({ message: 'Server is running correctly' });
});

// Ensure data directories exist
const dataDir = path.join(__dirname, 'data');
const coursesDir = path.join(dataDir, 'courses');

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir);
  console.log('Created data directory:', dataDir);
}
if (!fs.existsSync(coursesDir)) {
  fs.mkdirSync(coursesDir);
  console.log('Created courses directory:', coursesDir);
}

// Ensure attendance directory exists
const attendanceDir = path.join(dataDir, 'attendance');
if (!fs.existsSync(attendanceDir)) {
  fs.mkdirSync(attendanceDir);
  console.log('Created attendance directory:', attendanceDir);
}

// Helper function to read JSON files safely
const readJsonFile = (filePath) => {
  try {
    return JSON.parse(fs.readFileSync(filePath));
  } catch (error) {
    console.error(`Error reading file ${filePath}:`, error);
    return null;
  }
};

// Read JSON files
const adminData = readJsonFile(path.join(__dirname, 'data', 'admin.json')) || { username: 'admin', password: 'admin123' };
const teacherData = readJsonFile(path.join(__dirname, 'data', 'teacherLogin.json')) || { teachers: [] };
const subjectAssignments = readJsonFile(path.join(__dirname, 'data', 'subject_assignments.json')) || { assignments: [] };

// Save JSON files helper
const saveJsonFile = (filePath, data) => {
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
    return true;
  } catch (error) {
    console.error(`Error saving file ${filePath}:`, error);
    return false;
  }
};

// Admin login
app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body;
  
  if (username === adminData.username && password === adminData.password) {
    const token = jwt.sign({ username, role: 'admin' }, 'your-secret-key', { expiresIn: '1h' });
    res.json({ token });
  } else {
    res.status(401).json({ message: 'Invalid credentials' });
  }
});

// Teacher registration
app.post('/api/teacher/register', (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ message: 'Username and password are required' });
    }

    // Check if username already exists
    if (teacherData.teachers.some(t => t.username === username)) {
      return res.status(400).json({ message: 'Username already exists' });
    }

    // Add new teacher
    teacherData.teachers.push({ username, password });

    // Save to file
    if (!saveJsonFile(path.join(__dirname, 'data', 'teacherLogin.json'), teacherData)) {
      return res.status(500).json({ message: 'Error saving teacher data' });
    }

    res.json({ message: 'Registration successful' });
  } catch (error) {
    console.error('Teacher registration error:', error);
    res.status(500).json({ message: 'Internal server error during registration' });
  }
});

// Teacher login
app.post('/api/teacher/login', (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      console.log('Missing credentials:', { username: !!username, password: !!password });
      return res.status(400).json({ message: 'Username and password are required' });
    }

    console.log('Login attempt details:', {
      attemptedUsername: username,
      attemptedPassword: password,
      availableTeachers: teacherData.teachers.map(t => t.username)
    });

    const teacher = teacherData.teachers.find(t => t.username === username);
    
    if (!teacher) {
      console.log('Teacher not found:', username);
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    console.log('Comparing passwords:', {
      provided: password,
      stored: teacher.password,
      matches: password === teacher.password
    });

    if (password !== teacher.password) {
      console.log('Password mismatch for teacher:', username);
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const token = jwt.sign({ username, role: 'teacher' }, 'your-secret-key', { expiresIn: '1h' });
    console.log('Login successful for teacher:', username);
    res.json({ token });
  } catch (error) {
    console.error('Teacher login error:', error);
    res.status(500).json({ message: 'Internal server error during login' });
  }
});

// Middleware to authenticate admin
function authenticateAdmin(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    console.log('Auth header:', authHeader);
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      console.log('No valid auth header found');
      return res.status(401).json({ message: 'No token provided' });
    }
    
    const token = authHeader.split(' ')[1];
    console.log('Token found:', token ? 'present' : 'missing');

    if (!token) {
      console.log('No token in auth header');
      return res.status(401).json({ message: 'No token provided' });
    }
    
    try {
      const decoded = jwt.verify(token, 'your-secret-key');
      console.log('Token decoded:', { role: decoded.role, username: decoded.username });
      
      if (decoded.role !== 'admin') {
        console.log('User not admin:', decoded.role);
        return res.status(403).json({ message: 'Not authorized' });
      }
      
      req.user = decoded;
      next();
    } catch (error) {
      console.error('Token verification failed:', error);
      res.status(401).json({ message: 'Invalid token' });
    }
  } catch (error) {
    console.error('Auth middleware error:', error);
    res.status(500).json({ message: 'Authentication error' });
  }
}

// Middleware to authenticate teacher or admin
function authenticateTeacherOrAdmin(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  
  if (!token) {
    return res.status(401).json({ message: 'No token provided' });
  }
  
  try {
    const decoded = jwt.verify(token, 'your-secret-key');
    if (decoded.role !== 'teacher' && decoded.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized' });
    }
    req.user = decoded;
    next();
  } catch (error) {
    res.status(401).json({ message: 'Invalid token' });
  }
}

// Add course
app.post('/api/courses', authenticateAdmin, (req, res) => {
  try {
    const { courseName, sections } = req.body;
    console.log('Adding course:', { courseName, sections });

    if (!courseName || !sections) {
      return res.status(400).json({ 
        message: 'Course name and number of sections are required',
        received: { courseName, sections }
      });
    }

    // Create courses directory if it doesn't exist
    if (!fs.existsSync(coursesDir)) {
      console.log('Creating courses directory:', coursesDir);
      fs.mkdirSync(coursesDir, { recursive: true });
    }

    // Format course name for file (remove spaces and special characters)
    const courseId = courseName.replace(/[^a-zA-Z0-9]/g, '_').toUpperCase();
    const fileName = `${courseId}.xlsx`;
    const filePath = path.join(coursesDir, fileName);

    // Check if course already exists
    if (fs.existsSync(filePath)) {
      console.log('Course already exists:', filePath);
      return res.status(400).json({ message: 'Course already exists' });
    }

    console.log('Creating new course file:', filePath);
    const workbook = XLSX.utils.book_new();
    
    // Create a worksheet for each section with headers
    for (let i = 1; i <= sections; i++) {
      const headers = [
        { 
          rollNumber: 'Roll Number',
          name: 'Name',
          email: 'Email',
          phone: 'Phone',
          addedOn: 'Added On'
        }
      ];
      const ws = XLSX.utils.json_to_sheet(headers);
      XLSX.utils.book_append_sheet(workbook, ws, `Section ${i}`);
    }

    // Save the workbook
    XLSX.writeFile(workbook, filePath);
    console.log('Course file created successfully');

    res.json({ 
      message: 'Course added successfully',
      courseId: courseId,
      sections: sections
    });
  } catch (error) {
    console.error('Error adding course:', error);
    res.status(500).json({ 
      message: 'Failed to add course',
      error: error.message 
    });
  }
});

// Get all courses
app.get('/api/courses', authenticateTeacherOrAdmin, (req, res) => {
  try {
    console.log('GET /api/courses - Received request');
    const coursesDir = path.join(__dirname, 'data', 'courses');
    
    if (!fs.existsSync(coursesDir)) {
      console.log('Creating courses directory...');
      fs.mkdirSync(coursesDir, { recursive: true });
    }
    
    console.log('Reading courses from:', coursesDir);
    const files = fs.readdirSync(coursesDir);
    
    const courses = files
      .filter(file => file.endsWith('.xlsx'))
      .map(file => {
        try {
          console.log('Processing file:', file);
          const workbook = XLSX.readFile(path.join(coursesDir, file));
          const name = file.replace('.xlsx', '');
          return {
            name: name,
            sections: workbook.SheetNames.length
          };
        } catch (err) {
          console.error('Error processing file:', file, err);
          return null;
        }
      })
      .filter(course => course !== null);

    console.log('Sending courses:', courses);
    res.json(courses);
  } catch (error) {
    console.error('Error in /api/courses:', error);
    res.status(500).json({ 
      message: 'Failed to fetch courses',
      error: error.message 
    });
  }
});

// Get course details
app.get('/api/courses/:courseId', authenticateTeacherOrAdmin, (req, res) => {
  try {
    const { courseId } = req.params;
    const coursePath = path.join(coursesDir, `${courseId}.xlsx`);
    
    if (!fs.existsSync(coursePath)) {
      return res.status(404).json({ message: 'Course not found' });
    }

    const workbook = XLSX.readFile(coursePath);
    const courseData = {
      id: courseId,
      name: courseId.replace(/_/g, ' '),
      sections: workbook.SheetNames.length
    };

    res.json(courseData);
  } catch (error) {
    console.error('Error fetching course details:', error);
    res.status(500).json({ 
      message: 'Failed to fetch course details',
      error: error.message 
    });
  }
});

// Get all students
app.get('/api/students', authenticateTeacherOrAdmin, (req, res) => {
  try {
    console.log('GET /api/students - Received request');
    const coursesDir = path.join(__dirname, 'data', 'courses');
    if (!fs.existsSync(coursesDir)) {
      console.log('Creating courses directory for students...');
      fs.mkdirSync(coursesDir, { recursive: true });
      return res.json([]); // Return empty array if no courses directory
    }

    const files = fs.readdirSync(coursesDir);
    console.log('Found files:', files);
    
    let allStudents = [];
    files.forEach(file => {
      if (file.endsWith('.xlsx')) {
        try {
          console.log('Processing file for students:', file);
          const workbook = XLSX.readFile(path.join(coursesDir, file));
          const courseName = file.replace('.xlsx', '').replace(/_/g, ' ');
          
          workbook.SheetNames.forEach(sheet => {
            const students = XLSX.utils.sheet_to_json(workbook.Sheets[sheet]);
            // Filter out header rows and empty rows
            const validStudents = students.filter(student => {
              const rollNumber = student.rollNumber || student['Roll Number'];
              const name = student.name || student.Name;
              return rollNumber && 
                     name && 
                     rollNumber !== 'Roll Number' && 
                     name !== 'Name' &&
                     typeof rollNumber !== 'string';
            });

            validStudents.forEach(student => {
              allStudents.push({
                rollNumber: student.rollNumber || student['Roll Number'],
                name: student.name || student.Name,
                email: student.email || student.Email || '',
                phone: student.phone || student.Phone || '',
                course: courseName,
                section: sheet
              });
            });
          });
        } catch (err) {
          console.error('Error processing file for students:', file, err);
        }
      }
    });

    console.log('Sending students:', allStudents.length);
    res.json(allStudents);
  } catch (error) {
    console.error('Error in /api/students:', error);
    res.status(500).json({ 
      message: 'Failed to fetch students',
      error: error.message 
    });
  }
});

// Get students from a specific course and section
app.get('/api/courses/:courseId/sections/:section/students', authenticateTeacherOrAdmin, (req, res) => {
  try {
    const { courseId, section } = req.params;
    const coursePath = path.join(coursesDir, `${courseId}.xlsx`);
    
    if (!fs.existsSync(coursePath)) {
      return res.status(404).json({ message: 'Course not found' });
    }

    const workbook = XLSX.readFile(coursePath);
    const sheetName = `Section ${section}`;
    const ws = workbook.Sheets[sheetName];
    
    if (!ws) {
      return res.status(404).json({ message: 'Section not found' });
    }

    // Convert sheet to JSON and filter out header row
    const allData = XLSX.utils.sheet_to_json(ws, { raw: false });
    const students = allData.filter(row => 
      row.rollNumber !== 'Roll Number' && 
      row.name !== 'Name' &&
      row['Roll Number'] !== 'Roll Number' && // Check both formats
      row['Name'] !== 'Name'
    );

    console.log('Fetched students:', {
      total: allData.length,
      filtered: students.length,
      data: students
    });

    res.json(students);
  } catch (error) {
    console.error('Error fetching students:', error);
    res.status(500).json({ message: 'Failed to fetch students' });
  }
});

// Add student to a course
app.post('/api/students', authenticateTeacherOrAdmin, (req, res) => {
  try {
    const { courseId, section, studentData } = req.body;
    
    if (!courseId || !section || !studentData || !studentData.name || !studentData.rollNumber) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    const coursePath = path.join(coursesDir, `${courseId}.xlsx`);
    
    if (!fs.existsSync(coursePath)) {
      return res.status(404).json({ message: 'Course not found' });
    }

    const workbook = XLSX.readFile(coursePath);
    const sheetName = `Section ${section}`;
    const ws = workbook.Sheets[sheetName];
    
    if (!ws) {
      return res.status(404).json({ message: 'Section not found' });
    }

    // Convert worksheet to JSON to manipulate data
    const students = XLSX.utils.sheet_to_json(ws, { raw: false });
    
    // Check if roll number already exists (excluding header row)
    if (students.some(s => 
      (s.rollNumber === studentData.rollNumber || s['Roll Number'] === studentData.rollNumber) && 
      s.rollNumber !== 'Roll Number' && 
      s['Roll Number'] !== 'Roll Number'
    )) {
      return res.status(400).json({ message: 'Roll number already exists' });
    }

    // Add new student
    const newStudent = {
      rollNumber: studentData.rollNumber,
      name: studentData.name,
      email: studentData.email || '',
      phone: studentData.phone || '',
      addedOn: new Date().toISOString()
    };

    students.push(newStudent);

    // Convert back to worksheet
    const newWs = XLSX.utils.json_to_sheet(students);
    workbook.Sheets[sheetName] = newWs;

    // Save the file
    XLSX.writeFile(workbook, coursePath);

    res.json({ 
      message: 'Student added successfully',
      student: newStudent
    });
  } catch (error) {
    console.error('Error adding student:', error);
    res.status(500).json({ message: 'Failed to add student' });
  }
});

// Get all teachers
app.get('/api/teachers', authenticateTeacherOrAdmin, (req, res) => {
  try {
    console.log('GET /api/teachers - Received request');
    res.json(teacherData.teachers.map(({ username }) => ({ username })));
  } catch (error) {
    console.error('Error in /api/teachers:', error);
    res.status(500).json({ 
      message: 'Failed to fetch teachers',
      error: error.message 
    });
  }
});

// Helper function to get attendance file path
const getAttendanceFilePath = (courseId, section) => {
  const courseDir = path.join(__dirname, 'data', 'attendance', courseId);
  if (!fs.existsSync(courseDir)) {
    fs.mkdirSync(courseDir, { recursive: true });
  }
  return path.join(courseDir, `section_${section}_attendance.xlsx`);
};

// Helper function to check if a teacher is assigned to a course
const isTeacherAssignedToCourse = (username, courseId) => {
  return subjectAssignments.assignments.some(
    assignment => assignment.teacherUsername === username && assignment.courseId === courseId
  );
};

// Mark attendance
app.post('/api/attendance', authenticateTeacherOrAdmin, async (req, res) => {
  try {
    const { courseId, section, date, studentId, status } = req.body;

    // Check permissions
    if (req.user.role === 'teacher' && !isTeacherAssignedToCourse(req.user.username, courseId)) {
      return res.status(403).json({ message: 'You are not assigned to this course' });
    }

    console.log('Marking attendance request received:', { 
      courseId, 
      section, 
      date, 
      studentId, 
      status,
      user: req.user.username 
    });

    // Validate inputs
    if (!courseId || !section || !date || !studentId || !status) {
      const missingFields = {
        courseId: !courseId,
        section: !section,
        date: !date,
        studentId: !studentId,
        status: !status
      };
      console.log('Missing required fields:', missingFields);
      return res.status(400).json({ 
        message: 'Missing required fields',
        missingFields,
        received: { courseId, section, date, studentId, status }
      });
    }

    // Validate status value
    if (status !== 'present' && status !== 'absent') {
      console.log('Invalid status value:', status);
      return res.status(400).json({ 
        message: 'Invalid status value. Must be "present" or "absent"',
        received: status 
      });
    }

    // Check if course exists
    const coursePath = path.join(coursesDir, `${courseId}.xlsx`);
    console.log('Looking for course file:', coursePath);
    if (!fs.existsSync(coursePath)) {
      console.log('Course file not found:', coursePath);
      return res.status(404).json({ message: 'Course not found' });
    }

    // Read course workbook
    const courseWorkbook = XLSX.readFile(coursePath);
    console.log('Available sheets:', courseWorkbook.SheetNames);
    
    // Get the appropriate sheet
    const sheetName = courseWorkbook.SheetNames[0]; // Use the first sheet
    const sheet = courseWorkbook.Sheets[sheetName];
    
    if (!sheet) {
      console.log('No sheet found in workbook');
      return res.status(404).json({ 
        message: 'No data found in course file',
        details: {
          course: courseId,
          availableSheets: courseWorkbook.SheetNames
        }
      });
    }

    // Convert sheet to JSON and filter out header row
    const students = XLSX.utils.sheet_to_json(sheet);
    
    console.log('Processing students:', {
      totalRows: students.length,
      firstRow: students[0],
      lookingFor: studentId
    });

    // Check if student exists
    const student = students.find(s => {
      const roll = s.rollNumber || s['Roll Number'];
      return roll && roll.toString() === studentId.toString();
    });

    if (!student) {
      console.log('Student not found:', {
        studentId,
        availableIds: students
          .map(s => s.rollNumber || s['Roll Number'])
          .filter(Boolean)
      });
      return res.status(404).json({ 
        message: 'Student not found in course',
        details: {
          studentId,
          section,
          course: courseId,
          totalStudents: students.length
        }
      });
    }

    console.log('Found student:', student);

    // Get attendance file path
    const attendanceFile = getAttendanceFilePath(courseId, section);
    console.log('Using attendance file:', attendanceFile);

    // Read existing workbook or create new one
    let workbook;
    if (fs.existsSync(attendanceFile)) {
      console.log('Reading existing attendance file');
      workbook = XLSX.readFile(attendanceFile);
    } else {
      console.log('Creating new attendance workbook');
      workbook = XLSX.utils.book_new();
    }

    const attendanceSheetName = date.split('T')[0].replace(/-/g, '_');
    console.log('Using attendance sheet name:', attendanceSheetName);

    // Get existing attendance or create new sheet
    let attendance = [];
    if (workbook.Sheets[attendanceSheetName]) {
      attendance = XLSX.utils.sheet_to_json(workbook.Sheets[attendanceSheetName]);
      console.log('Existing attendance records:', attendance.length);
    }

    // Remove existing record if any
    const existingRecord = attendance.find(record => record.studentId === studentId);
    if (existingRecord) {
      console.log('Removing existing record:', existingRecord);
      attendance = attendance.filter(record => record.studentId !== studentId);
    }

    // Add new attendance record
    const newRecord = {
      studentId,
      studentName: student.name || student.Name,
      status,
      timestamp: new Date().toISOString(),
      markedBy: req.user.username
    };
    console.log('Adding new attendance record:', {
      student: newRecord.studentName,
      rollNumber: newRecord.studentId,
      newStatus: newRecord.status,
      previousStatus: existingRecord ? existingRecord.status : 'none'
    });
    attendance.push(newRecord);

    // Sort by studentId for better readability
    attendance.sort((a, b) => a.studentId.localeCompare(b.studentId));

    // Create new worksheet and add to workbook
    const ws = XLSX.utils.json_to_sheet(attendance);
    
    // Update or add the sheet (no need to remove first)
    workbook.Sheets[attendanceSheetName] = ws;
    
    // Make sure the sheet name is in SheetNames if it's new
    if (!workbook.SheetNames.includes(attendanceSheetName)) {
      workbook.SheetNames.push(attendanceSheetName);
    }

    // Save the workbook
    console.log('Saving workbook to:', attendanceFile);
    XLSX.writeFile(workbook, attendanceFile);
    console.log('Attendance marked successfully');
    res.json({ 
      message: 'Attendance marked successfully',
      record: newRecord
    });
  } catch (error) {
    console.error('Error marking attendance:', error);
    res.status(500).json({ 
      message: 'Failed to mark attendance',
      error: error.message 
    });
  }
});

// Get attendance for a specific date
app.get('/api/attendance/:courseId/:section/:date', authenticateTeacherOrAdmin, (req, res) => {
  try {
    const { courseId, section, date } = req.params;
    console.log('Fetching attendance for:', { courseId, section, date });

    // Check permissions for teachers
    if (req.user.role === 'teacher' && !isTeacherAssignedToCourse(req.user.username, courseId)) {
      return res.status(403).json({ message: 'You are not assigned to this course' });
    }

    // Validate inputs
    if (!courseId || !section || !date) {
      return res.status(400).json({ 
        message: 'Missing required parameters',
        received: { courseId, section, date }
      });
    }

    // Check if course exists
    const coursePath = path.join(coursesDir, `${courseId}.xlsx`);
    if (!fs.existsSync(coursePath)) {
      console.log('Course file not found:', coursePath);
      return res.status(404).json({ message: 'Course not found' });
    }

    // Get attendance file
    const attendanceFile = getAttendanceFilePath(courseId, section);
    console.log('Looking for attendance file:', attendanceFile);

    if (!fs.existsSync(attendanceFile)) {
      console.log('No attendance records found');
      return res.json([]);
    }

    const workbook = XLSX.readFile(attendanceFile);
    const formattedDate = date.split('T')[0].replace(/-/g, '_');
    
    if (!workbook.Sheets[formattedDate]) {
      console.log('No attendance records for date:', date);
      return res.json([]);
    }

    const attendance = XLSX.utils.sheet_to_json(workbook.Sheets[formattedDate]);
    console.log('Found attendance records:', attendance.length);
    res.json(attendance);
  } catch (error) {
    console.error('Error fetching attendance:', error);
    res.status(500).json({ 
      message: 'Failed to fetch attendance',
      error: error.message 
    });
  }
});

// Get attendance summary for a course and section
app.get('/api/attendance/:courseId/summary/:section', authenticateTeacherOrAdmin, (req, res) => {
  try {
    const { courseId, section } = req.params;
    console.log('Fetching attendance summary for:', { courseId, section });

    // Check permissions for teachers
    if (req.user.role === 'teacher' && !isTeacherAssignedToCourse(req.user.username, courseId)) {
      return res.status(403).json({ message: 'You are not assigned to this course' });
    }

    // Check if course exists
    const coursePath = path.join(coursesDir, `${courseId}.xlsx`);
    if (!fs.existsSync(coursePath)) {
      console.log('Course not found:', coursePath);
      return res.status(404).json({ message: 'Course not found' });
    }

    // Get attendance file
    const attendanceFile = getAttendanceFilePath(courseId, section);
    console.log('Looking for attendance file:', attendanceFile);

    if (!fs.existsSync(attendanceFile)) {
      console.log('No attendance file found');
      return res.json({
        totalDays: 0,
        records: []
      });
    }

    const workbook = XLSX.readFile(attendanceFile);
    console.log('Found sheets:', workbook.SheetNames);

    // Filter out any non-date sheets
    const dateSheets = workbook.SheetNames.filter(sheet => {
      try {
        return !isNaN(Date.parse(sheet.replace(/_/g, '-')));
      } catch {
        return false;
      }
    });

    const summary = dateSheets.map(date => {
      try {
        const dayAttendance = XLSX.utils.sheet_to_json(workbook.Sheets[date]);
        const total = dayAttendance.length;
        const present = dayAttendance.filter(record => record.status === 'present').length;
        const absent = total - present;

        return {
          date: date.replace(/_/g, '-'),
          total,
          present,
          absent,
          presentPercentage: total > 0 ? ((present / total) * 100).toFixed(2) : 0
        };
      } catch (error) {
        console.error('Error processing sheet:', date, error);
        return null;
      }
    })
    .filter(record => record !== null) // Remove any failed records
    .sort((a, b) => new Date(b.date) - new Date(a.date)); // Sort by date, newest first

    console.log('Generated summary:', {
      totalDays: summary.length,
      recordCount: summary.length,
      dates: summary.map(s => s.date)
    });

    res.json({
      totalDays: summary.length,
      records: summary
    });
  } catch (error) {
    console.error('Error fetching attendance summary:', error);
    res.status(500).json({ 
      message: 'Failed to fetch attendance summary',
      error: error.message 
    });
  }
});

// Download attendance report
app.get('/api/attendance/download/:courseId/:section', authenticateTeacherOrAdmin, (req, res) => {
  try {
    const { courseId, section } = req.params;
    console.log('Generating attendance report for:', { courseId, section });

    // Check permissions for teachers
    if (req.user.role === 'teacher' && !isTeacherAssignedToCourse(req.user.username, courseId)) {
      return res.status(403).json({ message: 'You are not assigned to this course' });
    }

    // Check if course exists
    const coursePath = path.join(coursesDir, `${courseId}.xlsx`);
    if (!fs.existsSync(coursePath)) {
      console.log('Course not found:', coursePath);
      return res.status(404).json({ message: 'Course not found' });
    }

    // Get attendance file
    const attendanceFile = getAttendanceFilePath(courseId, section);
    console.log('Looking for attendance file:', attendanceFile);

    if (!fs.existsSync(attendanceFile)) {
      console.log('No attendance file found');
      return res.json({
        totalDays: 0,
        records: []
      });
    }

    const workbook = XLSX.readFile(attendanceFile);
    console.log('Found sheets:', workbook.SheetNames);

    // Create a new workbook for the report
    const reportWorkbook = XLSX.utils.book_new();
    
    // Filter date sheets and create summary
    const dateSheets = workbook.SheetNames.filter(sheet => {
      try {
        return !isNaN(Date.parse(sheet.replace(/_/g, '-')));
      } catch {
        return false;
      }
    });

    const summaryData = dateSheets.map(date => {
      try {
        const dayAttendance = XLSX.utils.sheet_to_json(workbook.Sheets[date]);
        const total = dayAttendance.length;
        const present = dayAttendance.filter(record => record.status === 'present').length;
        const absent = total - present;
        
        return {
          Date: date.replace(/_/g, '-'),
          'Total Students': total,
          Present: present,
          Absent: absent,
          'Attendance %': total > 0 ? ((present / total) * 100).toFixed(2) + '%' : '0%'
        };
      } catch (error) {
        console.error('Error processing sheet:', date, error);
        return null;
      }
    }).filter(record => record !== null);

    // Add summary sheet
    if (summaryData.length > 0) {
      const summaryWs = XLSX.utils.json_to_sheet(summaryData);
      XLSX.utils.book_append_sheet(reportWorkbook, summaryWs, 'Summary');

      // Add detailed sheets
      dateSheets.forEach(date => {
        const ws = workbook.Sheets[date];
        XLSX.utils.book_append_sheet(reportWorkbook, ws, date);
      });
    }

    // Save to temporary file
    const tempFile = path.join(attendanceDir, `temp_${courseId}_${section}_report.xlsx`);
    XLSX.writeFile(reportWorkbook, tempFile);

    // Send file
    res.download(tempFile, `attendance_report_${courseId}_section_${section}.xlsx`, (err) => {
      // Delete temp file after sending
      if (fs.existsSync(tempFile)) {
        fs.unlinkSync(tempFile);
      }
      if (err) {
        console.error('Error sending report:', err);
      }
    });
  } catch (error) {
    console.error('Error generating attendance report:', error);
    res.status(500).json({ 
      message: 'Failed to generate attendance report',
      error: error.message 
    });
  }
});

// Update student details
app.put('/api/students/:courseId/:section/:rollNumber', authenticateAdmin, (req, res) => {
  try {
    const { courseId, section, rollNumber } = req.params;
    const updatedData = req.body;
    
    console.log('Updating student:', { 
      courseId, 
      section, 
      rollNumber,
      updatedData 
    });

    // Validate input
    if (!updatedData.name) {
      return res.status(400).json({ message: 'Student name is required' });
    }

    // Check if course exists
    const coursePath = path.join(coursesDir, `${courseId}.xlsx`);
    console.log('Looking for course file:', coursePath);
    
    if (!fs.existsSync(coursePath)) {
      console.log('Course not found:', coursePath);
      return res.status(404).json({ message: 'Course not found' });
    }

    // Read course workbook
    const workbook = XLSX.readFile(coursePath);
    const sheetName = `Section ${section}`;
    
    if (!workbook.Sheets[sheetName]) {
      console.log('Section not found:', sheetName);
      return res.status(404).json({ message: 'Section not found' });
    }

    // Get students data
    const ws = workbook.Sheets[sheetName];
    let students = XLSX.utils.sheet_to_json(ws);

    // Find student index (check both formats of roll number)
    const studentIndex = students.findIndex(s => 
      (s.rollNumber === rollNumber || s['Roll Number'] === rollNumber)
    );
    
    if (studentIndex === -1) {
      console.log('Student not found:', rollNumber);
      return res.status(404).json({ message: 'Student not found' });
    }

    // Check if new roll number already exists (if being changed)
    if (updatedData.rollNumber && updatedData.rollNumber !== rollNumber) {
      const rollNumberExists = students.some(s => 
        (s.rollNumber === updatedData.rollNumber || s['Roll Number'] === updatedData.rollNumber) && 
        (s.rollNumber !== rollNumber && s['Roll Number'] !== rollNumber)
      );
      if (rollNumberExists) {
        return res.status(400).json({ message: 'Roll number already exists' });
      }
    }

    // Update student data
    const oldData = students[studentIndex];
    students[studentIndex] = {
      'Roll Number': updatedData.rollNumber || oldData['Roll Number'] || oldData.rollNumber,
      'Name': updatedData.name,
      'Email': updatedData.email || oldData['Email'] || oldData.email || '',
      'Phone': updatedData.phone || oldData['Phone'] || oldData.phone || '',
      'Added On': oldData['Added On'] || oldData.addedOn || new Date().toISOString()
    };

    // Convert back to worksheet with headers
    const headers = [
      {
        'Roll Number': 'Roll Number',
        'Name': 'Name',
        'Email': 'Email',
        'Phone': 'Phone',
        'Added On': 'Added On'
      }
    ];

    // Combine headers with student data
    const dataWithHeaders = [...headers, ...students];
    const newWs = XLSX.utils.json_to_sheet(dataWithHeaders);
    workbook.Sheets[sheetName] = newWs;

    // Save workbook
    XLSX.writeFile(workbook, coursePath);
    console.log('Student updated successfully:', students[studentIndex]);

    res.json({ 
      message: 'Student updated successfully',
      student: students[studentIndex]
    });
  } catch (error) {
    console.error('Error updating student:', error);
    res.status(500).json({ 
      message: 'Failed to update student',
      error: error.message 
    });
  }
});

// Update course
app.put('/api/courses/:courseId', authenticateAdmin, async (req, res) => {
  try {
    const courseId = req.params.courseId;
    const { name, sections } = req.body;
    
    console.log('Course update request:', {
      courseId,
      requestBody: req.body,
      headers: req.headers,
      user: req.user
    });

    // Validate input
    if (!name || !sections) {
      return res.status(400).json({ 
        message: 'Course name and sections are required',
        received: { name, sections }
      });
    }

    // Format file names
    const oldFileName = `${courseId.trim().toUpperCase()}.xlsx`;
    const newFileName = `${name.trim().toUpperCase()}.xlsx`;
    
    // Get file paths
    const oldFilePath = path.join(coursesDir, oldFileName);
    const newFilePath = path.join(coursesDir, newFileName);

    console.log('Processing file paths:', {
      coursesDir,
      oldFileName,
      newFileName,
      oldFilePath,
      newFilePath,
      oldExists: fs.existsSync(oldFilePath),
      dirContents: fs.existsSync(coursesDir) ? fs.readdirSync(coursesDir) : []
    });

    // Check if source file exists
    if (!fs.existsSync(oldFilePath)) {
      const dirContents = fs.readdirSync(coursesDir);
      console.log('Course file not found:', {
        searchedPath: oldFilePath,
        availableFiles: dirContents
      });
      
      return res.status(404).json({ 
        message: 'Course file not found',
        details: { 
          courseId,
          searchedFile: oldFileName,
          availableFiles: dirContents,
          searchPath: oldFilePath
        }
      });
    }

    // Read existing workbook
    console.log('Reading workbook:', oldFilePath);
    let workbook;
    try {
      workbook = XLSX.readFile(oldFilePath);
    } catch (readError) {
      console.error('Error reading workbook:', readError);
      return res.status(500).json({
        message: 'Failed to read course file',
        error: readError.message
      });
    }

    const currentSections = workbook.SheetNames.length;

    // Check if new name would conflict
    if (oldFileName.toLowerCase() !== newFileName.toLowerCase() && fs.existsSync(newFilePath)) {
      return res.status(400).json({ 
        message: 'A course with this name already exists',
        details: {
          existingFile: newFileName
        }
      });
    }

    // If reducing sections, check for students first
    if (parseInt(sections) < currentSections) {
      console.log('Attempting to reduce sections:', {
        current: currentSections,
        new: sections
      });

      // Get students from sections that will be removed
      const sectionsToCheck = [];
      for (let i = parseInt(sections) + 1; i <= currentSections; i++) {
        sectionsToCheck.push(i);
      }

      console.log('Sections to check:', sectionsToCheck);

      let hasStudents = false;
      const studentsData = [];

      for (const section of sectionsToCheck) {
        try {
          console.log(`Checking section ${section} for students...`);
          const response = await axios.get(
            `http://localhost:5000/api/courses/${courseId}/sections/${section}/students`,
            { headers: { Authorization: `Bearer ${req.user.token}` } }
          );
          
          console.log(`Section ${section} data:`, response.data);
          
          // Check if there are any students (excluding header)
          if (response.data && response.data.length > 0) {
            hasStudents = true;
            studentsData.push(...response.data.map(student => ({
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
        // Implement transfer logic
        return res.status(500).json({ message: 'Transfer logic not implemented' });
      } else {
        console.log('No students found, proceeding with section removal');
        
        // Clean up attendance data for removed sections
        const attendanceDir = path.join(__dirname, 'data', 'attendance', courseId);
        if (fs.existsSync(attendanceDir)) {
          for (let section = parseInt(sections) + 1; section <= currentSections; section++) {
            const attendanceFile = path.join(attendanceDir, `section_${section}_attendance.xlsx`);
            if (fs.existsSync(attendanceFile)) {
              try {
                fs.unlinkSync(attendanceFile);
                console.log(`Removed attendance file for section ${section}`);
              } catch (error) {
                console.error(`Error removing attendance file for section ${section}:`, error);
              }
            }
          }
        }
      }
    }

    // Create a new workbook for the updated course
    const newWorkbook = XLSX.utils.book_new();

    // Copy sections that will remain
    for (let i = 1; i <= sections; i++) {
      const sheetName = `Section ${i}`;
      if (i <= currentSections) {
        // Copy existing section
        const sheet = workbook.Sheets[sheetName];
        XLSX.utils.book_append_sheet(newWorkbook, sheet, sheetName);
      } else {
        // Add new section with headers
        const headers = [
          { 
            rollNumber: 'Roll Number',
            name: 'Name',
            email: 'Email',
            phone: 'Phone',
            addedOn: 'Added On'
          }
        ];
        const ws = XLSX.utils.json_to_sheet(headers);
        XLSX.utils.book_append_sheet(newWorkbook, ws, sheetName);
      }
    }

    try {
      // Save the new workbook
      console.log('Saving workbook:', newFilePath);
      XLSX.writeFile(newWorkbook, newFilePath);

      // If the file name changed, delete the old file
      if (oldFilePath.toLowerCase() !== newFilePath.toLowerCase() && fs.existsSync(oldFilePath)) {
        console.log('Deleting old file:', oldFilePath);
        try {
          fs.unlinkSync(oldFilePath);
        } catch (deleteError) {
          console.error('Error deleting old file:', deleteError);
          // Continue even if delete fails
        }
      }

      console.log('Course updated successfully');
      res.json({ 
        message: 'Course updated successfully',
        course: {
          name: name.trim().toUpperCase(),
          sections: sections
        }
      });
    } catch (writeError) {
      console.error('Error writing/updating files:', writeError);
      res.status(500).json({ 
        message: 'Failed to update course files',
        error: writeError.message,
        details: {
          newPath: newFilePath,
          oldPath: oldFilePath
        }
      });
    }
  } catch (error) {
    console.error('Error updating course:', error);
    res.status(500).json({ 
      message: 'Failed to update course',
      error: error.message,
      details: {
        courseId: req.params.courseId,
        coursesDir: coursesDir,
        files: fs.existsSync(coursesDir) ? fs.readdirSync(coursesDir) : []
      }
    });
  }
});

// Transfer student between sections
app.put('/api/students/transfer', authenticateAdmin, async (req, res) => {
  try {
    const { courseId, studentId, fromSection, toSection } = req.body;
    console.log('Transfer request received:', {
      courseId,
      studentId,
      fromSection,
      toSection
    });

    if (!courseId || !studentId || !fromSection || !toSection) {
      console.log('Missing required fields:', { courseId, studentId, fromSection, toSection });
      return res.status(400).json({ message: 'Missing required fields' });
    }

    const coursePath = path.join(coursesDir, `${courseId}.xlsx`);
    console.log('Course path:', coursePath);
    
    if (!fs.existsSync(coursePath)) {
      console.log('Course not found:', coursePath);
      return res.status(404).json({ message: 'Course not found' });
    }

    // Read the workbook
    const workbook = XLSX.readFile(coursePath);
    
    // Get source and target sections
    const sourceSheetName = `Section ${fromSection}`;
    const targetSheetName = `Section ${toSection}`;
    
    console.log('Looking for sheets:', { sourceSheetName, targetSheetName });
    
    const sourceSheet = workbook.Sheets[sourceSheetName];
    const targetSheet = workbook.Sheets[targetSheetName];
    
    if (!sourceSheet || !targetSheet) {
      console.log('Section not found:', { 
        sourceExists: !!sourceSheet, 
        targetExists: !!targetSheet,
        availableSheets: workbook.SheetNames 
      });
      return res.status(404).json({ message: 'Section not found' });
    }

    // Convert sheets to JSON
    const sourceStudents = XLSX.utils.sheet_to_json(sourceSheet);
    const targetStudents = XLSX.utils.sheet_to_json(targetSheet);

    console.log('Current students:', {
      sourceCount: sourceStudents.length,
      targetCount: targetStudents.length
    });

    // Find the student to transfer
    const studentIndex = sourceStudents.findIndex(s => s.rollNumber === studentId);
    if (studentIndex === -1) {
      console.log('Student not found:', { studentId, availableIds: sourceStudents.map(s => s.rollNumber) });
      return res.status(404).json({ message: 'Student not found in source section' });
    }

    // Check if roll number already exists in target section
    if (targetStudents.some(s => s.rollNumber === studentId)) {
      console.log('Student already exists in target section:', studentId);
      return res.status(400).json({ message: 'Student roll number already exists in target section' });
    }

    // Move student to target section
    const student = sourceStudents[studentIndex];
    targetStudents.push(student);
    sourceStudents.splice(studentIndex, 1);

    console.log('After transfer:', {
      sourceCount: sourceStudents.length,
      targetCount: targetStudents.length,
      transferredStudent: student
    });

    // Convert back to worksheets
    const newSourceSheet = XLSX.utils.json_to_sheet(sourceStudents);
    const newTargetSheet = XLSX.utils.json_to_sheet(targetStudents);

    // Update workbook
    workbook.Sheets[sourceSheetName] = newSourceSheet;
    workbook.Sheets[targetSheetName] = newTargetSheet;

    // Save workbook
    XLSX.writeFile(workbook, coursePath);
    console.log('Workbook saved successfully');

    res.json({ 
      message: 'Student transferred successfully',
      student: student
    });
  } catch (error) {
    console.error('Error transferring student:', error);
    res.status(500).json({ 
      message: 'Failed to transfer student',
      error: error.message 
    });
  }
});

// Delete student
app.delete('/api/students/:courseId/:section/:rollNumber', authenticateAdmin, (req, res) => {
  try {
    const { courseId, section, rollNumber } = req.params;
    console.log('Deleting student:', { courseId, section, rollNumber });

    // Check if course exists
    const coursePath = path.join(coursesDir, `${courseId}.xlsx`);
    console.log('Looking for course file:', coursePath);
    
    if (!fs.existsSync(coursePath)) {
      console.log('Course not found:', coursePath);
      return res.status(404).json({ message: 'Course not found' });
    }

    // Read course workbook
    const workbook = XLSX.readFile(coursePath);
    const sheetName = `Section ${section}`;
    
    if (!workbook.Sheets[sheetName]) {
      console.log('Section not found:', sheetName);
      return res.status(404).json({ message: 'Section not found' });
    }

    // Get students data
    const ws = workbook.Sheets[sheetName];
    let students = XLSX.utils.sheet_to_json(ws);

    // Find student index
    const studentIndex = students.findIndex(s => s.rollNumber === rollNumber);
    if (studentIndex === -1) {
      console.log('Student not found:', rollNumber);
      return res.status(404).json({ message: 'Student not found' });
    }

    // Store student data for response
    const deletedStudent = students[studentIndex];

    // Remove student
    students.splice(studentIndex, 1);
    console.log('Students after removal:', students.length);

    // Convert back to worksheet
    const newWs = XLSX.utils.json_to_sheet(students);
    workbook.Sheets[sheetName] = newWs;

    // Save workbook
    XLSX.writeFile(workbook, coursePath);
    console.log('Workbook saved successfully');

    res.json({ 
      message: 'Student removed successfully',
      student: deletedStudent,
      remainingStudents: students.length
    });
  } catch (error) {
    console.error('Error deleting student:', error);
    res.status(500).json({ 
      message: 'Failed to delete student',
      error: error.message 
    });
  }
});

// Delete course
app.delete('/api/courses/:courseId', authenticateAdmin, (req, res) => {
  try {
    const { courseId } = req.params;
    console.log('Delete course request:', { courseId });

    // Get file paths
    const coursePath = path.join(coursesDir, `${courseId}.xlsx`);
    const attendancePath = path.join(dataDir, 'attendance', courseId);

    console.log('Checking paths:', {
      coursePath,
      attendancePath,
      courseExists: fs.existsSync(coursePath),
      attendanceExists: fs.existsSync(attendancePath)
    });

    // Check if course exists
    if (!fs.existsSync(coursePath)) {
      return res.status(404).json({ 
        message: 'Course not found',
        details: { courseId, searchPath: coursePath }
      });
    }

    // Delete course file
    try {
      fs.unlinkSync(coursePath);
      console.log('Course file deleted:', coursePath);
    } catch (error) {
      console.error('Error deleting course file:', error);
      return res.status(500).json({ 
        message: 'Failed to delete course file',
        error: error.message 
      });
    }

    // Delete attendance directory if it exists
    if (fs.existsSync(attendancePath)) {
      try {
        // Delete all files in the attendance directory
        const files = fs.readdirSync(attendancePath);
        files.forEach(file => {
          fs.unlinkSync(path.join(attendancePath, file));
        });
        // Remove the directory
        fs.rmdirSync(attendancePath);
        console.log('Attendance directory deleted:', attendancePath);
      } catch (error) {
        console.error('Error deleting attendance directory:', error);
        // Continue since the course file was already deleted
      }
    }

    res.json({ 
      message: 'Course deleted successfully',
      details: {
        courseId,
        deletedFiles: [
          coursePath,
          ...(fs.existsSync(attendancePath) ? [attendancePath] : [])
        ]
      }
    });
  } catch (error) {
    console.error('Error deleting course:', error);
    res.status(500).json({ 
      message: 'Failed to delete course',
      error: error.message 
    });
  }
});

// Delete teacher
app.delete('/api/teachers/:username', authenticateAdmin, (req, res) => {
  try {
    const { username } = req.params;
    console.log('Delete teacher request:', { username });

    // Find teacher index
    const teacherIndex = teacherData.teachers.findIndex(t => t.username === username);
    if (teacherIndex === -1) {
      return res.status(404).json({ message: 'Teacher not found' });
    }

    // Remove teacher
    teacherData.teachers.splice(teacherIndex, 1);

    // Save updated teacher data
    if (!saveJsonFile(path.join(__dirname, 'data', 'teacherLogin.json'), teacherData)) {
      return res.status(500).json({ message: 'Error saving teacher data' });
    }

    res.json({ 
      message: 'Teacher removed successfully',
      username: username
    });
  } catch (error) {
    console.error('Error deleting teacher:', error);
    res.status(500).json({ 
      message: 'Failed to delete teacher',
      error: error.message 
    });
  }
});

// Delete teacher's facial data
app.delete('/api/teacher/facial-data', authenticateToken, (req, res) => {
  try {
    const username = req.user.username;
    
    // Get paths to facial data
    const facesDir = path.join(__dirname, 'data', 'faces', username);
    const classifierPath = path.join(__dirname, 'data', 'classifier.yml');
    const labelsPath = path.join(__dirname, 'data', 'user_labels.txt');

    // Delete user's face images directory if it exists
    if (fs.existsSync(facesDir)) {
      fs.rmSync(facesDir, { recursive: true, force: true });
      console.log(`Deleted facial data directory for ${username}`);
    }

    // Update or delete the user labels file
    if (fs.existsSync(labelsPath)) {
      let labels = fs.readFileSync(labelsPath, 'utf8')
        .split('\n')
        .filter(line => line.trim() !== '' && !line.startsWith(username + ','));
      
      if (labels.length > 0) {
        // Other users exist, rewrite the file without this user
        fs.writeFileSync(labelsPath, labels.join('\n') + '\n');
      } else {
        // No other users, delete the files
        fs.unlinkSync(labelsPath);
        if (fs.existsSync(classifierPath)) {
          fs.unlinkSync(classifierPath);
        }
      }
    }

    res.json({ 
      success: true, 
      message: 'Facial data deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting facial data:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to delete facial data',
      error: error.message 
    });
  }
});

// Face Registration Endpoint
app.post('/api/teacher/register-face', authenticateToken, async (req, res) => {
  try {
    const username = req.user.username;
    
    // Start the Python script for face registration
    const pythonProcess = spawn('python', [
      path.join(__dirname, '../facial_feature/dataset_trainer.py'),
      username
    ]);

    pythonProcess.stdout.on('data', (data) => {
      console.log(`Python stdout: ${data}`);
    });

    pythonProcess.stderr.on('data', (data) => {
      console.error(`Python stderr: ${data}`);
    });

    pythonProcess.on('close', (code) => {
      if (code === 0) {
        res.json({ success: true, message: 'Face registration completed successfully' });
      } else {
        res.status(500).json({ success: false, message: 'Face registration failed during training' });
      }
    });

  } catch (error) {
    console.error('Face registration error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

// Face Login Endpoint
app.post('/api/teacher/face-login', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No image provided' });
    }

    // Save the uploaded image temporarily
    const tempImagePath = req.file.path;
    
    // Start the Python script for face recognition with the image path
    const pythonProcess = spawn('python', [
      path.join(__dirname, '../facial_feature/face_recognizer.py'),
      tempImagePath
    ]);

    let recognizedUser = null;

    pythonProcess.stdout.on('data', (data) => {
      console.log(`Python stdout: ${data}`);
      const output = data.toString();
      if (output.includes('RECOGNIZED:')) {
        recognizedUser = output.split('RECOGNIZED:')[1].trim();
      }
    });

    pythonProcess.stderr.on('data', (data) => {
      console.error(`Python stderr: ${data}`);
    });

    pythonProcess.on('close', async (code) => {
      // Clean up the temporary image
      if (fs.existsSync(tempImagePath)) {
        fs.unlinkSync(tempImagePath);
      }

      if (code === 0 && recognizedUser) {
        // Get teacher data
        const teacherData = JSON.parse(fs.readFileSync(path.join(__dirname, 'data/teacherLogin.json')));
        const teacher = teacherData.teachers.find(t => t.username === recognizedUser);
        
        if (teacher) {
          const token = jwt.sign({ username: teacher.username, role: 'teacher' }, 'your-secret-key', { expiresIn: '1h' });
          res.json({ success: true, token });
        } else {
          res.status(401).json({ success: false, message: 'Teacher not found' });
        }
      } else {
        res.status(401).json({ success: false, message: 'Face recognition failed' });
      }
    });
  } catch (error) {
    console.error('Face login error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

// Student Face Registration Endpoint
app.post('/api/student/register-face', authenticateTeacherOrAdmin, async (req, res) => {
  try {
    const { rollNumber, courseId, section } = req.body;
    
    console.log('Student face registration request:', { rollNumber, courseId, section });
    
    if (!rollNumber || !courseId || !section) {
      return res.status(400).json({ success: false, message: 'Roll number, course ID, and section are required' });
    }

    // Start the Python script for student face registration
    const pythonPath = 'python';
    const scriptPath = path.join(__dirname, '../facial_feature/student_dataset_trainer.py');
    
    console.log('Spawning Python process:', pythonPath, scriptPath, rollNumber, courseId, section);
    
    const pythonProcess = spawn(pythonPath, [
      scriptPath,
      rollNumber,
      courseId,
      section
    ]);

    let stdoutData = '';
    let stderrData = '';

    pythonProcess.stdout.on('data', (data) => {
      const output = data.toString();
      stdoutData += output;
      console.log(`Python stdout: ${output}`);
    });

    pythonProcess.stderr.on('data', (data) => {
      const output = data.toString();
      stderrData += output;
      console.error(`Python stderr: ${output}`);
    });

    pythonProcess.on('error', (error) => {
      console.error('Failed to start Python process:', error);
      if (!res.headersSent) {
        res.status(500).json({ 
          success: false, 
          message: 'Failed to start face registration process. Please ensure Python is installed.',
          error: error.message
        });
      }
    });

    pythonProcess.on('close', (code) => {
      console.log(`Python process exited with code ${code}`);
      
      if (!res.headersSent) {
        if (code === 0) {
          res.json({ 
            success: true, 
            message: 'Student face registration completed successfully' 
          });
        } else {
          res.status(500).json({ 
            success: false, 
            message: 'Student face registration failed during training',
            details: stderrData || 'Check server logs for details'
          });
        }
      }
    });

  } catch (error) {
    console.error('Student face registration error:', error);
    if (!res.headersSent) {
      res.status(500).json({ 
        success: false, 
        message: 'Internal server error',
        error: error.message
      });
    }
  }
});

// Student Face Recognition Attendance Endpoint
app.post('/api/student/face-attendance', upload.single('image'), async (req, res) => {
  try {
    const { courseId, section, date } = req.body;

    console.log('Face attendance request:', { courseId, section, date, hasFile: !!req.file });

    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No image provided' });
    }

    if (!courseId || !section || !date) {
      return res.status(400).json({ success: false, message: 'Course ID, section, and date are required' });
    }

    // Save the uploaded image temporarily
    const tempImagePath = req.file.path;
    console.log('Temporary image saved at:', tempImagePath);
    
    // Start the Python script for student face recognition
    const pythonPath = 'python';
    const scriptPath = path.join(__dirname, '../facial_feature/student_face_recognizer.py');
    
    console.log('Spawning Python process for recognition:', pythonPath, scriptPath);
    
    const pythonProcess = spawn(pythonPath, [
      scriptPath,
      tempImagePath,
      courseId,
      section
    ]);

    let recognizedStudent = null;
    let stdoutData = '';
    let stderrData = '';

    pythonProcess.stdout.on('data', (data) => {
      const output = data.toString();
      stdoutData += output;
      console.log(`Python stdout: ${output}`);
      if (output.includes('RECOGNIZED:')) {
        recognizedStudent = output.split('RECOGNIZED:')[1].trim();
        console.log('Student recognized:', recognizedStudent);
      }
    });

    pythonProcess.stderr.on('data', (data) => {
      const output = data.toString();
      stderrData += output;
      console.error(`Python stderr: ${output}`);
    });

    pythonProcess.on('error', (error) => {
      console.error('Failed to start Python process:', error);
      // Clean up the temporary image
      if (fs.existsSync(tempImagePath)) {
        fs.unlinkSync(tempImagePath);
      }
      if (!res.headersSent) {
        res.status(500).json({ 
          success: false, 
          message: 'Failed to start face recognition process',
          error: error.message
        });
      }
    });

    pythonProcess.on('close', async (code) => {
      console.log(`Python process exited with code ${code}`);
      
      // Clean up the temporary image
      if (fs.existsSync(tempImagePath)) {
        fs.unlinkSync(tempImagePath);
        console.log('Temporary image deleted');
      }

      if (res.headersSent) {
        console.log('Response already sent, skipping');
        return;
      }

      if (code === 0 && recognizedStudent) {
        // Mark attendance as present for the recognized student
        try {
          const token = req.headers.authorization;
          const decoded = jwt.verify(token.split(' ')[1], 'your-secret-key');
          
          // Check if course exists
          const coursePath = path.join(coursesDir, `${courseId}.xlsx`);
          if (!fs.existsSync(coursePath)) {
            return res.status(404).json({ success: false, message: 'Course not found' });
          }

          // Get attendance file path
          const attendanceFile = getAttendanceFilePath(courseId, section);
          
          // Read existing workbook or create new one
          let workbook;
          if (fs.existsSync(attendanceFile)) {
            workbook = XLSX.readFile(attendanceFile);
          } else {
            workbook = XLSX.utils.book_new();
          }

          const attendanceSheetName = date.split('T')[0].replace(/-/g, '_');
          
          // Get existing attendance or create new sheet
          let attendance = [];
          if (workbook.Sheets[attendanceSheetName]) {
            attendance = XLSX.utils.sheet_to_json(workbook.Sheets[attendanceSheetName]);
          }

          // Remove existing record if any
          attendance = attendance.filter(record => record.studentId !== recognizedStudent);

          // Add new attendance record
          const newRecord = {
            studentId: recognizedStudent,
            status: 'present',
            timestamp: new Date().toISOString(),
            markedBy: 'Face Recognition',
            markedByUser: decoded.username
          };
          attendance.push(newRecord);

          // Sort by studentId
          attendance.sort((a, b) => a.studentId.localeCompare(b.studentId));

          // Create new worksheet and add to workbook
          const ws = XLSX.utils.json_to_sheet(attendance);
          workbook.Sheets[attendanceSheetName] = ws;
          
          if (!workbook.SheetNames.includes(attendanceSheetName)) {
            workbook.SheetNames.push(attendanceSheetName);
          }

          // Save the workbook
          XLSX.writeFile(workbook, attendanceFile);
          
          res.json({ 
            success: true, 
            message: 'Attendance marked successfully',
            studentId: recognizedStudent,
            record: newRecord
          });
        } catch (error) {
          console.error('Error marking attendance:', error);
          if (!res.headersSent) {
            res.status(500).json({ success: false, message: 'Failed to mark attendance', error: error.message });
          }
        }
      } else {
        const errorMsg = code !== 0 
          ? `Face recognition process failed with code ${code}. ${stderrData || 'Check server logs.'}`
          : 'Face recognition failed. Student not recognized.';
        console.log('Recognition failed:', errorMsg);
        res.status(401).json({ success: false, message: errorMsg });
      }
    });
  } catch (error) {
    console.error('Student face attendance error:', error);
    if (!res.headersSent) {
      res.status(500).json({ success: false, message: 'Internal server error', error: error.message });
    }
  }
});

// Delete student's facial data
app.delete('/api/student/facial-data/:courseId/:section/:rollNumber', authenticateTeacherOrAdmin, async (req, res) => {
  try {
    const { courseId, section, rollNumber } = req.params;
    
    console.log('Deleting facial data for:', { courseId, section, rollNumber });
    
    // Get paths to facial data
    const studentFaceDir = path.join(__dirname, 'data', 'student_faces', courseId, `section_${section}`, rollNumber);
    const classifierPath = path.join(__dirname, 'data', 'student_classifiers', `${courseId}_section_${section}_classifier.yml`);
    const labelsPath = path.join(__dirname, 'data', 'student_classifiers', `${courseId}_section_${section}_labels.txt`);

    // Delete student's face images directory if it exists
    if (fs.existsSync(studentFaceDir)) {
      fs.rmSync(studentFaceDir, { recursive: true, force: true });
      console.log(`Deleted facial data directory for student ${rollNumber}`);
      
      // Check if there are other students in this section
      const sectionDir = path.join(__dirname, 'data', 'student_faces', courseId, `section_${section}`);
      const remainingStudents = fs.existsSync(sectionDir) ? fs.readdirSync(sectionDir).filter(f => {
        const fullPath = path.join(sectionDir, f);
        return fs.statSync(fullPath).isDirectory();
      }) : [];

      console.log('Remaining students:', remainingStudents);

      if (remainingStudents.length === 0) {
        // No more students, delete the classifier files
        if (fs.existsSync(classifierPath)) {
          fs.unlinkSync(classifierPath);
          console.log('Deleted classifier file');
        }
        if (fs.existsSync(labelsPath)) {
          fs.unlinkSync(labelsPath);
          console.log('Deleted labels file');
        }
        res.json({ 
          success: true, 
          message: 'Student facial data deleted. No other students in section, classifier removed.'
        });
      } else {
        // Retrain classifier with remaining students
        console.log('Retraining classifier with remaining students...');
        
        // Import the training function directly instead of spawning process
        const { spawn } = require('child_process');
        
        // Create a simple Python script to retrain
        const retrainScript = `
import cv2
import os
import numpy as np

def train_student_classifier(course_id, section, server_dir):
    print("Training classifier...")
    recognizer = cv2.face.LBPHFaceRecognizer_create()
    
    data_dir = os.path.join(server_dir, 'data', 'student_faces', course_id, f'section_{section}')
    
    faces = []
    labels = []
    student_label = {}
    current_label = 0
    
    for roll_number in os.listdir(data_dir):
        student_path = os.path.join(data_dir, roll_number)
        if os.path.isdir(student_path):
            student_label[roll_number] = current_label
            for filename in os.listdir(student_path):
                if filename.endswith(".jpg"):
                    image_path = os.path.join(student_path, filename)
                    face_img = cv2.imread(image_path, cv2.IMREAD_GRAYSCALE)
                    if face_img is not None:
                        faces.append(face_img)
                        labels.append(current_label)
            current_label += 1
    
    if not faces:
        print("No face images found")
        return False
    
    recognizer.train(faces, np.array(labels))
    
    classifier_dir = os.path.join(server_dir, 'data', 'student_classifiers')
    classifier_path = os.path.join(classifier_dir, f'{course_id}_section_{section}_classifier.yml')
    recognizer.save(classifier_path)
    
    label_path = os.path.join(classifier_dir, f'{course_id}_section_{section}_labels.txt')
    with open(label_path, 'w') as f:
        for roll_number, label in student_label.items():
            f.write(f"{roll_number},{label}\\n")
    
    print("Training completed")
    return True

if __name__ == "__main__":
    import sys
    if len(sys.argv) > 3:
        course_id = sys.argv[1]
        section = sys.argv[2]
        server_dir = sys.argv[3]
        train_student_classifier(course_id, section, server_dir)
`;
        
        // Write temporary retrain script
        const tempScriptPath = path.join(__dirname, '../facial_feature/temp_retrain.py');
        fs.writeFileSync(tempScriptPath, retrainScript);
        
        const pythonProcess = spawn('python', [
          tempScriptPath,
          courseId,
          section,
          path.join(__dirname)
        ]);

        pythonProcess.stdout.on('data', (data) => {
          console.log(`Python stdout: ${data}`);
        });

        pythonProcess.stderr.on('data', (data) => {
          console.error(`Python stderr: ${data}`);
        });

        pythonProcess.on('close', (code) => {
          // Clean up temp script
          if (fs.existsSync(tempScriptPath)) {
            fs.unlinkSync(tempScriptPath);
          }
          
          if (code === 0) {
            res.json({ 
              success: true, 
              message: 'Student facial data deleted and classifier retrained successfully'
            });
          } else {
            res.json({ 
              success: true, 
              message: 'Student facial data deleted but classifier retraining failed. You may need to re-register other students.'
            });
          }
        });
      }
    } else {
      console.log('No facial data found for student');
      res.json({ 
        success: true, 
        message: 'No facial data found for this student'
      });
    }
  } catch (error) {
    console.error('Error deleting student facial data:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to delete student facial data',
      error: error.message 
    });
  }
});

// Assign subject to teacher
app.post('/api/subject-assignments', authenticateAdmin, (req, res) => {
  try {
    const { teacherUsername, courseId } = req.body;

    if (!teacherUsername || !courseId) {
      return res.status(400).json({ message: 'Teacher username and course ID are required' });
    }

    // Check if teacher exists
    const teacher = teacherData.teachers.find(t => t.username === teacherUsername);
    if (!teacher) {
      return res.status(404).json({ message: 'Teacher not found' });
    }

    // Check if course exists
    const coursePath = path.join(coursesDir, `${courseId}.xlsx`);
    if (!fs.existsSync(coursePath)) {
      return res.status(404).json({ message: 'Course not found' });
    }

    // Check if assignment already exists
    const existingAssignment = subjectAssignments.assignments.find(
      a => a.teacherUsername === teacherUsername && a.courseId === courseId
    );

    if (existingAssignment) {
      return res.status(400).json({ message: 'Teacher is already assigned to this course' });
    }

    // Add new assignment
    subjectAssignments.assignments.push({
      teacherUsername,
      courseId,
      assignedAt: new Date().toISOString()
    });

    // Save assignments
    if (!saveJsonFile(path.join(__dirname, 'data', 'subject_assignments.json'), subjectAssignments)) {
      return res.status(500).json({ message: 'Error saving subject assignments' });
    }

    res.json({ 
      message: 'Subject assigned successfully',
      assignment: {
        teacherUsername,
        courseId
      }
    });
  } catch (error) {
    console.error('Error assigning subject:', error);
    res.status(500).json({ message: 'Failed to assign subject' });
  }
});

// Get subject assignments
app.get('/api/subject-assignments', authenticateTeacherOrAdmin, (req, res) => {
  try {
    // If admin, return all assignments
    if (req.user.role === 'admin') {
      res.json(subjectAssignments.assignments);
    } else {
      // If teacher, return only their assignments
      const teacherAssignments = subjectAssignments.assignments.filter(
        a => a.teacherUsername === req.user.username
      );
      res.json(teacherAssignments);
    }
  } catch (error) {
    console.error('Error fetching subject assignments:', error);
    res.status(500).json({ message: 'Failed to fetch subject assignments' });
  }
});

// Remove subject assignment
app.delete('/api/subject-assignments/:teacherUsername/:courseId', authenticateAdmin, (req, res) => {
  try {
    const { teacherUsername, courseId } = req.params;

    // Find assignment index
    const assignmentIndex = subjectAssignments.assignments.findIndex(
      a => a.teacherUsername === teacherUsername && a.courseId === courseId
    );

    if (assignmentIndex === -1) {
      return res.status(404).json({ message: 'Assignment not found' });
    }

    // Remove assignment
    subjectAssignments.assignments.splice(assignmentIndex, 1);

    // Save assignments
    if (!saveJsonFile(path.join(__dirname, 'data', 'subject_assignments.json'), subjectAssignments)) {
      return res.status(500).json({ message: 'Error saving subject assignments' });
    }

    res.json({ message: 'Subject assignment removed successfully' });
  } catch (error) {
    console.error('Error removing subject assignment:', error);
    res.status(500).json({ message: 'Failed to remove subject assignment' });
  }
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
}); 