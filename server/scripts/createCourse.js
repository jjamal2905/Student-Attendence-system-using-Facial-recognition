const XLSX = require('xlsx');
const path = require('path');
const fs = require('fs');

// Create a new workbook
const workbook = XLSX.utils.book_new();

// Create 3 sections
for (let section = 1; section <= 3; section++) {
    // Create worksheet for each section
    const ws = XLSX.utils.json_to_sheet([
        {
            'Roll Number': 'Roll Number',
            'Name': 'Name',
            'Email': 'Email',
            'Phone': 'Phone'
        }
    ]);

    // Add the worksheet to the workbook
    XLSX.utils.book_append_sheet(workbook, ws, `Section ${section}`);
}

// Ensure the courses directory exists
const coursesDir = path.join(__dirname, '..', 'data', 'courses');
if (!fs.existsSync(coursesDir)) {
    fs.mkdirSync(coursesDir, { recursive: true });
}

// Save the workbook
const filePath = path.join(coursesDir, 'BCA.xlsx');
XLSX.writeFile(workbook, filePath);

console.log(`Created BCA course file at: ${filePath}`); 