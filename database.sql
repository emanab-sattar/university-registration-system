PRAGMA foreign_keys = ON;

-- 1. Core tables (from CSC302 project report)
CREATE TABLE Department (
  dept_id VARCHAR(10) PRIMARY KEY,
  dept_name VARCHAR(100) NOT NULL
);

CREATE TABLE Course (
  course_id VARCHAR(10) PRIMARY KEY,
  course_name VARCHAR(100) NOT NULL,
  credits INT NOT NULL,
  prerequisite_id VARCHAR(10),
  course_level VARCHAR(10) NOT NULL,
  dept_id VARCHAR(10),
  CONSTRAINT chk_course_level CHECK (course_level IN ('Level 1', 'Level 2', 'Level 3')),
  CONSTRAINT chk_no_self_prerequisite CHECK (course_id <> prerequisite_id),
  FOREIGN KEY (dept_id) REFERENCES Department(dept_id) ON DELETE SET NULL,
  FOREIGN KEY (prerequisite_id) REFERENCES Course(course_id) ON DELETE SET NULL
);

CREATE TABLE Instructor (
  instructor_id VARCHAR(10) PRIMARY KEY,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(50) NOT NULL,
  email VARCHAR(100) NOT NULL UNIQUE,
  dept_id VARCHAR(10),
  CONSTRAINT chk_instructor_email_format CHECK (email LIKE '%@instructor.adu.ac.ae'),
  FOREIGN KEY (dept_id) REFERENCES Department(dept_id) ON DELETE SET NULL
);

CREATE TABLE Section (
  section_id VARCHAR(10) PRIMARY KEY,
  semester VARCHAR(50) NOT NULL,
  year INT NOT NULL,
  days VARCHAR(50) NOT NULL,
  time_slot VARCHAR(50) NOT NULL,
  class_capacity INT NOT NULL,
  room_number VARCHAR(50) NOT NULL,
  course_id VARCHAR(10) NOT NULL,
  instructor_id VARCHAR(10),
  CONSTRAINT chk_semester_season CHECK (semester IN ('Fall', 'Spring', 'Summer')),
  CONSTRAINT chk_capacity CHECK (class_capacity BETWEEN 5 AND 200),
  CONSTRAINT chk_time_format CHECK (time_slot LIKE '%:%-%:%'),
  CONSTRAINT chk_realistic_year CHECK (year BETWEEN 2020 AND 2027),
  FOREIGN KEY (course_id) REFERENCES Course(course_id) ON DELETE CASCADE,
  FOREIGN KEY (instructor_id) REFERENCES Instructor(instructor_id) ON DELETE SET NULL,
  CONSTRAINT uq_room_schedule UNIQUE (semester, year, days, time_slot, room_number),
  CONSTRAINT uq_instructor_schedule UNIQUE (semester, year, days, time_slot, instructor_id)
);

CREATE TABLE Student (
  student_id VARCHAR(10) PRIMARY KEY,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL UNIQUE,
  dept_id VARCHAR(10),
  gpa DECIMAL(3,2),
  CONSTRAINT chk_gpa_range CHECK (gpa IS NULL OR (gpa >= 0.00 AND gpa <= 4.50)),
  CONSTRAINT chk_student_email_format CHECK (email LIKE '%@students.adu.ac.ae'),
  FOREIGN KEY (dept_id) REFERENCES Department(dept_id) ON DELETE SET NULL
);

CREATE TABLE Enrollment (
  enrollment_id VARCHAR(10) PRIMARY KEY,
  grade VARCHAR(2),
  section_id VARCHAR(10) NOT NULL,
  student_id VARCHAR(10) NOT NULL,
  CONSTRAINT chk_grade_entries CHECK (grade IS NULL OR grade IN ('A', 'B+', 'B-', 'C+', 'C-', 'D', 'F')),
  FOREIGN KEY (section_id) REFERENCES Section(section_id) ON DELETE CASCADE,
  FOREIGN KEY (student_id) REFERENCES Student(student_id) ON DELETE CASCADE,
  CONSTRAINT uq_student_section_enrollment UNIQUE (student_id, section_id)
);

-- 2. Waitlist table for full sections
CREATE TABLE Waitlist (
  waitlist_id VARCHAR(10) PRIMARY KEY,
  section_id VARCHAR(10) NOT NULL,
  student_id VARCHAR(10) NOT NULL,
  requested_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (section_id) REFERENCES Section(section_id) ON DELETE CASCADE,
  FOREIGN KEY (student_id) REFERENCES Student(student_id) ON DELETE CASCADE,
  CONSTRAINT uq_waitlist_entry UNIQUE (section_id, student_id)
);

-- 3. Sample data
INSERT INTO Department (dept_id, dept_name) VALUES
  ('CSC', 'Computer Science'),
  ('MTT', 'Mathematics'),
  ('ENG', 'Engineering'),
  ('PHY', 'Physics'),
  ('CHEM', 'Chemistry'),
  ('BIO', 'Biology'),
  ('ECON', 'Economics'),
  ('ACCT', 'Accounting'),
  ('FIN', 'Finance'),
  ('POLS', 'Political Sciences');

INSERT INTO Course (course_id, course_name, credits, prerequisite_id, course_level, dept_id) VALUES
  ('CSC101', 'Computer Programming', 3, NULL, 'Level 1', 'CSC'),
  ('CSC102', 'Programming 2', 3, 'CSC101', 'Level 2', 'CSC'),
  ('CSC201', 'Database Management Systems', 3, 'CSC102', 'Level 2', 'CSC'),
  ('CSC205', 'Web Application Development', 3, 'CSC101', 'Level 2', 'CSC'),
  ('CSC301', 'Operating Systems', 3, 'CSC102', 'Level 3', 'CSC'),
  ('MTT201', 'Calculus 1', 3, NULL, 'Level 1', 'MTT'),
  ('MTT202', 'Calculus 2', 3, 'MTT201', 'Level 2', 'MTT'),
  ('MTT204', 'Linear Algebra', 3, 'MTT201', 'Level 2', 'MTT'),
  ('ENG305', 'Data Structures and Algorithms', 5, 'CSC102', 'Level 3', 'ENG'),
  ('ENG101', 'Engineering Design', 3, NULL, 'Level 1', 'ENG'),
  ('PHYS401', 'Physics 1', 3, NULL, 'Level 1', 'PHY'),
  ('PHYS402', 'Physics 1 Lab', 1, NULL, 'Level 2', 'PHY'),
  ('CHEM101', 'General Chemistry', 3, NULL, 'Level 1', 'CHEM'),
  ('BIO101', 'Principles of Biology', 3, NULL, 'Level 1', 'BIO'),
  ('ECON101', 'Intro to Economics', 3, NULL, 'Level 1', 'ECON'),
  ('ACCT101', 'Foundations of Accounting', 3, NULL, 'Level 1', 'ACCT'),
  ('FIN201', 'The Fundamentals of Finance', 3, NULL, 'Level 1', 'FIN'),
  ('POLS101', 'Intro to Political Science', 3, NULL, 'Level 1', 'POLS');

INSERT INTO Instructor (instructor_id, first_name, last_name, email, dept_id) VALUES
  ('INS01', 'Sarah', 'Noor', 'sarahnoor@instructor.adu.ac.ae', 'CSC'),
  ('INS02', 'Hareem', 'Iqbal', 'hareemiqbal@instructor.adu.ac.ae', 'MTT'),
  ('INS03', 'Haider', 'Ikram', 'haiderikram@instructor.adu.ac.ae', 'CSC'),
  ('INS04', 'Muhammad', 'Farooq', 'muhammadfarooq@instructor.adu.ac.ae', 'MTT'),
  ('INS05', 'Hasna', 'Murad', 'hasnamurad@instructor.adu.ac.ae', 'PHY'),
  ('INS06', 'Waleed', 'Alfanzah', 'waleedalfanzah@instructor.adu.ac.ae', 'PHY'),
  ('INS07', 'Aashir', 'Ghazanfar', 'aashirghazanfar@instructor.adu.ac.ae', 'ECON'),
  ('INS08', 'Eda', 'Hernandez', 'edahernandez@instructor.adu.ac.ae', 'ACCT'),
  ('INS09', 'Khadija', 'Arslan', 'khadijaarslan@instructor.adu.ac.ae', 'FIN'),
  ('INS10', 'Huslen', 'Byambasuren', 'huslenbyambasuren@instructor.adu.ac.ae', 'ENG'),
  ('INS11', 'Nadia', 'Al-Khaled', 'nadiaalkhaled@instructor.adu.ac.ae', 'CSC'),
  ('INS12', 'Tariq', 'Mansour', 'tariqmansour@instructor.adu.ac.ae', 'CHEM'),
  ('INS13', 'Layla', 'Haddad', 'laylahaddad@instructor.adu.ac.ae', 'BIO'),
  ('INS14', 'Rami', 'Khoury', 'ramikhoury@instructor.adu.ac.ae', 'POLS');

INSERT INTO Section (section_id, semester, year, days, time_slot, class_capacity, room_number, course_id, instructor_id) VALUES
  ('SEC01', 'Fall', 2026, 'Mon/Fri', '09:00 - 10:00', 30, 'Room 101', 'CSC101', 'INS01'),
  ('SEC02', 'Fall', 2026, 'Tues/Thurs', '10:30 - 12:00', 35, 'Room 204', 'MTT201', 'INS02'),
  ('SEC03', 'Fall', 2026, 'Mon/Wed', '13:00 - 14:30', 25, 'Lab 3', 'CSC102', 'INS03'),
  ('SEC04', 'Fall', 2026, 'Tues/Thurs', '09:00 - 10:30', 40, 'Room 105', 'MTT202', 'INS04'),
  ('SEC05', 'Fall', 2026, 'Mon/Wed', '11:00 - 12:00', 50, 'Auditorium A', 'PHYS401', 'INS05'),
  ('SEC06', 'Spring', 2026, 'Tues/Thurs', '14:00 - 15:30', 30, 'Lab 1', 'PHYS402', 'INS06'),
  ('SEC07', 'Spring', 2026, 'Mon/Wed', '10:00 - 11:00', 45, 'Room 302', 'ECON101', 'INS07'),
  ('SEC08', 'Spring', 2026, 'Tues/Fri', '12:30 - 14:00', 35, 'Room 210', 'ACCT101', 'INS08'),
  ('SEC09', 'Spring', 2026, 'Mon/Wed', '16:00 - 17:30', 30, 'Room 102', 'FIN201', 'INS09'),
  ('SEC10', 'Spring', 2026, 'Tues/Fri', '16:00 - 17:30', 40, 'Room 405', 'ENG305', 'INS10'),
  ('SEC11', 'Spring', 2026, 'Mon/Wed', '14:00 - 15:30', 5, 'Lab 2', 'CSC101', 'INS01'),
  ('SEC12', 'Fall', 2026, 'Mon/Fri', '09:00 - 10:00', 25, 'Lab 4', 'CSC205', 'INS11'),
  ('SEC13', 'Spring', 2026, 'Tues/Thurs', '10:30 - 12:00', 25, 'Lab 3', 'CSC205', 'INS03'),
  ('SEC14', 'Spring', 2026, 'Mon/Wed', '11:00 - 12:00', 30, 'Lab 4', 'CSC201', 'INS11'),
  ('SEC15', 'Spring', 2026, 'Tues/Thurs', '12:30 - 14:00', 5, 'Lab 5', 'CSC301', 'INS03'),
  ('SEC16', 'Spring', 2026, 'Mon/Fri', '10:30 - 12:00', 35, 'Room 204', 'MTT204', 'INS02'),
  ('SEC17', 'Fall', 2026, 'Mon/Wed', '16:00 - 17:30', 30, 'Room 301', 'ENG101', 'INS10'),
  ('SEC18', 'Fall', 2026, 'Tues/Thurs', '13:00 - 14:30', 30, 'Lab 2', 'CHEM101', 'INS12'),
  ('SEC19', 'Spring', 2026, 'Mon/Fri', '11:00 - 12:00', 35, 'Lab 1', 'BIO101', 'INS13'),
  ('SEC20', 'Spring', 2026, 'Tues/Thurs', '16:00 - 17:30', 40, 'Room 105', 'POLS101', 'INS14');

INSERT INTO Student (student_id, first_name, last_name, email, dept_id, gpa) VALUES
  ('STU101', 'Omar', 'Al-Farsi', 'STU101@students.adu.ac.ae', 'CSC', 3.75),
  ('STU102', 'Yusuf', 'Al-Rashid', 'STU102@students.adu.ac.ae', 'CSC', 4.00),
  ('STU103', 'Ibrahim', 'Hassan', 'STU103@students.adu.ac.ae', 'MTT', 3.50),
  ('STU104', 'Fatima', 'Al-Zahra', 'STU104@students.adu.ac.ae', 'ENG', 2.00),
  ('STU105', 'Aisha', 'Malik', 'STU105@students.adu.ac.ae', 'PHY', NULL),
  ('STU106', 'Maryam', 'Qureshi', 'STU106@students.adu.ac.ae', 'ECON', 3.00),
  ('STU107', 'Zainab', 'Hussain', 'STU107@students.adu.ac.ae', 'ACCT', 2.00),
  ('STU108', 'Ali', 'Al-Mansouri', 'STU108@students.adu.ac.ae', 'FIN', 4.00),
  ('STU109', 'Khalid', 'Nasser', 'STU109@students.adu.ac.ae', 'POLS', NULL),
  ('STU110', 'Noor', 'Al-Amin', 'STU110@students.adu.ac.ae', 'CSC', NULL),
  ('STU111', 'Zayd', 'Al-Harbi', 'STU111@students.adu.ac.ae', 'CSC', 3.83),
  ('STU112', 'Lina', 'Darwish', 'STU112@students.adu.ac.ae', 'CSC', 3.50),
  ('STU113', 'Hamza', 'Saleh', 'STU113@students.adu.ac.ae', 'ENG', 2.75),
  ('STU114', 'Sara', 'Al-Nuaimi', 'STU114@students.adu.ac.ae', 'MTT', 3.75),
  ('STU115', 'Tariq', 'Zayed', 'STU115@students.adu.ac.ae', 'CHEM', 3.50),
  ('STU116', 'Maya', 'Bazzi', 'STU116@students.adu.ac.ae', 'BIO', 4.00),
  ('STU117', 'Bilal', 'Karam', 'STU117@students.adu.ac.ae', 'ECON', 3.00),
  ('STU118', 'Hana', 'Al-Suwaidi', 'STU118@students.adu.ac.ae', 'FIN', 3.50);

INSERT INTO Enrollment (enrollment_id, grade, section_id, student_id) VALUES
  ('ENR01', 'A', 'SEC01', 'STU101'),
  ('ENR02', 'B+', 'SEC02', 'STU101'),
  ('ENR03', 'A', 'SEC01', 'STU102'),
  ('ENR04', 'F', 'SEC05', 'STU104'),
  ('ENR05', NULL, 'SEC06', 'STU105'),
  ('ENR06', 'B-', 'SEC07', 'STU106'),
  ('ENR07', 'C-', 'SEC08', 'STU107'),
  ('ENR08', 'A', 'SEC09', 'STU108'),
  ('ENR09', NULL, 'SEC10', 'STU109'),
  ('ENR10', 'B+', 'SEC03', 'STU103'),
  ('ENR11', NULL, 'SEC11', 'STU103'),
  ('ENR12', NULL, 'SEC11', 'STU104'),
  ('ENR13', NULL, 'SEC11', 'STU105'),
  ('ENR14', NULL, 'SEC11', 'STU106'),
  ('ENR15', NULL, 'SEC11', 'STU107'),
  ('ENR16', 'A', 'SEC17', 'STU104'),
  ('ENR17', 'A', 'SEC15', 'STU102'),
  ('ENR18', 'B+', 'SEC15', 'STU111'),
  ('ENR19', 'A', 'SEC15', 'STU112'),
  ('ENR20', 'B-', 'SEC15', 'STU113'),
  ('ENR21', NULL, 'SEC15', 'STU114'),
  ('ENR22', 'A', 'SEC01', 'STU111'),
  ('ENR23', 'A', 'SEC03', 'STU111'),
  ('ENR24', 'B+', 'SEC03', 'STU112'),
  ('ENR25', 'A', 'SEC13', 'STU102'),
  ('ENR26', 'B-', 'SEC14', 'STU112'),
  ('ENR27', 'B+', 'SEC04', 'STU114'),
  ('ENR28', 'A', 'SEC16', 'STU114'),
  ('ENR29', 'B+', 'SEC18', 'STU115'),
  ('ENR30', 'A', 'SEC19', 'STU116'),
  ('ENR31', 'B-', 'SEC07', 'STU117'),
  ('ENR32', NULL, 'SEC20', 'STU109'),
  ('ENR33', 'B+', 'SEC09', 'STU118'),
  ('ENR34', 'C+', 'SEC17', 'STU113');

INSERT INTO Waitlist (waitlist_id, section_id, student_id, requested_at) VALUES
  ('WL01', 'SEC11', 'STU108', '2026-08-20 09:15:00'),
  ('WL02', 'SEC11', 'STU111', '2026-08-20 10:05:00'),
  ('WL03', 'SEC11', 'STU112', '2026-08-20 11:30:00'),
  ('WL04', 'SEC15', 'STU110', '2026-08-21 08:45:00');

-- 4. SQL Views for section capacity and waitlist queue
CREATE VIEW v_section_load AS
SELECT
  sec.section_id,
  sec.course_id,
  c.course_name,
  c.dept_id,
  sec.semester,
  sec.year,
  sec.days,
  sec.time_slot,
  sec.room_number,
  sec.class_capacity,
  COUNT(DISTINCT e.enrollment_id) AS enrolled_count,
  COUNT(DISTINCT w.waitlist_id) AS waitlist_count,
  sec.class_capacity - COUNT(DISTINCT e.enrollment_id) AS open_seats,
  CASE
    WHEN COUNT(DISTINCT e.enrollment_id) >= sec.class_capacity THEN 'FULL'
    ELSE 'OPEN'
  END AS status
FROM Section sec
JOIN Course c ON c.course_id = sec.course_id
LEFT JOIN Enrollment e ON e.section_id = sec.section_id
LEFT JOIN Waitlist w ON w.section_id = sec.section_id
GROUP BY sec.section_id;

CREATE VIEW v_waitlist_queue AS
SELECT
  w.waitlist_id,
  w.section_id,
  c.course_id,
  c.course_name,
  sec.semester,
  sec.year,
  w.student_id,
  s.first_name || ' ' || s.last_name AS student_name,
  w.requested_at
FROM Waitlist w
JOIN Student s ON s.student_id = w.student_id
JOIN Section sec ON sec.section_id = w.section_id
JOIN Course c ON c.course_id = sec.course_id
ORDER BY w.section_id ASC, w.requested_at ASC, w.waitlist_id ASC;

-- 5. Triggers for capacity guard, waitlist auto-promotion, and credit-weighted GPA

-- Stop any raw SQL insert if a section has reached class_capacity
CREATE TRIGGER trg_check_capacity
BEFORE INSERT ON Enrollment
FOR EACH ROW
BEGIN
  SELECT RAISE(ABORT, 'Section is full. Add student to Waitlist instead.')
  WHERE (
    SELECT COUNT(*)
    FROM Enrollment
    WHERE section_id = NEW.section_id
  ) >= (
    SELECT class_capacity
    FROM Section
    WHERE section_id = NEW.section_id
  );
END;

-- Automatically promote the next student from Waitlist when an enrollment is deleted
CREATE TRIGGER trg_promote_waitlist
AFTER DELETE ON Enrollment
FOR EACH ROW
WHEN EXISTS (SELECT 1 FROM Waitlist WHERE section_id = OLD.section_id)
BEGIN
  INSERT INTO Enrollment (enrollment_id, grade, section_id, student_id)
  SELECT
    'ENR-W' || (SELECT COALESCE(MAX(rowid), 0) + 1 FROM Enrollment),
    NULL,
    section_id,
    student_id
  FROM Waitlist
  WHERE section_id = OLD.section_id
  ORDER BY requested_at ASC, waitlist_id ASC
  LIMIT 1;

  DELETE FROM Waitlist
  WHERE waitlist_id = (
    SELECT waitlist_id
    FROM Waitlist
    WHERE section_id = OLD.section_id
    ORDER BY requested_at ASC, waitlist_id ASC
    LIMIT 1
  );
END;

-- Recalculate student GPA (weighted by course credits, using latest attempt per course) when a graded enrollment is inserted
CREATE TRIGGER trg_recalc_gpa_insert
AFTER INSERT ON Enrollment
FOR EACH ROW
WHEN NEW.grade IS NOT NULL
BEGIN
  UPDATE Student
  SET gpa = (
    SELECT ROUND(
      SUM(
        CASE e.grade
          WHEN 'A'  THEN 4.0
          WHEN 'B+' THEN 3.5
          WHEN 'B-' THEN 3.0
          WHEN 'C+' THEN 2.5
          WHEN 'C-' THEN 2.0
          WHEN 'D'  THEN 1.0
          WHEN 'F'  THEN 0.0
        END * c.credits
      ) * 1.0 / SUM(c.credits),
      2
    )
    FROM Enrollment e
    JOIN Section sec ON sec.section_id = e.section_id
    JOIN Course c ON c.course_id = sec.course_id
    WHERE e.student_id = NEW.student_id
      AND e.grade IS NOT NULL
      AND e.rowid = (
        SELECT MAX(e2.rowid)
        FROM Enrollment e2
        JOIN Section sec2 ON sec2.section_id = e2.section_id
        WHERE e2.student_id = e.student_id
          AND sec2.course_id = c.course_id
          AND e2.grade IS NOT NULL
      )
  )
  WHERE student_id = NEW.student_id;
END;

-- Recalculate student GPA (latest attempt per course) when an enrollment grade is updated
CREATE TRIGGER trg_recalc_gpa_update
AFTER UPDATE OF grade ON Enrollment
FOR EACH ROW
WHEN OLD.grade IS NOT NULL OR NEW.grade IS NOT NULL
BEGIN
  UPDATE Student
  SET gpa = (
    SELECT ROUND(
      SUM(
        CASE e.grade
          WHEN 'A'  THEN 4.0
          WHEN 'B+' THEN 3.5
          WHEN 'B-' THEN 3.0
          WHEN 'C+' THEN 2.5
          WHEN 'C-' THEN 2.0
          WHEN 'D'  THEN 1.0
          WHEN 'F'  THEN 0.0
        END * c.credits
      ) * 1.0 / SUM(c.credits),
      2
    )
    FROM Enrollment e
    JOIN Section sec ON sec.section_id = e.section_id
    JOIN Course c ON c.course_id = sec.course_id
    WHERE e.student_id = NEW.student_id
      AND e.grade IS NOT NULL
      AND e.rowid = (
        SELECT MAX(e2.rowid)
        FROM Enrollment e2
        JOIN Section sec2 ON sec2.section_id = e2.section_id
        WHERE e2.student_id = e.student_id
          AND sec2.course_id = c.course_id
          AND e2.grade IS NOT NULL
      )
  )
  WHERE student_id = NEW.student_id;
END;

-- Recalculate student GPA (latest attempt per course) when a graded enrollment is deleted
CREATE TRIGGER trg_recalc_gpa_delete
AFTER DELETE ON Enrollment
FOR EACH ROW
WHEN OLD.grade IS NOT NULL
BEGIN
  UPDATE Student
  SET gpa = (
    SELECT ROUND(
      SUM(
        CASE e.grade
          WHEN 'A'  THEN 4.0
          WHEN 'B+' THEN 3.5
          WHEN 'B-' THEN 3.0
          WHEN 'C+' THEN 2.5
          WHEN 'C-' THEN 2.0
          WHEN 'D'  THEN 1.0
          WHEN 'F'  THEN 0.0
        END * c.credits
      ) * 1.0 / SUM(c.credits),
      2
    )
    FROM Enrollment e
    JOIN Section sec ON sec.section_id = e.section_id
    JOIN Course c ON c.course_id = sec.course_id
    WHERE e.student_id = OLD.student_id
      AND e.grade IS NOT NULL
      AND e.rowid = (
        SELECT MAX(e2.rowid)
        FROM Enrollment e2
        JOIN Section sec2 ON sec2.section_id = e2.section_id
        WHERE e2.student_id = e.student_id
          AND sec2.course_id = c.course_id
          AND e2.grade IS NOT NULL
      )
  )
  WHERE student_id = OLD.student_id;
END;
