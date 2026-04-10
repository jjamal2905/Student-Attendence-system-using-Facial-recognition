const XLSX = require('xlsx');
const path = require('path');
const fs = require('fs');

const getAttendanceWorkbook = (courseId, section) => {
  // Create attendance directory if it doesn't exist
  const attendanceDir = path.join(__dirname, '..', 'data', 'attendance', courseId);
  if (!fs.existsSync(attendanceDir)) {
    fs.mkdirSync(attendanceDir, { recursive: true });
  }

  // Get or create attendance file for the section
  const filePath = path.join(attendanceDir, `section_${section}.xlsx`);
  let workbook;

  if (fs.existsSync(filePath)) {
    workbook = XLSX.readFile(filePath);
  } else {
    workbook = XLSX.utils.book_new();
  }

  return { workbook, filePath };
};

const formatDateForSheet = (dateString) => {
  // Convert date string to a consistent format for sheet names
  const date = new Date(dateString);
  return date.toISOString().split('T')[0];
};

module.exports = {
  getAttendanceWorkbook,
  formatDateForSheet
}; 