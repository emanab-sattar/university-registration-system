
let db = null;   // Holds the active SQLite database in memory
let SQL = null;  // Holds the sql.js library once loaded

//start the sql.js WebAssembly engine as soon as the script runs
async function startSqlEngine() {
  if (SQL) {
    return SQL;
  }

  try {
    SQL = await initSqlJs({
      locateFile: function (fileName) {
        return "https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.2/" + fileName;
      }
    });
    return SQL;
  } catch (error) {
    console.log("Could not load sql.js:", error);
    return null;
  }
}

startSqlEngine();

//load the database 
function openFilePicker() {
  document.getElementById("fileInput").click();
}

//load sample database from database.sql 
async function loadSampleDb() {
  let loadAlert = document.getElementById("alertLoad");
  if (loadAlert) {
    loadAlert.className = "alert alert-info show";
    loadAlert.textContent = "Loading SQLite engine and sample database...";
  }

  let engine = await startSqlEngine();
  if (!engine) {
    showMessage("alertLoad", "Could not start the SQLite engine. Please check your internet connection.", "error");
    return;}

  let sqlText = "";
  try {
    if (window.location.protocol !== "file:") {
      let response = await fetch("database.sql");
      if (response.ok) {
        sqlText = await response.text();}
    }
  } catch (error) {
    sqlText = "";
  }

  //use the backup SQL copy and load it
  if (!sqlText) {
    sqlText = getSampleSqlText();
  }

  try {
    db = new SQL.Database();
    db.run(sqlText);
    showDbLoaded("university.db");
    showPanel("dashboard");
  } catch (error) {
    showMessage("alertLoad", "Could not load sample database: " + error.message, "error");}
}

//save the current .db file to allow download
function saveDbFile() {
  if (!db) {
    return;
  }

  let fileBytes = db.export();
  let fileBlob = new Blob([fileBytes], { type: "application/x-sqlite3" });
  let downloadUrl = URL.createObjectURL(fileBlob);

  let link = document.createElement("a");
  link.href = downloadUrl;
  link.download = "university.db";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(function () {
    URL.revokeObjectURL(downloadUrl);
  }, 1000);
}

//uplaoding a .db file 
let fileInput = document.getElementById("fileInput");
fileInput.addEventListener("change", function (event) {
  let file = event.target.files[0];
  if (!file) {
    return;
  }

  let reader = new FileReader();
  reader.onload = async function (e) {
    try {
      let engine = await startSqlEngine();
      if (!engine) {
        showMessage("alertLoad", "SQLite engine failed to load. Please refresh and try again.", "error");
        return;
      }

      let bytes = new Uint8Array(e.target.result);
      db = new SQL.Database(bytes);

      //make sure the foriegn keys are on in SQLite
      db.run("PRAGMA foreign_keys = ON;");

      addWaitlistAndTriggersIfMissing();

      showDbLoaded(file.name);
      showPanel("dashboard");
    } catch (error) {
      showMessage("alertLoad", "Could not read database file: " + error.message, "error");
    }
  };

  reader.readAsArrayBuffer(file);
});

//make sure the drag-and-drop works with the .db files
let uploadZone = document.getElementById("uploadZone");
if (uploadZone) {
  uploadZone.addEventListener("dragover", function (event) {
    event.preventDefault();
    uploadZone.classList.add("drag");
  });

  uploadZone.addEventListener("dragleave", function () {
    uploadZone.classList.remove("drag");
  });

  uploadZone.addEventListener("drop", function (event) {
    event.preventDefault();
    uploadZone.classList.remove("drag");

    let droppedFile = event.dataTransfer.files[0];
    if (droppedFile) {
      fileInput.files = event.dataTransfer.files;
      fileInput.dispatchEvent(new Event("change"));}
  });
}

//update the status button to show that the .db was uploaded sucessfully and enable the download button
function showDbLoaded(fileName) {
  document.getElementById("statusDot").classList.add("live");
  document.getElementById("statusText").textContent = fileName;
  document.getElementById("saveDbBtn").disabled = false;
  document.getElementById("headerSaveBtn").disabled = false;
}

//show the page for the selected panel
function showPanel(panelName) {
  // Hide all pages
  let allPanels = document.querySelectorAll(".panel");
  for (let i = 0; i < allPanels.length; i++) {
    allPanels[i].classList.remove("active");
  } 

  let allNavButtons = document.querySelectorAll(".nav-btn");
  for (let i = 0; i < allNavButtons.length; i++) {
    allNavButtons[i].classList.remove("active");
  }

  //show the chosen panel & make it active
  let selectedPanel = document.getElementById("panel-" + panelName);
  if (selectedPanel) {
    selectedPanel.classList.add("active");
  }

  let selectedNav = document.getElementById("nav-" + panelName);
  if (selectedNav) {
    selectedNav.classList.add("active");
  }

  //send the user back to LoadDatabase 
  if (!db && panelName !== "load") {
    showPanel("load");
    return;
  }

  //load tables and dropdowns for the selected panels
  if (panelName === "dashboard") {
    loadDashboard();
  } else if (panelName === "students") {
    loadTable("studentsTable", "SELECT * FROM Student");
    loadStudentDropdowns();
  } else if (panelName === "enrollment") {
    loadEnrollmentsTable();
    loadEnrollmentDropdowns();
  } else if (panelName === "courses") {
    loadTable("coursesTable", "SELECT * FROM Course");
    loadCourseDropdowns();
  } else if (panelName === "instructors") {
    loadTable("instructorsTable", "SELECT * FROM Instructor");
    loadInstructorDropdowns();
  } else if (panelName === "sections") {
    loadSectionsTable();
    loadSectionDropdowns();
  } else if (panelName === "departments") {
    loadTable("departmentsTable", "SELECT * FROM Department");
    loadDepartmentDropdowns();
  } else if (panelName === "waitlist") {
    loadWaitlistPage();
  } else if (panelName === "advisor") {
    loadAdvisorDropdowns();
    loadAdvisorView();
  } else if (panelName === "simulator") {
    loadSimulatorDropdowns();
    loadSimulatorView();
  } else if (panelName === "planner") {
    loadPlannerPage();
  }
}

//switch b/w  View All/Add/Update/Delete tabs 
function switchTab(sectionName, tabName, clickedButton) {
  let tabs = document.querySelectorAll("#panel-" + sectionName + " .tab");
  for (let i = 0; i < tabs.length; i++) {
    tabs[i].classList.remove("active");
  }

  let tabContents = document.querySelectorAll("#panel-" + sectionName + " .tab-content");
  for (let i = 0; i < tabContents.length; i++) {
    tabContents[i].classList.remove("active");
  }

  if (clickedButton) {
    clickedButton.classList.add("active");
  } else if (tabName === "view" && tabs.length > 0) {
    tabs[0].classList.add("active");
  }

  let activeContent = document.getElementById(sectionName + "-" + tabName);
  if (activeContent) {
    activeContent.classList.add("active");
  }

  //refresh the table whenever View All is selected
  if (tabName === "view") {
    if (sectionName === "students") loadTable("studentsTable", "SELECT * FROM Student");
    if (sectionName === "enrollment") loadEnrollmentsTable();
    if (sectionName === "courses") loadTable("coursesTable", "SELECT * FROM Course");
    if (sectionName === "instructors") loadTable("instructorsTable", "SELECT * FROM Instructor");
    if (sectionName === "sections") loadSectionsTable();
    if (sectionName === "departments") loadTable("departmentsTable", "SELECT * FROM Department");
  }
}

//show or hide the "How this works?" help box on click
function toggleHelp(boxId) {
  let helpBox = document.getElementById(boxId);
  if (helpBox) {
    helpBox.classList.toggle("show");
  }
}

//convert the results of the SQL query into an HTML <table>
function makeHtmlTable(results) {
  if (!results || results.length === 0 || results[0].values.length === 0) {
    return '<div class="empty-state"><p>No records found</p></div>';
  }

  //assign the number of rows and columns
  let columns = results[0].columns;
  let rows = results[0].values;

  let html = '<div class="table-wrap"><table><thead><tr>';
  for (let i = 0; i < columns.length; i++) {
    html += "<th>" + columns[i] + "</th>";
  }
  html += "</tr></thead><tbody>";

  for (let r = 0; r < rows.length; r++) {
    html += "<tr>";
    for (let c = 0; c < rows[r].length; c++) {
      let value = rows[r][c];
      let columnName = columns[c].toLowerCase();

      if (value === null) {
        html += '<td><span class="null-val">NULL</span></td>';
      } else if (columnName === "grade") {
        let badgeClass = "badge-f";
        if (value === "A") {
          badgeClass = "badge-a";} 
          else if (value.startsWith("B")) {
          badgeClass = "badge-b";} 
          else if (value.startsWith("C") || value === "D") {
          badgeClass = "badge-c"; }
        html += '<td><span class="badge ' + badgeClass + '">' + value + "</span></td>";
      } else if (columnName === "status") {
        let statusClass = "badge-closed";
        if (value === "OPEN") {
          statusClass = "badge-open";}
        html += '<td><span class="badge ' + statusClass + '">' + value + "</span></td>";
      } else if (columnName === "eligibility") {
        let eligClass = "badge-closed";
        if (value.startsWith("Ready")) {
          eligClass = "badge-open"; }
        html += '<td><span class="badge ' + eligClass + '">' + value + "</span></td>";
      } else {
        html += "<td>" + value + "</td>";}
    }
    html += "</tr>";
  }

  html += "</tbody></table></div>";
  return html;
}

//run a SELECT query and show the table inside a div
function loadTable(boxId, sqlQuery) {
  let box = document.getElementById(boxId);
  if (!box) {
    return;
  }

  try {
    let result = db.exec(sqlQuery);
    box.innerHTML = makeHtmlTable(result);
  } catch (error) {
    box.innerHTML = '<div class="alert alert-error show">' + error.message + "</div>";
  }
}

//helper to run a SELECT query and safely get the rows array (or [] if empty)
function getRows(sqlQuery, params) {
  let result = null;
  if (params) {
    result = db.exec(sqlQuery, params);
  } else {
    result = db.exec(sqlQuery);
  }

  if (result.length > 0) {
    return result[0].values;
  }
  return [];
}

//print the correct message for success, error, or info message box for 5 seconds
function showMessage(alertId, message, type) {
  let box = document.getElementById(alertId);
  if (!box) {
    return;
  }

  box.className = "alert alert-" + type + " show";
  box.textContent = message;

  setTimeout(function () {
    box.classList.remove("show");}, 5000);
}

//check if two day strings (for example "Mon/Wed" and "Mon/Fri") share at least one day
function daysOverlap(daysA, daysB) {
  if (!daysA || !daysB) {
    return false;
  }

  let listA = daysA.split("/");
  let listB = daysB.split("/");

  for (let i = 0; i < listA.length; i++) {
    let dayA = listA[i].trim();
    for (let j = 0; j < listB.length; j++) {
      if (dayA === listB[j].trim()) {
        return true;}
    }
  }
  return false;}

//convert time like "14:30" into minutes from midnight (870)
function parseTimeToMinutes(timeText) {
  let parts = timeText.trim().split(":");
  if (parts.length !== 2) {
    return -1;
  }
  let hours = parseInt(parts[0], 10);
  let minutes = parseInt(parts[1], 10);
  if (isNaN(hours) || isNaN(minutes)) {
    return -1;
  }
  return hours * 60 + minutes;
}

//check if two time slots (for example "13:00 - 14:30" and "14:00 - 15:30") overlap
function timesOverlap(slotA, slotB) {
  if (!slotA || !slotB) {
    return false;
  }

  let rangeA = slotA.split("-");
  let rangeB = slotB.split("-");
  if (rangeA.length !== 2 || rangeB.length !== 2) {
    return slotA.trim() === slotB.trim();
  }

  let startA = parseTimeToMinutes(rangeA[0]);
  let endA = parseTimeToMinutes(rangeA[1]);
  let startB = parseTimeToMinutes(rangeB[0]);
  let endB = parseTimeToMinutes(rangeB[1]);

  if (startA < 0 || endA < 0 || startB < 0 || endB < 0) {
    return slotA.trim() === slotB.trim();
  }

  return startA < endB && startB < endA;
}

//return true when two class schedules overlap on both a day and a time range
function schedulesOverlap(daysA, slotA, daysB, slotB) {
  return daysOverlap(daysA, daysB) && timesOverlap(slotA, slotB);
}

function countRows(tableName) {
  let result = db.exec("SELECT COUNT(*) FROM " + tableName);
  if (result.length === 0) {
    return 0;
  }
  return result[0].values[0][0];
}

function loadDashboard() {

  let cards = [
    { label: "Students", count: countRows("Student") },
    { label: "Courses", count: countRows("Course") },
    { label: "Enrollments", count: countRows("Enrollment") },
    { label: "Instructors", count: countRows("Instructor") },
    { label: "Sections", count: countRows("Section") },
    { label: "Departments", count: countRows("Department") }
  ];

  let cardsHtml = "";
  for (let i = 0; i < cards.length; i++) {
    cardsHtml += '<div class="stat-card">';
    cardsHtml += '<div class="stat-label">' + cards[i].label + "</div>";
    cardsHtml += '<div class="stat-value">' + cards[i].count + "</div>";
    cardsHtml += "</div>";
  }
  document.getElementById("statsGrid").innerHTML = cardsHtml;

  let recentSql =
    "SELECT e.enrollment_id, s.first_name || ' ' || s.last_name AS student, c.course_name, e.grade, sec.semester, sec.year " +
    "FROM Enrollment e " +
    "JOIN Student s ON s.student_id = e.student_id " +
    "JOIN Section sec ON sec.section_id = e.section_id " +
    "JOIN Course c ON c.course_id = sec.course_id";
  document.getElementById("recentEnrollments").innerHTML = makeHtmlTable(db.exec(recentSql));

  let topSql =
    "SELECT student_id, first_name || ' ' || last_name AS name, dept_id, gpa " +
    "FROM Student WHERE gpa IS NOT NULL ORDER BY gpa DESC LIMIT 5";
  document.getElementById("topStudents").innerHTML = makeHtmlTable(db.exec(topSql));
}

function loadEnrollmentsTable() {
  loadTable("enrollmentTable", "SELECT enrollment_id, grade, section_id, student_id FROM Enrollment");
}

function loadSectionsTable() {
  let sql =
    "SELECT sec.section_id, c.course_name, i.first_name || ' ' || i.last_name AS instructor, " +
    "sec.semester, sec.year, sec.days, sec.time_slot, sec.room_number, sec.class_capacity " +
    "FROM Section sec " +
    "JOIN Course c ON c.course_id = sec.course_id " +
    "LEFT JOIN Instructor i ON i.instructor_id = sec.instructor_id";
  loadTable("sectionsTable", sql);
}

//calculate the number for the the next ID (for example: STU101 -> STU102, ENR09 -> ENR10)
function makeNextId(prefix, tableName, idColumn, numberLength) {
  let rows = getRows("SELECT " + idColumn + " FROM " + tableName);

  //keep count of the highest id number
  let highest = 0;

  for (let i = 0; i < rows.length; i++) {
    let idText = String(rows[i][0]);
    let numPart = parseInt(idText.replace(prefix, ""), 10);
    if (!isNaN(numPart) && numPart > highest) {
      highest = numPart;
    }
  }

  let nextNumber = String(highest + 1);
  while (nextNumber.length < numberLength) {
    nextNumber = "0" + nextNumber;}
  return prefix + nextNumber;
}

//add[value, label] options inside a <select> dropdown
function fillDropdown(dropdownId, rows, firstOptionText) {
  let dropdown = document.getElementById(dropdownId);
  if (!dropdown) {
    return;
  }

  let html = "";
  if (firstOptionText) {
    html += '<option value="">' + firstOptionText + "</option>";
  }
  for (let i = 0; i < rows.length; i++) {
    html += '<option value="' + rows[i][0] + '">' + rows[i][1] + "</option>";
  }
  dropdown.innerHTML = html;
}

function getAllDepartments() {
  return getRows("SELECT dept_id, dept_name FROM Department ORDER BY dept_name");
}

function loadStudentDropdowns() {
  let depts = getAllDepartments();
  fillDropdown("s_dept", depts, null);
  fillDropdown("upd_s_dept", depts, null);

  let students = getRows("SELECT student_id, student_id || ' - ' || first_name || ' ' || last_name FROM Student ORDER BY last_name");
  fillDropdown("upd_student_id", students, "Select student");
  fillDropdown("del_student_id", students, "Select student");
}

function loadInstructorDropdowns() {
  let depts = getAllDepartments();
  fillDropdown("i_dept", depts, null);
  fillDropdown("upd_i_dept", depts, null);

  let instructors = getRows("SELECT instructor_id, first_name || ' ' || last_name FROM Instructor ORDER BY last_name");
  fillDropdown("upd_instructor_id", instructors, "Select instructor");
  fillDropdown("del_instructor_id", instructors, "Select instructor");
}

function loadCourseDropdowns() {
  let depts = getAllDepartments();
  fillDropdown("c_dept", depts, null);
  fillDropdown("upd_c_dept", depts, null);

  let courses = getRows("SELECT course_id, course_id || ' - ' || course_name FROM Course ORDER BY course_id");
  fillDropdown("c_prereq", courses, "None");
  fillDropdown("upd_c_prereq", courses, "None");
  fillDropdown("upd_course_id", courses, "Select course");
  fillDropdown("del_course_id", courses, "Select course");
}

function loadSectionDropdowns() {
  let courses = getRows("SELECT course_id, course_id || ' - ' || course_name FROM Course ORDER BY course_id");
  fillDropdown("sec_course", courses, "Select course");
  fillDropdown("upd_sec_course", courses, "Select course");

  let instructors = getRows(
    "SELECT i.instructor_id, i.first_name || ' ' || i.last_name || ' (' || COALESCE(d.dept_name, 'No Dept') || ')' " +
    "FROM Instructor i LEFT JOIN Department d ON d.dept_id = i.dept_id ORDER BY i.last_name"
  );
  fillDropdown("sec_instructor", instructors, "Select instructor");
  fillDropdown("upd_sec_instructor", instructors, "Select instructor");

  let sections = getRows(
    "SELECT sec.section_id, sec.section_id || ' - ' || c.course_name || ' (' || sec.semester || ' ' || sec.year || ')' " +
    "FROM Section sec JOIN Course c ON c.course_id = sec.course_id ORDER BY sec.section_id"
  );
  fillDropdown("upd_section_id", sections, "Select section");
  fillDropdown("del_section_id", sections, "Select section");
}

function loadEnrollmentDropdowns() {
  let students = getRows("SELECT student_id, student_id FROM Student ORDER BY student_id");
  fillDropdown("e_student", students, "Select student_id");

  let sections = getRows("SELECT section_id, section_id FROM Section ORDER BY section_id");
  fillDropdown("e_section", sections, "Select section_id");

  let enrollments = getRows("SELECT enrollment_id, enrollment_id FROM Enrollment ORDER BY enrollment_id");
  fillDropdown("upd_enr_id", enrollments, "Select enrollment_id");
  fillDropdown("del_enr_id", enrollments, "Select enrollment_id");
}

function loadDepartmentDropdowns() {
  let depts = getAllDepartments();
  fillDropdown("upd_dept_id", depts, "Select department");
  fillDropdown("del_dept_id", depts, "Select department");
}

//insert a student
function insertStudent() {
  let studentId = makeNextId("STU", "Student", "student_id", 3);
  let firstName = document.getElementById("s_fname").value.trim();
  let lastName = document.getElementById("s_lname").value.trim();
  let deptId = document.getElementById("s_dept").value;
  let gpaInput = document.getElementById("s_gpa").value;

  if (!firstName || !lastName || !deptId) {
    showMessage("alertStudents", "Please fill in all required fields.", "error");
    return;
  }

  let email = studentId + "@students.adu.ac.ae";
  let gpaValue = null;
  if (gpaInput !== "") {
    gpaValue = Number(gpaInput);
  }

  try {
    db.run("INSERT INTO Student VALUES (?,?,?,?,?,?)", [studentId, firstName, lastName, email, deptId, gpaValue]);
    showMessage("alertStudents", "Student added! ID: " + studentId + " (Email: " + email + ")", "success");
    loadTable("studentsTable", "SELECT * FROM Student");
    loadStudentDropdowns();
    loadEnrollmentDropdowns();
    switchTab("students", "view");
  } catch (error) {
    showMessage("alertStudents", error.message, "error");
  }
}

function fillStudentUpdate() {
  let studentId = document.getElementById("upd_student_id").value;
  if (!studentId) {
    return;
  }

  let rows = getRows("SELECT first_name, last_name, dept_id, gpa FROM Student WHERE student_id = ?", [studentId]);
  if (rows.length > 0) {
    let row = rows[0];
    document.getElementById("upd_s_fname").value = row[0] || "";
    document.getElementById("upd_s_lname").value = row[1] || "";
    document.getElementById("upd_s_dept").value = row[2] || "";
    if (row[3] === null) {
      document.getElementById("upd_s_gpa").value = "";
    } else {
      document.getElementById("upd_s_gpa").value = row[3];
    }
  }
}

function updateStudent() {
  let studentId = document.getElementById("upd_student_id").value;
  let firstName = document.getElementById("upd_s_fname").value.trim();
  let lastName = document.getElementById("upd_s_lname").value.trim();
  let deptId = document.getElementById("upd_s_dept").value;
  let gpaInput = document.getElementById("upd_s_gpa").value;

  if (!studentId) {
    showMessage("alertStudents", "Select a student to update.", "error");
    return;
  }
  if (!firstName || !lastName || !deptId) {
    showMessage("alertStudents", "Required fields cannot be blank.", "error");
    return;
  }

  let gpaValue = null;
  if (gpaInput !== "") {
    gpaValue = Number(gpaInput);
  }

  try {
    db.run(
      "UPDATE Student SET first_name = ?, last_name = ?, dept_id = ?, gpa = ? WHERE student_id = ?",
      [firstName, lastName, deptId, gpaValue, studentId]
    );
    showMessage("alertStudents", "Student profile updated successfully.", "success");
    loadTable("studentsTable", "SELECT * FROM Student");
    loadStudentDropdowns();
    loadEnrollmentDropdowns();
  } catch (error) {
    showMessage("alertStudents", error.message, "error");
  }
}

function deleteStudent() {
  let studentId = document.getElementById("del_student_id").value;
  if (!studentId) {
    showMessage("alertStudents", "Select a student to delete.", "error");
    return;
  }

  try {
    db.run("DELETE FROM Student WHERE student_id = ?", [studentId]);
    showMessage("alertStudents", "Student " + studentId + " deleted.", "success");
    loadTable("studentsTable", "SELECT * FROM Student");
    loadStudentDropdowns();
    loadEnrollmentDropdowns();
  } catch (error) {
    showMessage("alertStudents", error.message, "error");
  }
}

function insertInstructor() {
  let instructorId = makeNextId("INS", "Instructor", "instructor_id", 2);
  let firstName = document.getElementById("i_fname").value.trim();
  let lastName = document.getElementById("i_lname").value.trim();
  let email = document.getElementById("i_email").value.trim();
  let deptId = document.getElementById("i_dept").value;

  if (!firstName || !lastName || !email || !deptId) {
    showMessage("alertInstructors", "Please fill in all required fields.", "error");
    return;
  }

  try {
    db.run("INSERT INTO Instructor VALUES (?,?,?,?,?)", [instructorId, firstName, lastName, email, deptId]);
    showMessage("alertInstructors", "Instructor " + firstName + " " + lastName + " added with ID " + instructorId + "!", "success");
    loadTable("instructorsTable", "SELECT * FROM Instructor");
    loadInstructorDropdowns();
    loadSectionDropdowns();
    switchTab("instructors", "view");
  } catch (error) {
    showMessage("alertInstructors", error.message, "error");
  }
}

function fillInstructorUpdate() {
  let instructorId = document.getElementById("upd_instructor_id").value;
  if (!instructorId) {
    return;
  }

  let rows = getRows("SELECT first_name, last_name, email, dept_id FROM Instructor WHERE instructor_id = ?", [instructorId]);
  if (rows.length > 0) {
    let row = rows[0];
    document.getElementById("upd_i_fname").value = row[0] || "";
    document.getElementById("upd_i_lname").value = row[1] || "";
    document.getElementById("upd_i_email").value = row[2] || "";
    document.getElementById("upd_i_dept").value = row[3] || "";
  }
}

function updateInstructor() {
  let instructorId = document.getElementById("upd_instructor_id").value;
  let firstName = document.getElementById("upd_i_fname").value.trim();
  let lastName = document.getElementById("upd_i_lname").value.trim();
  let email = document.getElementById("upd_i_email").value.trim();
  let deptId = document.getElementById("upd_i_dept").value;

  if (!instructorId) {
    showMessage("alertInstructors", "Select an instructor to update.", "error");
    return;
  }
  if (!firstName || !lastName || !email || !deptId) {
    showMessage("alertInstructors", "Fields cannot be blank.", "error");
    return;
  }

  try {
    db.run(
      "UPDATE Instructor SET first_name = ?, last_name = ?, email = ?, dept_id = ? WHERE instructor_id = ?",
      [firstName, lastName, email, deptId, instructorId]
    );
    showMessage("alertInstructors", "Instructor profile updated successfully.", "success");
    loadTable("instructorsTable", "SELECT * FROM Instructor");
    loadInstructorDropdowns();
    loadSectionDropdowns();
  } catch (error) {
    showMessage("alertInstructors", error.message, "error");
  }
}

function deleteInstructor() {
  let instructorId = document.getElementById("del_instructor_id").value;
  if (!instructorId) {
    showMessage("alertInstructors", "Select an instructor to delete.", "error");
    return;
  }

  try {
    db.run("DELETE FROM Instructor WHERE instructor_id = ?", [instructorId]);
    showMessage("alertInstructors", "Instructor " + instructorId + " deleted.", "success");
    loadTable("instructorsTable", "SELECT * FROM Instructor");
    loadInstructorDropdowns();
    loadSectionDropdowns();
  } catch (error) {
    showMessage("alertInstructors", error.message, "error");
  }
}

function insertSection() {
  let sectionId = makeNextId("SEC", "Section", "section_id", 2);
  let semester = document.getElementById("sec_semester").value;
  let year = document.getElementById("sec_year").value;
  let days = document.getElementById("sec_days").value;
  let timeSlot = document.getElementById("sec_timeslot").value;
  let capacity = document.getElementById("sec_capacity").value;
  let room = document.getElementById("sec_room").value.trim();
  let courseId = document.getElementById("sec_course").value;
  let instructorId = document.getElementById("sec_instructor").value;

  if (!semester || !year || !days || !timeSlot || !capacity || !room || !courseId || !instructorId) {
    showMessage("alertSections", "Please fill in all required fields.", "error");
    return;
  }

  //check if the room is already booked or not
  let roomRows = getRows(
    "SELECT section_id, days, time_slot FROM Section WHERE room_number = ? AND semester = ? AND year = ?",
    [room, semester, Number(year)]
  );
  for (let i = 0; i < roomRows.length; i++) {
    if (schedulesOverlap(days, timeSlot, roomRows[i][1], roomRows[i][2])) {
      showMessage("alertSections", "Scheduling Conflict: Room " + room + " is already booked by " + roomRows[i][0] + " (" + roomRows[i][1] + " " + roomRows[i][2] + ")!", "error");
      return;
    }
  }

  //check if the instructor is teaching at this time slot
  let teacherRows = getRows(
    "SELECT section_id, days, time_slot FROM Section WHERE instructor_id = ? AND semester = ? AND year = ?",
    [instructorId, semester, Number(year)]
  );
  for (let i = 0; i < teacherRows.length; i++) {
    if (schedulesOverlap(days, timeSlot, teacherRows[i][1], teacherRows[i][2])) {
      showMessage("alertSections", "Scheduling Conflict: This instructor is already teaching " + teacherRows[i][0] + " (" + teacherRows[i][1] + " " + teacherRows[i][2] + ")!", "error");
      return;
    }
  }

  try {
    db.run(
      "INSERT INTO Section VALUES (?,?,?,?,?,?,?,?,?)",
      [sectionId, semester, Number(year), days, timeSlot, Number(capacity), room, courseId, instructorId]
    );
    showMessage("alertSections", "Section " + sectionId + " added successfully!", "success");
    loadSectionsTable();
    loadSectionDropdowns();
    loadEnrollmentDropdowns();
    switchTab("sections", "view");
  } catch (error) {
    showMessage("alertSections", error.message, "error");
  }
}

function fillSectionUpdate() {
  let sectionId = document.getElementById("upd_section_id").value;
  if (!sectionId) {
    return;
  }

  let rows = getRows(
    "SELECT semester, year, days, time_slot, class_capacity, room_number, course_id, instructor_id FROM Section WHERE section_id = ?",
    [sectionId]
  );
  if (rows.length > 0) {
    let row = rows[0];
    document.getElementById("upd_sec_semester").value = row[0] || "";
    document.getElementById("upd_sec_year").value = row[1] || "";
    document.getElementById("upd_sec_days").value = row[2] || "";
    document.getElementById("upd_sec_timeslot").value = row[3] || "";
    document.getElementById("upd_sec_capacity").value = row[4] || "";
    document.getElementById("upd_sec_room").value = row[5] || "";
    document.getElementById("upd_sec_course").value = row[6] || "";
    document.getElementById("upd_sec_instructor").value = row[7] || "";
  }
}

function updateSection() {
  let sectionId = document.getElementById("upd_section_id").value;
  let semester = document.getElementById("upd_sec_semester").value;
  let year = document.getElementById("upd_sec_year").value;
  let days = document.getElementById("upd_sec_days").value;
  let timeSlot = document.getElementById("upd_sec_timeslot").value;
  let capacity = document.getElementById("upd_sec_capacity").value;
  let room = document.getElementById("upd_sec_room").value.trim();
  let courseId = document.getElementById("upd_sec_course").value;
  let instructorId = document.getElementById("upd_sec_instructor").value;

  if (!sectionId) {
    showMessage("alertSections", "Select a section to update.", "error");
    return;
  }
  if (!semester || !year || !days || !timeSlot || !capacity || !room || !courseId || !instructorId) {
    showMessage("alertSections", "Please fill in all fields.", "error");
    return;
  }

  let roomRows = getRows(
    "SELECT section_id, days, time_slot FROM Section WHERE room_number = ? AND semester = ? AND year = ? AND section_id <> ?",
    [room, semester, Number(year), sectionId]
  );
  for (let i = 0; i < roomRows.length; i++) {
    if (schedulesOverlap(days, timeSlot, roomRows[i][1], roomRows[i][2])) {
      showMessage("alertSections", "Scheduling Conflict: Room " + room + " is already booked by " + roomRows[i][0] + " (" + roomRows[i][1] + " " + roomRows[i][2] + ")!", "error");
      return;
    }
  }

  let teacherRows = getRows(
    "SELECT section_id, days, time_slot FROM Section WHERE instructor_id = ? AND semester = ? AND year = ? AND section_id <> ?",
    [instructorId, semester, Number(year), sectionId]
  );
  for (let i = 0; i < teacherRows.length; i++) {
    if (schedulesOverlap(days, timeSlot, teacherRows[i][1], teacherRows[i][2])) {
      showMessage("alertSections", "Scheduling Conflict: This instructor is already assigned to " + teacherRows[i][0] + " (" + teacherRows[i][1] + " " + teacherRows[i][2] + ")!", "error");
      return;
    }
  }

  try {
    db.run(
      "UPDATE Section SET semester = ?, year = ?, days = ?, time_slot = ?, class_capacity = ?, room_number = ?, course_id = ?, instructor_id = ? WHERE section_id = ?",
      [semester, Number(year), days, timeSlot, Number(capacity), room, courseId, instructorId, sectionId]
    );
    showMessage("alertSections", "Section updated successfully.", "success");
    loadSectionsTable();
    loadSectionDropdowns();
    loadEnrollmentDropdowns();
  } catch (error) {
    showMessage("alertSections", error.message, "error");
  }
}

function deleteSection() {
  let sectionId = document.getElementById("del_section_id").value;
  if (!sectionId) {
    showMessage("alertSections", "Select a section to delete.", "error");
    return;
  }

  try {
    db.run("DELETE FROM Section WHERE section_id = ?", [sectionId]);
    showMessage("alertSections", "Section " + sectionId + " deleted.", "success");
    loadSectionsTable();
    loadSectionDropdowns();
    loadEnrollmentDropdowns();
  } catch (error) {
    showMessage("alertSections", error.message, "error");
  }
}

function insertEnrollment() {
  let enrollmentId = makeNextId("ENR", "Enrollment", "enrollment_id", 2);
  let studentId = document.getElementById("e_student").value;
  let sectionId = document.getElementById("e_section").value;
  let grade = document.getElementById("e_grade").value;

  if (!studentId || !sectionId) {
    showMessage("alertEnrollment", "Fill in all required fields.", "error");
    return;
  }

  //check for a clash with the student's existing classes
  let timeRows = getRows("SELECT semester, year, days, time_slot FROM Section WHERE section_id = ?", [sectionId]);
  if (timeRows.length > 0) {
    let secTime = timeRows[0];
    let existingClasses = getRows(
      "SELECT s.section_id, s.days, s.time_slot FROM Enrollment e JOIN Section s ON e.section_id = s.section_id " +
      "WHERE e.student_id = ? AND s.semester = ? AND s.year = ?",
      [studentId, secTime[0], secTime[1]]
    );
    for (let i = 0; i < existingClasses.length; i++) {
      if (schedulesOverlap(secTime[2], secTime[3], existingClasses[i][1], existingClasses[i][2])) {
        showMessage("alertEnrollment", "Schedule Conflict: Overlaps with " + existingClasses[i][0] + " (" + existingClasses[i][1] + " " + existingClasses[i][2] + ")!", "error");
        return;
      }
    }
  }

  //check if the course has a prerequisite that the student must pass first
  let prereqRows = getRows(
    "SELECT c.prerequisite_id, p.course_name " +
    "FROM Section sec JOIN Course c ON sec.course_id = c.course_id " +
    "JOIN Course p ON c.prerequisite_id = p.course_id " +
    "WHERE sec.section_id = ? AND c.prerequisite_id IS NOT NULL",
    [sectionId]
  );
  if (prereqRows.length > 0) {
    let prereqId = prereqRows[0][0];
    let prereqName = prereqRows[0][1];

    let passedRows = getRows(
      "SELECT 1 FROM Enrollment e JOIN Section s ON e.section_id = s.section_id " +
      "WHERE e.student_id = ? AND s.course_id = ? AND e.grade IN ('A', 'B+', 'B-', 'C+', 'C-')",
      [studentId, prereqId]
    );
    if (passedRows.length === 0) {
      showMessage(
        "alertEnrollment",
        'Registration Blocked: This course requires prerequisite "' + prereqName + '" (' + prereqId + ") to be completed first.",
        "error"
      );
      return;
    }
  }

  //check if the section is already full & if full, show a button to join the Waitlist
  let capRows = getRows(
    "SELECT sec.class_capacity, COUNT(e.enrollment_id) " +
    "FROM Section sec LEFT JOIN Enrollment e ON sec.section_id = e.section_id " +
    "WHERE sec.section_id = ? GROUP BY sec.section_id",
    [sectionId]
  );
  if (capRows.length > 0) {
    let maxCapacity = capRows[0][0];
    let enrolledCount = capRows[0][1];
    if (enrolledCount >= maxCapacity) {
      let alertBox = document.getElementById("alertEnrollment");
      alertBox.className = "alert alert-error show";
      alertBox.innerHTML =
        "<span>Section " + sectionId + " is full (" + enrolledCount + "/" + maxCapacity + ").</span>" +
        '<button type="button" class="btn btn-primary" style="padding:5px 12px;font-size:12px;margin-left:auto;" onclick="quickJoinWaitlist(\'' + studentId + "','" + sectionId + "')\">Add " + studentId + " to Waitlist</button>";
      return;
    }
  }

  let gradeValue = null;
  if (grade !== "") {
    gradeValue = grade;
  }

  try {
    //SQLite triggers also verify capacity of the class and recalculate gpa of the student automatically
    db.run("INSERT INTO Enrollment VALUES (?,?,?,?)", [enrollmentId, gradeValue, sectionId, studentId]);
    showMessage("alertEnrollment", "Enrollment " + enrollmentId + " added!", "success");
    loadEnrollmentsTable();
    loadEnrollmentDropdowns();
    switchTab("enrollment", "view");
  } catch (error) {
    showMessage("alertEnrollment", error.message, "error");
  }
}

//button displayed when trying to enroll into a full section
function quickJoinWaitlist(studentId, sectionId) {
  let waitlistId = makeNextId("WL", "Waitlist", "waitlist_id", 2);
  try {
    db.run("INSERT INTO Waitlist (waitlist_id, section_id, student_id) VALUES (?,?,?)", [waitlistId, sectionId, studentId]);
    showMessage("alertEnrollment", "Added " + studentId + " to Waitlist (" + waitlistId + ") for " + sectionId + ".", "success");
  } catch (error) {
    showMessage("alertEnrollment", "Could not add to waitlist: " + error.message, "error");
  }
}

function fillEnrollmentUpdate() {
  let enrollmentId = document.getElementById("upd_enr_id").value;
  if (!enrollmentId) {
    return;
  }

  let rows = getRows("SELECT grade FROM Enrollment WHERE enrollment_id = ?", [enrollmentId]);
  if (rows.length > 0) {
    document.getElementById("upd_grade").value = rows[0][0] || "";
  }
}

function updateGrade() {
  let enrollmentId = document.getElementById("upd_enr_id").value;
  let grade = document.getElementById("upd_grade").value;

  if (!enrollmentId) {
    showMessage("alertEnrollment", "Please select an Enrollment ID.", "error");
    return;
  }

  try {
    //updating the grade automatically runs the trigger trg_recalc_gpa_update in SQLite
    db.run("UPDATE Enrollment SET grade = ? WHERE enrollment_id = ?", [grade, enrollmentId]);
    showMessage("alertEnrollment", "Grade for " + enrollmentId + " updated (and GPA recalculated)!", "success");
    loadEnrollmentsTable();
    loadEnrollmentDropdowns();
  } catch (error) {
    showMessage("alertEnrollment", "Update Failed: " + error.message, "error");
  }
}

function deleteEnrollment() {
  let enrollmentId = document.getElementById("del_enr_id").value;
  if (!enrollmentId) {
    showMessage("alertEnrollment", "Please select an enrollment ID to remove.", "error");
    return;
  }

  try {
    let waitlistBefore = countRows("Waitlist");
    //deleting an enrollment automatically runs the trg_promote_waitlist if someone is waiting for this section
    db.run("DELETE FROM Enrollment WHERE enrollment_id = ?", [enrollmentId]);
    let waitlistAfter = countRows("Waitlist");

    if (waitlistAfter < waitlistBefore) {
      showMessage("alertEnrollment", "Enrollment " + enrollmentId + " removed; next waitlisted student was automatically enrolled!", "success");
    } else {
      showMessage("alertEnrollment", "Enrollment " + enrollmentId + " has been removed successfully!", "success");
    }

    loadEnrollmentsTable();
    loadEnrollmentDropdowns();
    switchTab("enrollment", "view");
  } catch (error) {
    showMessage("alertEnrollment", "Failed to remove enrollment: " + error.message, "error");
  }
}

function insertCourse() {
  let courseId = document.getElementById("c_id").value.trim();
  let courseName = document.getElementById("c_name").value.trim();
  let credits = document.getElementById("c_credits").value;
  let level = document.getElementById("c_level").value || "Level 1";
  let deptId = document.getElementById("c_dept").value;
  let prereqId = document.getElementById("c_prereq").value;

  if (!courseId || !courseName || !credits || !deptId) {
    showMessage("alertCourses", "Fill in all required fields.", "error");
    return;
  }

  let prereqValue = null;
  if (prereqId !== "") {
    prereqValue = prereqId;
  }

  try {
    db.run(
      "INSERT INTO Course (course_id, course_name, credits, prerequisite_id, course_level, dept_id) VALUES (?,?,?,?,?,?)",
      [courseId, courseName, Number(credits), prereqValue, level, deptId]
    );
    showMessage("alertCourses", 'Course "' + courseName + '" added with ID ' + courseId + "!", "success");
    loadTable("coursesTable", "SELECT * FROM Course");
    loadCourseDropdowns();
    loadSectionDropdowns();
    switchTab("courses", "view");
  } catch (error) {
    showMessage("alertCourses", error.message, "error");
  }
}

function fillCourseUpdate() {
  let courseId = document.getElementById("upd_course_id").value;
  if (!courseId) {
    return;
  }

  let rows = getRows(
    "SELECT course_name, credits, prerequisite_id, course_level, dept_id FROM Course WHERE course_id = ?",
    [courseId]
  );
  if (rows.length > 0) {
    let row = rows[0];
    document.getElementById("upd_c_name").value = row[0] || "";
    document.getElementById("upd_c_credits").value = row[1] || "";
    document.getElementById("upd_c_prereq").value = row[2] || "";
    document.getElementById("upd_c_level").value = row[3] || "Level 1";
    document.getElementById("upd_c_dept").value = row[4] || "";
  }
}

function updateCourse() {
  let courseId = document.getElementById("upd_course_id").value;
  let courseName = document.getElementById("upd_c_name").value.trim();
  let credits = document.getElementById("upd_c_credits").value;
  let prereqId = document.getElementById("upd_c_prereq").value;
  let level = document.getElementById("upd_c_level").value || "Level 1";
  let deptId = document.getElementById("upd_c_dept").value;

  if (!courseId) {
    showMessage("alertCourses", "Select a course to update.", "error");
    return;
  }

  let prereqValue = null;
  if (prereqId !== "") {
    prereqValue = prereqId;
  }

  try {
    db.run(
      "UPDATE Course SET course_name = ?, credits = ?, prerequisite_id = ?, course_level = ?, dept_id = ? WHERE course_id = ?",
      [courseName, Number(credits), prereqValue, level, deptId, courseId]
    );
    showMessage("alertCourses", "Course updated successfully.", "success");
    loadTable("coursesTable", "SELECT * FROM Course");
    loadCourseDropdowns();
    loadSectionDropdowns();
  } catch (error) {
    showMessage("alertCourses", error.message, "error");
  }
}

function deleteCourse() {
  let courseId = document.getElementById("del_course_id").value;
  if (!courseId) {
    showMessage("alertCourses", "Select a course to delete.", "error");
    return;
  }

  try {
    db.run("DELETE FROM Course WHERE course_id = ?", [courseId]);
    showMessage("alertCourses", "Course " + courseId + " deleted.", "success");
    loadTable("coursesTable", "SELECT * FROM Course");
    loadCourseDropdowns();
    loadSectionDropdowns();
  } catch (error) {
    showMessage("alertCourses", error.message, "error");
  }
}

function insertDepartment() {
  let deptId = document.getElementById("d_id").value.trim();
  let deptName = document.getElementById("d_name").value.trim();

  if (!deptId || !deptName) {
    showMessage("alertDepartments", "Fill in all required fields.", "error");
    return;
  }

  try {
    db.run("INSERT INTO Department VALUES (?,?)", [deptId.toUpperCase(), deptName]);
    showMessage("alertDepartments", 'Department "' + deptName + '" added!', "success");
    loadTable("departmentsTable", "SELECT * FROM Department");
    loadDepartmentDropdowns();
    loadStudentDropdowns();
    loadInstructorDropdowns();
    loadCourseDropdowns();
    switchTab("departments", "view");
  } catch (error) {
    showMessage("alertDepartments", error.message, "error");
  }
}

function fillDeptUpdate() {
  let deptId = document.getElementById("upd_dept_id").value;
  if (!deptId) {
    return;
  }

  let rows = getRows("SELECT dept_name FROM Department WHERE dept_id = ?", [deptId]);
  if (rows.length > 0) {
    document.getElementById("upd_d_name").value = rows[0][0] || "";
  }
}

function updateDepartment() {
  let deptId = document.getElementById("upd_dept_id").value;
  let deptName = document.getElementById("upd_d_name").value.trim();

  if (!deptId) {
    showMessage("alertDepartments", "Select a department to update.", "error");
    return;
  }
  if (!deptName) {
    showMessage("alertDepartments", "Department name cannot be empty.", "error");
    return;
  }

  try {
    db.run("UPDATE Department SET dept_name = ? WHERE dept_id = ?", [deptName, deptId]);
    showMessage("alertDepartments", "Department name updated successfully.", "success");
    loadTable("departmentsTable", "SELECT * FROM Department");
    loadDepartmentDropdowns();
    loadStudentDropdowns();
    loadInstructorDropdowns();
    loadCourseDropdowns();
  } catch (error) {
    showMessage("alertDepartments", error.message, "error");
  }
}

function deleteDepartment() {
  let deptId = document.getElementById("del_dept_id").value;
  if (!deptId) {
    showMessage("alertDepartments", "Select a department to delete.", "error");
    return;
  }

  try {
    db.run("DELETE FROM Department WHERE dept_id = ?", [deptId]);
    showMessage("alertDepartments", "Department " + deptId + " deleted successfully.", "success");
    loadTable("departmentsTable", "SELECT * FROM Department");
    loadDepartmentDropdowns();
    loadStudentDropdowns();
    loadInstructorDropdowns();
    loadCourseDropdowns();
  } catch (error) {
    showMessage("alertDepartments", error.message, "error");
  }
}

//SQL query samples
function setShortcutQuery(shortcutName) {
  let sql = "";

  if (shortcutName === "students") {
    sql = "SELECT * FROM Student;";
  } else if (shortcutName === "courses") {
    sql = "SELECT * FROM Course;";
  } else if (shortcutName === "enrollments") {
    sql = "SELECT * FROM Enrollment;";
  } else if (shortcutName === "grades_join") {
    sql =
      "SELECT s.first_name, s.last_name, e.grade\n" +
      "FROM Student s\n" +
      "JOIN Enrollment e ON s.student_id = e.student_id;";
  } else if (shortcutName === "sections_join") {
    sql =
      "SELECT sec.section_id, c.course_name, i.first_name, i.last_name, sec.semester, sec.days, sec.time_slot\n" +
      "FROM Section sec\n" +
      "JOIN Course c ON c.course_id = sec.course_id\n" +
      "JOIN Instructor i ON i.instructor_id = sec.instructor_id;";
  } else if (shortcutName === "dept_courses") {
    sql =
      "SELECT d.dept_name, COUNT(c.course_id) AS total_courses\n" +
      "FROM Department d\n" +
      "JOIN Course c ON d.dept_id = c.dept_id\n" +
      "GROUP BY d.dept_name\n" +
      "HAVING COUNT(c.course_id) >= 1;";
  } else if (shortcutName === "top_gpa") {
    sql = "SELECT * FROM Student WHERE gpa >= 3.5 ORDER BY gpa DESC;";
  } else if (shortcutName === "prereqs") {
    sql =
      "SELECT c.course_id, c.course_name AS Course, p.course_name AS Prerequisite\n" +
      "FROM Course c\n" +
      "LEFT JOIN Course p ON c.prerequisite_id = p.course_id;";
  } else if (shortcutName === "section_load") {
    sql = "SELECT * FROM v_section_load;";
  } else if (shortcutName === "waitlist_view") {
    sql = "SELECT * FROM v_waitlist_queue;";
  } else if (shortcutName === "triggers") {
    sql = "SELECT name, tbl_name FROM sqlite_master WHERE type = 'trigger';";
  }

  let sqlBox = document.getElementById("queryInput");
  if (sqlBox) {
    sqlBox.value = sql;
  }
}

function runQuery() {
  let sqlBox = document.getElementById("queryInput");
  let resultBox = document.getElementById("queryResult");
  let alertBox = document.getElementById("alertQuery");

  if (alertBox) {
    alertBox.className = "alert";
    alertBox.innerHTML = "";
  }
  if (resultBox) {
    resultBox.innerHTML = "";
  }

  let sqlText = sqlBox.value.trim();
  if (!sqlText) {
    alertBox.className = "alert alert-error show";
    alertBox.textContent = "Query is empty! Choose a shortcut or type a statement first.";
    return;
  }

  if (!db) {
    alertBox.className = "alert alert-error show";
    alertBox.textContent = "No active database file loaded. Please load the sample database or drop a .db file first.";
    return;
  }

  try {
    let firstWord = sqlText.split(/\s+/)[0].toUpperCase();
    if (firstWord === "SELECT" || firstWord === "PRAGMA" || firstWord === "WITH") {
      let result = db.exec(sqlText);
      resultBox.innerHTML = makeHtmlTable(result);
    } else {
      db.run(sqlText);
      alertBox.className = "alert alert-success show";
      alertBox.textContent = "Query executed successfully! Database records modified.";
      setTimeout(function () {
        alertBox.classList.remove("show");
      }, 4000);
      loadDashboard();
    }
  } catch (error) {
    alertBox.className = "alert alert-error show";
    alertBox.textContent = "SQL Engine Error: " + error.message;
  }
}

//add Waitlist table, views, and promotion trigger if an older .db file is uploaded
function addWaitlistAndTriggersIfMissing() {
  let tableCheck = db.exec("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'Waitlist'");
  if (tableCheck.length > 0) {
    return;
  }

  db.run(
    "CREATE TABLE IF NOT EXISTS Waitlist (" +
    "waitlist_id VARCHAR(10) PRIMARY KEY, " +
    "section_id VARCHAR(10) NOT NULL, " +
    "student_id VARCHAR(10) NOT NULL, " +
    "requested_at DATETIME DEFAULT CURRENT_TIMESTAMP, " +
    "FOREIGN KEY (section_id) REFERENCES Section(section_id) ON DELETE CASCADE, " +
    "FOREIGN KEY (student_id) REFERENCES Student(student_id) ON DELETE CASCADE, " +
    "CONSTRAINT uq_waitlist_entry UNIQUE (section_id, student_id));"
  );

  db.run(
    "CREATE VIEW IF NOT EXISTS v_section_load AS " +
    "SELECT sec.section_id, sec.course_id, c.course_name, c.dept_id, sec.semester, sec.year, sec.days, sec.time_slot, sec.room_number, sec.class_capacity, " +
    "COUNT(DISTINCT e.enrollment_id) AS enrolled_count, COUNT(DISTINCT w.waitlist_id) AS waitlist_count, " +
    "sec.class_capacity - COUNT(DISTINCT e.enrollment_id) AS open_seats, " +
    "CASE WHEN COUNT(DISTINCT e.enrollment_id) >= sec.class_capacity THEN 'FULL' ELSE 'OPEN' END AS status " +
    "FROM Section sec JOIN Course c ON c.course_id = sec.course_id " +
    "LEFT JOIN Enrollment e ON e.section_id = sec.section_id " +
    "LEFT JOIN Waitlist w ON w.section_id = sec.section_id GROUP BY sec.section_id;"
  );

  db.run(
    "CREATE VIEW IF NOT EXISTS v_waitlist_queue AS " +
    "SELECT w.waitlist_id, w.section_id, c.course_id, c.course_name, sec.semester, sec.year, " +
    "w.student_id, s.first_name || ' ' || s.last_name AS student_name, w.requested_at " +
    "FROM Waitlist w JOIN Student s ON s.student_id = w.student_id " +
    "JOIN Section sec ON sec.section_id = w.section_id " +
    "JOIN Course c ON c.course_id = sec.course_id ORDER BY w.section_id ASC, w.requested_at ASC, w.waitlist_id ASC;"
  );

  db.run(
    "CREATE TRIGGER IF NOT EXISTS trg_promote_waitlist AFTER DELETE ON Enrollment FOR EACH ROW " +
    "WHEN EXISTS (SELECT 1 FROM Waitlist WHERE section_id = OLD.section_id) BEGIN " +
    "INSERT INTO Enrollment (enrollment_id, grade, section_id, student_id) " +
    "SELECT 'ENR-W' || (SELECT COALESCE(MAX(rowid), 0) + 1 FROM Enrollment), NULL, section_id, student_id FROM Waitlist WHERE section_id = OLD.section_id ORDER BY requested_at ASC, waitlist_id ASC LIMIT 1; " +
    "DELETE FROM Waitlist WHERE waitlist_id = (SELECT waitlist_id FROM Waitlist WHERE section_id = OLD.section_id ORDER BY requested_at ASC, waitlist_id ASC LIMIT 1); END;"
  );
}

//code for waitlist page
function loadWaitlistPage() {
  let rawRows = getRows("SELECT * FROM v_waitlist_queue");

  if (rawRows.length > 0) {
    let queueRows = [];
    let sectionCounts = {};

    for (let i = 0; i < rawRows.length; i++) {
      let row = rawRows[i];
      let secId = row[1];

      if (!sectionCounts[secId]) {
        sectionCounts[secId] = 0;
      }
      sectionCounts[secId] = sectionCounts[secId] + 1;

      queueRows.push([
        "#" + sectionCounts[secId],
        row[0],
        secId,
        row[2] + " - " + row[3],
        row[6] + " (" + row[7] + ")",
        row[8]
      ]);
    }

    document.getElementById("waitlistTable").innerHTML = makeHtmlTable([{
      columns: ["Position", "Waitlist ID", "Section", "Course", "Student", "Requested At"],
      values: queueRows
    }]);
  } else {
    document.getElementById("waitlistTable").innerHTML =
      '<div class="empty-state"><p>No students are waiting in the queue right now.</p></div>';
  }

  let capQuery =
    "SELECT section_id AS Section, course_name AS Course, semester || ' ' || year AS Term, " +
    "enrolled_count AS Enrolled, class_capacity AS 'Max Seats', waitlist_count AS Waiting, status AS Status " +
    "FROM v_section_load ORDER BY waitlist_count DESC, open_seats ASC";
  loadTable("waitlistCapacityTable", capQuery);

  let students = getRows("SELECT student_id, student_id || ' - ' || first_name || ' ' || last_name FROM Student ORDER BY student_id");
  fillDropdown("wl_student", students, "Select student");

  let sections = getRows("SELECT section_id, section_id || ' - ' || course_name || ' (' || enrolled_count || '/' || class_capacity || ')' FROM v_section_load ORDER BY section_id");
  fillDropdown("wl_section", sections, "Select section");

  let entries = getRows("SELECT waitlist_id, waitlist_id || ' - ' || student_id || ' (' || section_id || ')' FROM Waitlist ORDER BY waitlist_id");
  fillDropdown("del_wl_id", entries, "Select waitlist entry");
}

function insertWaitlist() {
  let waitlistId = makeNextId("WL", "Waitlist", "waitlist_id", 2);
  let studentId = document.getElementById("wl_student").value;
  let sectionId = document.getElementById("wl_section").value;

  if (!studentId || !sectionId) {
    showMessage("alertWaitlist", "Please pick both a student and a section.", "error");
    return;
  }

  //stop if the student is already enrolled
  let alreadyEnrolled = getRows("SELECT 1 FROM Enrollment WHERE student_id = ? AND section_id = ?", [studentId, sectionId]);
  if (alreadyEnrolled.length > 0) {
    showMessage("alertWaitlist", "This student is already enrolled in " + sectionId + ".", "error");
    return;
  }

  //check if the prerequisites are met before adding the student to Waitlist
  let prereqRows = getRows(
    "SELECT c.prerequisite_id, p.course_name FROM Section sec JOIN Course c ON sec.course_id = c.course_id " +
    "JOIN Course p ON c.prerequisite_id = p.course_id WHERE sec.section_id = ? AND c.prerequisite_id IS NOT NULL",
    [sectionId]
  );
  if (prereqRows.length > 0) {
    let prereqId = prereqRows[0][0];
    let prereqName = prereqRows[0][1];
    let passedRows = getRows(
      "SELECT 1 FROM Enrollment e JOIN Section s ON e.section_id = s.section_id " +
      "WHERE e.student_id = ? AND s.course_id = ? AND e.grade IN ('A', 'B+', 'B-', 'C+', 'C-')",
      [studentId, prereqId]
    );
    if (passedRows.length === 0) {
      showMessage("alertWaitlist", 'Waitlist Blocked: Student must pass "' + prereqName + '" (' + prereqId + ") first.", "error");
      return;
    }
  }

  try {
    db.run("INSERT INTO Waitlist (waitlist_id, section_id, student_id) VALUES (?,?,?)", [waitlistId, sectionId, studentId]);
    showMessage("alertWaitlist", "Added " + studentId + " to Waitlist (" + waitlistId + ") for " + sectionId + ".", "success");
    loadWaitlistPage();
  } catch (error) {
    showMessage("alertWaitlist", error.message, "error");
  }
}

function deleteWaitlist() {
  let waitlistId = document.getElementById("del_wl_id").value;
  if (!waitlistId) {
    showMessage("alertWaitlist", "Select a waitlist entry to remove.", "error");
    return;
  }

  try {
    db.run("DELETE FROM Waitlist WHERE waitlist_id = ?", [waitlistId]);
    showMessage("alertWaitlist", "Waitlist entry " + waitlistId + " removed.", "success");
    loadWaitlistPage();
  } catch (error) {
    showMessage("alertWaitlist", error.message, "error");
  }
}

//code for the student advisor page
function loadAdvisorDropdowns() {
  let students = getRows("SELECT student_id, student_id || ' - ' || first_name || ' ' || last_name FROM Student ORDER BY student_id");
  fillDropdown("adv_student", students, null);
}

function loadAdvisorView() {
  let studentId = document.getElementById("adv_student").value;
  if (!studentId) {
    return;
  }

  let deptOnlyCheckbox = document.getElementById("adv_dept_only");
  let deptOnly = true;
  if (deptOnlyCheckbox) {
    deptOnly = deptOnlyCheckbox.checked;
  }

  //load student's enrollment history
  let historyRes = db.exec(
    "SELECT c.course_id AS Course, c.course_name AS 'Course Name', sec.section_id AS Section, " +
    "sec.semester || ' ' || sec.year AS Term, sec.days || ' ' || sec.time_slot AS Schedule, e.grade AS Grade " +
    "FROM Enrollment e " +
    "JOIN Section sec ON sec.section_id = e.section_id " +
    "JOIN Course c ON c.course_id = sec.course_id " +
    "WHERE e.student_id = ? ORDER BY sec.year, sec.semester, c.course_id",
    [studentId]
  );

  let takenCount = 0;
  if (historyRes.length > 0) {
    takenCount = historyRes[0].values.length;
  }

  //load student's department and GPA summary
  let studentDeptId = null;
  let stuRows = getRows(
    "SELECT s.dept_id, COALESCE(d.dept_name, 'None'), s.gpa " +
    "FROM Student s LEFT JOIN Department d ON d.dept_id = s.dept_id WHERE s.student_id = ?",
    [studentId]
  );
  if (stuRows.length > 0) {
    let row = stuRows[0];
    studentDeptId = row[0];
    let gpaText = "Not graded yet";
    if (row[2] !== null) {
      gpaText = Number(row[2]).toFixed(2);
    }

    document.getElementById("advisorSummary").innerHTML =
      '<div class="summary-strip">' +
      '  <div class="summary-item"><div class="summary-label">Department</div><div class="summary-value">' + row[1] + "</div></div>" +
      '  <div class="summary-item"><div class="summary-label">Current GPA</div><div class="summary-value">' + gpaText + "</div></div>" +
      '  <div class="summary-item"><div class="summary-label">Courses on Record</div><div class="summary-value">' + takenCount + "</div></div>" +
      "</div>";
  }

  if (takenCount > 0) {
    document.getElementById("advisorHistoryTable").innerHTML = makeHtmlTable(historyRes);
  } else {
    document.getElementById("advisorHistoryTable").innerHTML =
      '<div class="empty-state" style="padding:20px;"><p>This student has no enrollments yet (all Level 1 courses without prerequisites are open to them).</p></div>';
  }

  //check every section to see if the student can enroll next
  let sections = getRows(
    "SELECT v.section_id, v.course_id, v.course_name, c.credits, v.semester, v.year, v.days, v.time_slot, " +
    "v.open_seats, c.prerequisite_id, COALESCE(p.course_name, 'None'), c.dept_id " +
    "FROM v_section_load v JOIN Course c ON c.course_id = v.course_id " +
    "LEFT JOIN Course p ON p.course_id = c.prerequisite_id ORDER BY v.course_id, v.section_id"
  );

  let rows = [];
  for (let i = 0; i < sections.length; i++) {
    let s = sections[i];
    let sectionId = s[0];
    let courseId = s[1];
    let courseName = s[2];
    let semester = s[4];
    let year = s[5];
    let days = s[6];
    let timeSlot = s[7];
    let openSeats = s[8];
    let prereqId = s[9];
    let prereqName = s[10];
    let courseDeptId = s[11];

    //skip courses outside the student's department if filter is checked
    if (deptOnly && studentDeptId && courseDeptId !== studentDeptId) {
      continue;
    }

    //skip if student already passed this course
    let passedCourse = getRows(
      "SELECT 1 FROM Enrollment e JOIN Section sec ON sec.section_id = e.section_id " +
      "WHERE e.student_id = ? AND sec.course_id = ? AND e.grade IN ('A', 'B+', 'B-', 'C+', 'C-')",
      [studentId, courseId]
    );
    if (passedCourse.length > 0) {
      continue;
    }

    //skip if student is already enrolled in this exact section
    let enrolledHere = getRows(
      "SELECT 1 FROM Enrollment WHERE student_id = ? AND section_id = ?",
      [studentId, sectionId]
    );
    if (enrolledHere.length > 0) {
      continue;
    }

    //check rules one by one including prerequisite, schedule clash, seat capacity, or retake
    let statusText = "Ready to Enroll";

    if (prereqId) {
      let passedPrereq = getRows(
        "SELECT 1 FROM Enrollment e JOIN Section sec ON sec.section_id = e.section_id " +
        "WHERE e.student_id = ? AND sec.course_id = ? AND e.grade IN ('A', 'B+', 'B-', 'C+', 'C-')",
        [studentId, prereqId]
      );
      if (passedPrereq.length === 0) {
        statusText = "Blocked: Needs " + prereqId + " (" + prereqName + ")";
      }
    }

    if (statusText === "Ready to Enroll") {
      let existingClasses = getRows(
        "SELECT sec.section_id, sec.days, sec.time_slot FROM Enrollment e JOIN Section sec ON sec.section_id = e.section_id " +
        "WHERE e.student_id = ? AND sec.semester = ? AND sec.year = ?",
        [studentId, semester, year]
      );
      for (let j = 0; j < existingClasses.length; j++) {
        if (schedulesOverlap(days, timeSlot, existingClasses[j][1], existingClasses[j][2])) {
          statusText = "Blocked: Time Clash (" + existingClasses[j][1] + " " + existingClasses[j][2] + ")";
          break;
        }
      }
    }

    if (statusText === "Ready to Enroll" && openSeats <= 0) {
      statusText = "Full (Waitlist Only)";
    } else if (statusText === "Ready to Enroll") {
      let failedBefore = getRows(
        "SELECT 1 FROM Enrollment e JOIN Section sec ON sec.section_id = e.section_id " +
        "WHERE e.student_id = ? AND sec.course_id = ? AND e.grade IN ('D', 'F')",
        [studentId, courseId]
      );
      if (failedBefore.length > 0) {
        statusText = "Ready (Retake Recommended)";
      }
    }

    rows.push([sectionId, courseId, courseName, semester + " " + year, days + " " + timeSlot, openSeats, statusText]);
  }

  if (rows.length > 0) {
    document.getElementById("advisorEligibilityTable").innerHTML = makeHtmlTable([{
      columns: ["Section", "Course", "Course Name", "Term", "Schedule", "Seats Left", "Eligibility"],
      values: rows
    }]);
  } else {
    document.getElementById("advisorEligibilityTable").innerHTML =
      '<div class="empty-state" style="padding:28px;"><p>No remaining courses in this department. Uncheck the department filter above to see electives from other departments.</p></div>';
  }
}

//code for the gpa calculation page
function loadSimulatorDropdowns() {
  let students = getRows("SELECT student_id, student_id || ' - ' || first_name || ' ' || last_name FROM Student ORDER BY student_id");
  fillDropdown("sim_student", students, null);

  let courses = getRows("SELECT course_id, course_id || ' - ' || course_name || ' (' || credits || ' cr)' FROM Course ORDER BY course_id");
  fillDropdown("sim_course", courses, null);
}

function loadSimulatorView() {
  let studentId = document.getElementById("sim_student").value;
  if (!studentId) {
    return;
  }

  let historyRes = db.exec(
    "SELECT c.course_id AS Course, c.course_name AS 'Course Name', c.credits AS Credits, e.grade AS Grade " +
    "FROM Enrollment e " +
    "JOIN Section sec ON sec.section_id = e.section_id " +
    "JOIN Course c ON c.course_id = sec.course_id " +
    "WHERE e.student_id = ? ORDER BY c.course_id",
    [studentId]
  );

  let gradedCredits = 0;
  if (historyRes.length > 0) {
    let hRows = historyRes[0].values;
    for (let i = 0; i < hRows.length; i++) {
      if (hRows[i][3] !== null) {
        gradedCredits += Number(hRows[i][2]);
      }
    }
  }

  let stuRows = getRows(
    "SELECT COALESCE(d.dept_name, 'None'), s.gpa FROM Student s LEFT JOIN Department d ON d.dept_id = s.dept_id WHERE s.student_id = ?",
    [studentId]
  );
  if (stuRows.length > 0) {
    let row = stuRows[0];
    let gpaText = "Not graded yet";
    if (row[1] !== null) {
      gpaText = Number(row[1]).toFixed(2);
    }

    document.getElementById("simSummary").innerHTML =
      '<div class="summary-strip">' +
      '  <div class="summary-item"><div class="summary-label">Department</div><div class="summary-value">' + row[0] + "</div></div>" +
      '  <div class="summary-item"><div class="summary-label">Current GPA</div><div class="summary-value">' + gpaText + "</div></div>" +
      '  <div class="summary-item"><div class="summary-label">Graded Credits</div><div class="summary-value">' + gradedCredits + "</div></div>" +
      "</div>";
  }

  if (historyRes.length > 0 && historyRes[0].values.length > 0) {
    document.getElementById("simHistoryTable").innerHTML = makeHtmlTable(historyRes);
  } else {
    document.getElementById("simHistoryTable").innerHTML =
      '<div class="empty-state" style="padding:20px;"><p>This student has no enrollments yet.</p></div>';
  }

  document.getElementById("gpaSimulationResult").innerHTML = "";
}

function gradeToPoints(letterGrade) {
  if (letterGrade === "A") return 4.0;
  if (letterGrade === "B+") return 3.5;
  if (letterGrade === "B-") return 3.0;
  if (letterGrade === "C+") return 2.5;
  if (letterGrade === "C-") return 2.0;
  if (letterGrade === "D") return 1.0;
  return 0.0;
}

function simulateGpa() {
  let studentId = document.getElementById("sim_student").value;
  let simCourseId = document.getElementById("sim_course").value;
  let simGrade = document.getElementById("sim_grade").value;

  if (!studentId || !simCourseId) {
    return;
  }

  let courseRows = getRows("SELECT course_name, credits FROM Course WHERE course_id = ?", [simCourseId]);
  if (courseRows.length === 0) {
    return;
  }

  let simCourseName = courseRows[0][0];
  let simCredits = Number(courseRows[0][1]);
  let simPoints = gradeToPoints(simGrade);

  let gradedRows = getRows(
    "SELECT c.course_id, c.credits, e.grade FROM Enrollment e " +
    "JOIN Section sec ON sec.section_id = e.section_id " +
    "JOIN Course c ON c.course_id = sec.course_id " +
    "WHERE e.student_id = ? AND e.grade IS NOT NULL ORDER BY e.rowid ASC",
    [studentId]
  );

  //keep only the latest graded attempt per course (matching the database GPA triggers)
  let latestByCourse = {};
  for (let i = 0; i < gradedRows.length; i++) {
    let crsId = gradedRows[i][0];
    latestByCourse[crsId] = {
      credits: Number(gradedRows[i][1]),
      points: gradeToPoints(gradedRows[i][2])
    };
  }

  let oldPointsTotal = 0;
  let oldCreditsTotal = 0;
  let newPointsTotal = 0;
  let newCreditsTotal = 0;
  let replacedExisting = false;

  let courseIds = Object.keys(latestByCourse);
  for (let i = 0; i < courseIds.length; i++) {
    let crsId = courseIds[i];
    let item = latestByCourse[crsId];

    oldPointsTotal += item.points * item.credits;
    oldCreditsTotal += item.credits;

    if (crsId === simCourseId) {
      newPointsTotal += simPoints * item.credits;
      newCreditsTotal += item.credits;
      replacedExisting = true;
    } else {
      newPointsTotal += item.points * item.credits;
      newCreditsTotal += item.credits;
    }
  }

  if (!replacedExisting) {
    newPointsTotal += simPoints * simCredits;
    newCreditsTotal += simCredits;
  }

  let currentGpaText = "No graded courses";
  if (oldCreditsTotal > 0) {
    currentGpaText = (oldPointsTotal / oldCreditsTotal).toFixed(2);
  }
  let projectedGpa = (newPointsTotal / newCreditsTotal).toFixed(2);

  let modeNote = "";
  if (replacedExisting) {
    modeNote = "Preview if existing " + simCourseId + " (" + simCourseName + ") grade is replaced with " + simGrade + ":";
  } else {
    modeNote = "Preview if " + simCourseId + " (" + simCourseName + ", " + simCredits + " credits) is completed with " + simGrade + ":";
  }

  document.getElementById("gpaSimulationResult").innerHTML =
    '<p class="step-subtext" style="margin-top:16px;margin-bottom:8px;">' + modeNote + "</p>" +
    '<div class="gpa-compare">' +
    '  <div class="gpa-box"><div class="gpa-box-label">Current Graded GPA (' + oldCreditsTotal + ' cr)</div><div class="gpa-box-value">' + currentGpaText + "</div></div>" +
    '  <div class="gpa-box projected"><div class="gpa-box-label">Projected GPA (' + newCreditsTotal + ' cr)</div><div class="gpa-box-value">' + projectedGpa + "</div></div>" +
    "</div>";
}

//code for the admin planner page
function loadPlannerPage() {
  let bottleneckSql =
    "SELECT section_id AS Section, course_id AS Course, course_name AS 'Course Name', semester || ' ' || year AS Term, " +
    "days || ' ' || time_slot AS Schedule, enrolled_count AS Enrolled, class_capacity AS 'Max Seats', waitlist_count AS Waiting, status AS Status " +
    "FROM v_section_load WHERE enrolled_count >= class_capacity OR waitlist_count > 0 ORDER BY waitlist_count DESC, enrolled_count DESC";

  let res = db.exec(bottleneckSql);
  if (res.length === 0) {
    loadTable(
      "bottlenecksTable",
      "SELECT section_id AS Section, course_id AS Course, course_name AS 'Course Name', enrolled_count AS Enrolled, class_capacity AS 'Max Seats', waitlist_count AS Waiting, status AS Status FROM v_section_load ORDER BY open_seats ASC LIMIT 5"
    );
  } else {
    document.getElementById("bottlenecksTable").innerHTML = makeHtmlTable(res);
  }

  fillDropdown("plan_dept", getAllDepartments(), "All Departments");
  findFreeSlots();
}

function findFreeSlots() {
  let semester = document.getElementById("plan_semester").value;
  let year = Number(document.getElementById("plan_year").value);
  let days = document.getElementById("plan_days").value;
  let timeSlot = document.getElementById("plan_timeslot").value;
  let deptId = document.getElementById("plan_dept").value;

  //store all rooms and instructors booked in overlapping slots during this term
  let busyRooms = {};
  let busyInstructors = {};
  let termSections = getRows(
    "SELECT room_number, instructor_id, days, time_slot FROM Section WHERE semester = ? AND year = ?",
    [semester, year]
  );
  for (let i = 0; i < termSections.length; i++) {
    let row = termSections[i];
    if (schedulesOverlap(days, timeSlot, row[2], row[3])) {
      busyRooms[row[0]] = true;
      if (row[1]) {
        busyInstructors[row[1]] = true;
      }
    }
  }

  //list all rooms that are free
  let allRooms = getRows("SELECT DISTINCT room_number FROM Section ORDER BY room_number");
  let freeRoomRows = [];
  for (let i = 0; i < allRooms.length; i++) {
    let roomName = allRooms[i][0];
    if (!busyRooms[roomName]) {
      freeRoomRows.push([roomName]);
    }
  }
  document.getElementById("freeRoomsResult").innerHTML = makeHtmlTable([{
    columns: ["Available Room"],
    values: freeRoomRows
  }]);

  //list all instructors (optionally filtered by department) who are free
  let allInstructors = getRows(
    "SELECT i.instructor_id, i.first_name || ' ' || i.last_name, COALESCE(d.dept_name, 'No Dept'), i.dept_id " +
    "FROM Instructor i LEFT JOIN Department d ON d.dept_id = i.dept_id ORDER BY i.last_name"
  );
  let freeInstructorRows = [];
  for (let i = 0; i < allInstructors.length; i++) {
    let ins = allInstructors[i];
    if (deptId && ins[3] !== deptId) {
      continue;
    }
    if (!busyInstructors[ins[0]]) {
      freeInstructorRows.push([ins[0], ins[1], ins[2]]);
    }
  }
  document.getElementById("freeInstructorsResult").innerHTML = makeHtmlTable([{
    columns: ["ID", "Instructor", "Department"],
    values: freeInstructorRows
  }]);
}

function openAddSectionFromPlanner() {
  let semester = document.getElementById("plan_semester").value;
  let year = document.getElementById("plan_year").value;
  let days = document.getElementById("plan_days").value;
  let timeSlot = document.getElementById("plan_timeslot").value;

  showPanel("sections");

  let addSectionTab = document.querySelectorAll("#panel-sections .tab")[1];
  switchTab("sections", "insert", addSectionTab);

  document.getElementById("sec_semester").value = semester;
  document.getElementById("sec_year").value = year;
  document.getElementById("sec_days").value = days;
  document.getElementById("sec_timeslot").value = timeSlot;
}

function getSampleSqlText() {
  return [
    "PRAGMA foreign_keys = ON;",
    "CREATE TABLE Department (dept_id VARCHAR(10) PRIMARY KEY, dept_name VARCHAR(100) NOT NULL);",
    "CREATE TABLE Course (course_id VARCHAR(10) PRIMARY KEY, course_name VARCHAR(100) NOT NULL, credits INT NOT NULL, prerequisite_id VARCHAR(10), course_level VARCHAR(10) NOT NULL, dept_id VARCHAR(10), CONSTRAINT chk_course_level CHECK (course_level IN ('Level 1', 'Level 2', 'Level 3')), CONSTRAINT chk_no_self_prerequisite CHECK (course_id <> prerequisite_id), FOREIGN KEY (dept_id) REFERENCES Department(dept_id) ON DELETE SET NULL, FOREIGN KEY (prerequisite_id) REFERENCES Course(course_id) ON DELETE SET NULL);",
    "CREATE TABLE Instructor (instructor_id VARCHAR(10) PRIMARY KEY, first_name VARCHAR(100) NOT NULL, last_name VARCHAR(50) NOT NULL, email VARCHAR(100) NOT NULL UNIQUE, dept_id VARCHAR(10), CONSTRAINT chk_instructor_email_format CHECK (email LIKE '%@instructor.adu.ac.ae'), FOREIGN KEY (dept_id) REFERENCES Department(dept_id) ON DELETE SET NULL);",
    "CREATE TABLE Section (section_id VARCHAR(10) PRIMARY KEY, semester VARCHAR(50) NOT NULL, year INT NOT NULL, days VARCHAR(50) NOT NULL, time_slot VARCHAR(50) NOT NULL, class_capacity INT NOT NULL, room_number VARCHAR(50) NOT NULL, course_id VARCHAR(10) NOT NULL, instructor_id VARCHAR(10), CONSTRAINT chk_semester_season CHECK (semester IN ('Fall', 'Spring', 'Summer')), CONSTRAINT chk_capacity CHECK (class_capacity BETWEEN 5 AND 200), CONSTRAINT chk_time_format CHECK (time_slot LIKE '%:%-%:%'), CONSTRAINT chk_realistic_year CHECK (year BETWEEN 2020 AND 2027), FOREIGN KEY (course_id) REFERENCES Course(course_id) ON DELETE CASCADE, FOREIGN KEY (instructor_id) REFERENCES Instructor(instructor_id) ON DELETE SET NULL, CONSTRAINT uq_room_schedule UNIQUE (semester, year, days, time_slot, room_number), CONSTRAINT uq_instructor_schedule UNIQUE (semester, year, days, time_slot, instructor_id));",
    "CREATE TABLE Student (student_id VARCHAR(10) PRIMARY KEY, first_name VARCHAR(100) NOT NULL, last_name VARCHAR(100) NOT NULL, email VARCHAR(100) NOT NULL UNIQUE, dept_id VARCHAR(10), gpa DECIMAL(3,2), CONSTRAINT chk_gpa_range CHECK (gpa IS NULL OR (gpa >= 0.00 AND gpa <= 4.50)), CONSTRAINT chk_student_email_format CHECK (email LIKE '%@students.adu.ac.ae'), FOREIGN KEY (dept_id) REFERENCES Department(dept_id) ON DELETE SET NULL);",
    "CREATE TABLE Enrollment (enrollment_id VARCHAR(10) PRIMARY KEY, grade VARCHAR(2), section_id VARCHAR(10) NOT NULL, student_id VARCHAR(10) NOT NULL, CONSTRAINT chk_grade_entries CHECK (grade IS NULL OR grade IN ('A', 'B+', 'B-', 'C+', 'C-', 'D', 'F')), FOREIGN KEY (section_id) REFERENCES Section(section_id) ON DELETE CASCADE, FOREIGN KEY (student_id) REFERENCES Student(student_id) ON DELETE CASCADE, CONSTRAINT uq_student_section_enrollment UNIQUE (student_id, section_id));",
    "CREATE TABLE Waitlist (waitlist_id VARCHAR(10) PRIMARY KEY, section_id VARCHAR(10) NOT NULL, student_id VARCHAR(10) NOT NULL, requested_at DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (section_id) REFERENCES Section(section_id) ON DELETE CASCADE, FOREIGN KEY (student_id) REFERENCES Student(student_id) ON DELETE CASCADE, CONSTRAINT uq_waitlist_entry UNIQUE (section_id, student_id));",
    "INSERT INTO Department (dept_id, dept_name) VALUES ('CSC','Computer Science'),('MTT','Mathematics'),('ENG','Engineering'),('PHY','Physics'),('CHEM','Chemistry'),('BIO','Biology'),('ECON','Economics'),('ACCT','Accounting'),('FIN','Finance'),('POLS','Political Sciences');",
    "INSERT INTO Course (course_id, course_name, credits, prerequisite_id, course_level, dept_id) VALUES ('CSC101','Computer Programming',3,NULL,'Level 1','CSC'),('CSC102','Programming 2',3,'CSC101','Level 2','CSC'),('CSC201','Database Management Systems',3,'CSC102','Level 2','CSC'),('CSC205','Web Application Development',3,'CSC101','Level 2','CSC'),('CSC301','Operating Systems',3,'CSC102','Level 3','CSC'),('MTT201','Calculus 1',3,NULL,'Level 1','MTT'),('MTT202','Calculus 2',3,'MTT201','Level 2','MTT'),('MTT204','Linear Algebra',3,'MTT201','Level 2','MTT'),('ENG305','Data Structures and Algorithms',5,'CSC102','Level 3','ENG'),('ENG101','Engineering Design',3,NULL,'Level 1','ENG'),('PHYS401','Physics 1',3,NULL,'Level 1','PHY'),('PHYS402','Physics 1 Lab',1,NULL,'Level 2','PHY'),('CHEM101','General Chemistry',3,NULL,'Level 1','CHEM'),('BIO101','Principles of Biology',3,NULL,'Level 1','BIO'),('ECON101','Intro to Economics',3,NULL,'Level 1','ECON'),('ACCT101','Foundations of Accounting',3,NULL,'Level 1','ACCT'),('FIN201','The Fundamentals of Finance',3,NULL,'Level 1','FIN'),('POLS101','Intro to Political Science',3,NULL,'Level 1','POLS');",
    "INSERT INTO Instructor (instructor_id, first_name, last_name, email, dept_id) VALUES ('INS01','Sarah','Noor','sarahnoor@instructor.adu.ac.ae','CSC'),('INS02','Hareem','Iqbal','hareemiqbal@instructor.adu.ac.ae','MTT'),('INS03','Haider','Ikram','haiderikram@instructor.adu.ac.ae','CSC'),('INS04','Muhammad','Farooq','muhammadfarooq@instructor.adu.ac.ae','MTT'),('INS05','Hasna','Murad','hasnamurad@instructor.adu.ac.ae','PHY'),('INS06','Waleed','Alfanzah','waleedalfanzah@instructor.adu.ac.ae','PHY'),('INS07','Aashir','Ghazanfar','aashirghazanfar@instructor.adu.ac.ae','ECON'),('INS08','Eda','Hernandez','edahernandez@instructor.adu.ac.ae','ACCT'),('INS09','Khadija','Arslan','khadijaarslan@instructor.adu.ac.ae','FIN'),('INS10','Huslen','Byambasuren','huslenbyambasuren@instructor.adu.ac.ae','ENG'),('INS11','Nadia','Al-Khaled','nadiaalkhaled@instructor.adu.ac.ae','CSC'),('INS12','Tariq','Mansour','tariqmansour@instructor.adu.ac.ae','CHEM'),('INS13','Layla','Haddad','laylahaddad@instructor.adu.ac.ae','BIO'),('INS14','Rami','Khoury','ramikhoury@instructor.adu.ac.ae','POLS');",
    "INSERT INTO Section (section_id, semester, year, days, time_slot, class_capacity, room_number, course_id, instructor_id) VALUES ('SEC01','Fall',2026,'Mon/Fri','09:00 - 10:00',30,'Room 101','CSC101','INS01'),('SEC02','Fall',2026,'Tues/Thurs','10:30 - 12:00',35,'Room 204','MTT201','INS02'),('SEC03','Fall',2026,'Mon/Wed','13:00 - 14:30',25,'Lab 3','CSC102','INS03'),('SEC04','Fall',2026,'Tues/Thurs','09:00 - 10:30',40,'Room 105','MTT202','INS04'),('SEC05','Fall',2026,'Mon/Wed','11:00 - 12:00',50,'Auditorium A','PHYS401','INS05'),('SEC06','Spring',2026,'Tues/Thurs','14:00 - 15:30',30,'Lab 1','PHYS402','INS06'),('SEC07','Spring',2026,'Mon/Wed','10:00 - 11:00',45,'Room 302','ECON101','INS07'),('SEC08','Spring',2026,'Tues/Fri','12:30 - 14:00',35,'Room 210','ACCT101','INS08'),('SEC09','Spring',2026,'Mon/Wed','16:00 - 17:30',30,'Room 102','FIN201','INS09'),('SEC10','Spring',2026,'Tues/Fri','16:00 - 17:30',40,'Room 405','ENG305','INS10'),('SEC11','Spring',2026,'Mon/Wed','14:00 - 15:30',5,'Lab 2','CSC101','INS01'),('SEC12','Fall',2026,'Mon/Fri','09:00 - 10:00',25,'Lab 4','CSC205','INS11'),('SEC13','Spring',2026,'Tues/Thurs','10:30 - 12:00',25,'Lab 3','CSC205','INS03'),('SEC14','Spring',2026,'Mon/Wed','11:00 - 12:00',30,'Lab 4','CSC201','INS11'),('SEC15','Spring',2026,'Tues/Thurs','12:30 - 14:00',5,'Lab 5','CSC301','INS03'),('SEC16','Spring',2026,'Mon/Fri','10:30 - 12:00',35,'Room 204','MTT204','INS02'),('SEC17','Fall',2026,'Mon/Wed','16:00 - 17:30',30,'Room 301','ENG101','INS10'),('SEC18','Fall',2026,'Tues/Thurs','13:00 - 14:30',30,'Lab 2','CHEM101','INS12'),('SEC19','Spring',2026,'Mon/Fri','11:00 - 12:00',35,'Lab 1','BIO101','INS13'),('SEC20','Spring',2026,'Tues/Thurs','16:00 - 17:30',40,'Room 105','POLS101','INS14');",
    "INSERT INTO Student (student_id, first_name, last_name, email, dept_id, gpa) VALUES ('STU101','Omar','Al-Farsi','STU101@students.adu.ac.ae','CSC',3.75),('STU102','Yusuf','Al-Rashid','STU102@students.adu.ac.ae','CSC',4.00),('STU103','Ibrahim','Hassan','STU103@students.adu.ac.ae','MTT',3.50),('STU104','Fatima','Al-Zahra','STU104@students.adu.ac.ae','ENG',2.00),('STU105','Aisha','Malik','STU105@students.adu.ac.ae','PHY',NULL),('STU106','Maryam','Qureshi','STU106@students.adu.ac.ae','ECON',3.00),('STU107','Zainab','Hussain','STU107@students.adu.ac.ae','ACCT',2.00),('STU108','Ali','Al-Mansouri','STU108@students.adu.ac.ae','FIN',4.00),('STU109','Khalid','Nasser','STU109@students.adu.ac.ae','POLS',NULL),('STU110','Noor','Al-Amin','STU110@students.adu.ac.ae','CSC',NULL),('STU111','Zayd','Al-Harbi','STU111@students.adu.ac.ae','CSC',3.83),('STU112','Lina','Darwish','STU112@students.adu.ac.ae','CSC',3.50),('STU113','Hamza','Saleh','STU113@students.adu.ac.ae','ENG',2.75),('STU114','Sara','Al-Nuaimi','STU114@students.adu.ac.ae','MTT',3.75),('STU115','Tariq','Zayed','STU115@students.adu.ac.ae','CHEM',3.50),('STU116','Maya','Bazzi','STU116@students.adu.ac.ae','BIO',4.00),('STU117','Bilal','Karam','STU117@students.adu.ac.ae','ECON',3.00),('STU118','Hana','Al-Suwaidi','STU118@students.adu.ac.ae','FIN',3.50);",
    "INSERT INTO Enrollment (enrollment_id, grade, section_id, student_id) VALUES ('ENR01','A','SEC01','STU101'),('ENR02','B+','SEC02','STU101'),('ENR03','A','SEC01','STU102'),('ENR04','F','SEC05','STU104'),('ENR05',NULL,'SEC06','STU105'),('ENR06','B-','SEC07','STU106'),('ENR07','C-','SEC08','STU107'),('ENR08','A','SEC09','STU108'),('ENR09',NULL,'SEC10','STU109'),('ENR10','B+','SEC03','STU103'),('ENR11',NULL,'SEC11','STU103'),('ENR12',NULL,'SEC11','STU104'),('ENR13',NULL,'SEC11','STU105'),('ENR14',NULL,'SEC11','STU106'),('ENR15',NULL,'SEC11','STU107'),('ENR16','A','SEC17','STU104'),('ENR17','A','SEC15','STU102'),('ENR18','B+','SEC15','STU111'),('ENR19','A','SEC15','STU112'),('ENR20','B-','SEC15','STU113'),('ENR21',NULL,'SEC15','STU114'),('ENR22','A','SEC01','STU111'),('ENR23','A','SEC03','STU111'),('ENR24','B+','SEC03','STU112'),('ENR25','A','SEC13','STU102'),('ENR26','B-','SEC14','STU112'),('ENR27','B+','SEC04','STU114'),('ENR28','A','SEC16','STU114'),('ENR29','B+','SEC18','STU115'),('ENR30','A','SEC19','STU116'),('ENR31','B-','SEC07','STU117'),('ENR32',NULL,'SEC20','STU109'),('ENR33','B+','SEC09','STU118'),('ENR34','C+','SEC17','STU113');",
    "INSERT INTO Waitlist (waitlist_id, section_id, student_id, requested_at) VALUES ('WL01','SEC11','STU108','2026-08-20 09:15:00'),('WL02','SEC11','STU111','2026-08-20 10:05:00'),('WL03','SEC11','STU112','2026-08-20 11:30:00'),('WL04','SEC15','STU110','2026-08-21 08:45:00');",
    "CREATE VIEW v_section_load AS SELECT sec.section_id, sec.course_id, c.course_name, c.dept_id, sec.semester, sec.year, sec.days, sec.time_slot, sec.room_number, sec.class_capacity, COUNT(DISTINCT e.enrollment_id) AS enrolled_count, COUNT(DISTINCT w.waitlist_id) AS waitlist_count, sec.class_capacity - COUNT(DISTINCT e.enrollment_id) AS open_seats, CASE WHEN COUNT(DISTINCT e.enrollment_id) >= sec.class_capacity THEN 'FULL' ELSE 'OPEN' END AS status FROM Section sec JOIN Course c ON c.course_id = sec.course_id LEFT JOIN Enrollment e ON e.section_id = sec.section_id LEFT JOIN Waitlist w ON w.section_id = sec.section_id GROUP BY sec.section_id;",
    "CREATE VIEW v_waitlist_queue AS SELECT w.waitlist_id, w.section_id, c.course_id, c.course_name, sec.semester, sec.year, w.student_id, s.first_name || ' ' || s.last_name AS student_name, w.requested_at FROM Waitlist w JOIN Student s ON s.student_id = w.student_id JOIN Section sec ON sec.section_id = w.section_id JOIN Course c ON c.course_id = sec.course_id ORDER BY w.section_id ASC, w.requested_at ASC, w.waitlist_id ASC;",
    "CREATE TRIGGER trg_check_capacity BEFORE INSERT ON Enrollment FOR EACH ROW BEGIN SELECT RAISE(ABORT, 'Section is full. Add student to Waitlist instead.') WHERE (SELECT COUNT(*) FROM Enrollment WHERE section_id = NEW.section_id) >= (SELECT class_capacity FROM Section WHERE section_id = NEW.section_id); END;",
    "CREATE TRIGGER trg_promote_waitlist AFTER DELETE ON Enrollment FOR EACH ROW WHEN EXISTS (SELECT 1 FROM Waitlist WHERE section_id = OLD.section_id) BEGIN INSERT INTO Enrollment (enrollment_id, grade, section_id, student_id) SELECT 'ENR-W' || (SELECT COALESCE(MAX(rowid), 0) + 1 FROM Enrollment), NULL, section_id, student_id FROM Waitlist WHERE section_id = OLD.section_id ORDER BY requested_at ASC, waitlist_id ASC LIMIT 1; DELETE FROM Waitlist WHERE waitlist_id = (SELECT waitlist_id FROM Waitlist WHERE section_id = OLD.section_id ORDER BY requested_at ASC, waitlist_id ASC LIMIT 1); END;",
    "CREATE TRIGGER trg_recalc_gpa_insert AFTER INSERT ON Enrollment FOR EACH ROW WHEN NEW.grade IS NOT NULL BEGIN UPDATE Student SET gpa = (SELECT ROUND(SUM(CASE e.grade WHEN 'A' THEN 4.0 WHEN 'B+' THEN 3.5 WHEN 'B-' THEN 3.0 WHEN 'C+' THEN 2.5 WHEN 'C-' THEN 2.0 WHEN 'D' THEN 1.0 WHEN 'F' THEN 0.0 END * c.credits) * 1.0 / SUM(c.credits), 2) FROM Enrollment e JOIN Section sec ON sec.section_id = e.section_id JOIN Course c ON c.course_id = sec.course_id WHERE e.student_id = NEW.student_id AND e.grade IS NOT NULL AND e.rowid = (SELECT MAX(e2.rowid) FROM Enrollment e2 JOIN Section sec2 ON sec2.section_id = e2.section_id WHERE e2.student_id = e.student_id AND sec2.course_id = c.course_id AND e2.grade IS NOT NULL)) WHERE student_id = NEW.student_id; END;",
    "CREATE TRIGGER trg_recalc_gpa_update AFTER UPDATE OF grade ON Enrollment FOR EACH ROW WHEN OLD.grade IS NOT NULL OR NEW.grade IS NOT NULL BEGIN UPDATE Student SET gpa = (SELECT ROUND(SUM(CASE e.grade WHEN 'A' THEN 4.0 WHEN 'B+' THEN 3.5 WHEN 'B-' THEN 3.0 WHEN 'C+' THEN 2.5 WHEN 'C-' THEN 2.0 WHEN 'D' THEN 1.0 WHEN 'F' THEN 0.0 END * c.credits) * 1.0 / SUM(c.credits), 2) FROM Enrollment e JOIN Section sec ON sec.section_id = e.section_id JOIN Course c ON c.course_id = sec.course_id WHERE e.student_id = NEW.student_id AND e.grade IS NOT NULL AND e.rowid = (SELECT MAX(e2.rowid) FROM Enrollment e2 JOIN Section sec2 ON sec2.section_id = e2.section_id WHERE e2.student_id = e.student_id AND sec2.course_id = c.course_id AND e2.grade IS NOT NULL)) WHERE student_id = NEW.student_id; END;",
    "CREATE TRIGGER trg_recalc_gpa_delete AFTER DELETE ON Enrollment FOR EACH ROW WHEN OLD.grade IS NOT NULL BEGIN UPDATE Student SET gpa = (SELECT ROUND(SUM(CASE e.grade WHEN 'A' THEN 4.0 WHEN 'B+' THEN 3.5 WHEN 'B-' THEN 3.0 WHEN 'C+' THEN 2.5 WHEN 'C-' THEN 2.0 WHEN 'D' THEN 1.0 WHEN 'F' THEN 0.0 END * c.credits) * 1.0 / SUM(c.credits), 2) FROM Enrollment e JOIN Section sec ON sec.section_id = e.section_id JOIN Course c ON c.course_id = sec.course_id WHERE e.student_id = OLD.student_id AND e.grade IS NOT NULL AND e.rowid = (SELECT MAX(e2.rowid) FROM Enrollment e2 JOIN Section sec2 ON sec2.section_id = e2.section_id WHERE e2.student_id = e.student_id AND sec2.course_id = c.course_id AND e2.grade IS NOT NULL)) WHERE student_id = OLD.student_id; END;"
  ].join("\n");
}
