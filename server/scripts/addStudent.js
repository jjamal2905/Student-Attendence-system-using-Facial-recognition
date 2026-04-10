const XLSX = require('xlsx');
const path = require('path');
const fs = require('fs');

// Path to the BCA course file
const coursePath = path.join(__dirname, '..', 'data', 'courses', 'BCA.xlsx');

// Check if the file exists
if (!fs.existsSync(coursePath)) {
    console.error('BCA course file not found. Please run createCourse.js first.');
    process.exit(1);
}

// Read the workbook
const workbook = XLSX.readFile(coursePath);

// Get section 3 worksheet
const sheetName = 'Section 3';
const ws = workbook.Sheets[sheetName];

if (!ws) {
    console.error('Section 3 not found in the workbook');
    process.exit(1);
}

// Convert worksheet to JSON to manipulate data
const students = XLSX.utils.sheet_to_json(ws);

// Add new student
const newStudent = {
    'Roll Number': '21033365',
    'Name': 'New Student',
    'Email': 'student@example.com',
    'Phone': '1234567890'
};

// Check if student already exists
if (students.some(s => s['Roll Number'] === newStudent['Roll Number'])) {
    console.log('Student with this roll number already exists');
    process.exit(0);
}

// Add the new student
students.push(newStudent);

// Convert back to worksheet
const newWs = XLSX.utils.json_to_sheet(students);
workbook.Sheets[sheetName] = newWs;

// Save the workbook
XLSX.writeFile(workbook, coursePath);

console.log('Student added successfully to Section 3'); 