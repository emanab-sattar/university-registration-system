# Smart University Course Registration System

A relational SQLite database and browser-based registration app built with SQLite (sql.js), HTML, CSS and JavaScript.

This was originally designed for CSC302: Database Management Systems (College of Engineering, Abu Dhabi University, Spring 2025-2026). It was then expanded with additional features like SQL views and triggers, an automated waitlist, a student course advisor, a GPA simulator and an admin schedule planner.

Live demo: https://emanab-sattar.github.io/university-registration-system/

## Course and Project Context

- Course: CSC302 - Database Management Systems
- Institution: Abu Dhabi University (College of Engineering)

Target users:

- Academic advisors: monitor student GPA, review completed coursework and check prerequisite status.
- Registration staff: manage departments, courses, instructors, sections, room and instructor conflicts, and seat capacity.
- Instructors: view assigned sections, schedules, rooms and enrolled students.

## Design Decisions

1. Departments are the root entity. Every student, instructor and course belongs to a department, and `Department` has no foreign keys.
2. `Department` and `Course` use natural keys (`CSC`, `CSC101`). `Enrollment` uses an artificial key (`enrollment_id`) with `UNIQUE (student_id, section_id)` so a student can't enroll in the same section twice.
3. `Course` is the catalog entry (title, credits, level, prerequisite). `Section` is a scheduled offering of it (semester, year, days, time, room, capacity, instructor).
4. `Enrollment` resolves the many-to-many relationship between students and sections and stores the grade.
5. Prerequisites are a self-reference: `Course.prerequisite_id` points to another course, with `CHECK (course_id <> prerequisite_id)`.
6. Tables are created in foreign-key order: `Department` → `Instructor`, `Student`, `Course` → `Section` → `Enrollment`, `Waitlist`.

## Normalization

The schema is in Third Normal Form (3NF).

- 1NF: every value is atomic. A student taking three classes has three rows in `Enrollment`, not three IDs in one cell.
- 2NF: every table has a single-column primary key, so there are no partial dependencies.
- 3NF: no non-key column depends on another non-key column. For example, `Student` stores only `dept_id`, not `dept_name`, so renaming a department changes one row.

## Entity Relationship Diagram

```mermaid
erDiagram
    DEPARTMENT ||--o{ COURSE : offers
    DEPARTMENT ||--o{ INSTRUCTOR : employs
    DEPARTMENT ||--o{ STUDENT : enrolls
    COURSE ||--o| COURSE : prerequisite
    COURSE ||--o{ SECTION : scheduled_as
    INSTRUCTOR ||--o{ SECTION : teaches
    SECTION ||--o{ ENROLLMENT : contains
    STUDENT ||--o{ ENROLLMENT : registers_for
    SECTION ||--o{ WAITLIST : queues
    STUDENT ||--o{ WAITLIST : waits_in
```

## Schema and Constraints

| Table | Primary Key | Constraints | On Delete |
| :--- | :--- | :--- | :--- |
| Department | `dept_id` | `dept_name NOT NULL` | - |
| Course | `course_id` | level is Level 1-3, no self-prerequisite | `dept_id`, `prerequisite_id` set to NULL |
| Instructor | `instructor_id` | unique email ending in `@instructor.adu.ac.ae` | `dept_id` set to NULL |
| Student | `student_id` | unique email ending in `@students.adu.ac.ae`, GPA 0.00-4.50 | `dept_id` set to NULL |
| Section | `section_id` | Fall/Spring/Summer, year 2020-2027, capacity 5-200, no exact duplicate room or instructor slot | course cascades, instructor set to NULL |
| Enrollment | `enrollment_id` | grade A to F or NULL, unique student + section | cascades from section and student |
| Waitlist | `waitlist_id` | unique student + section, `requested_at` timestamp | cascades from section and student |

CASCADE is used where a row means nothing without its parent: deleting a course removes its sections, and deleting a student removes their enrollments. SET NULL is used where history should be kept: deleting a department or instructor leaves students, courses and sections in place.

## Views and Triggers

Views:

- `v_section_load`: enrolled count, waitlist count, open seats and FULL/OPEN status for every section.
- `v_waitlist_queue`: the waitlist in first-come, first-served order.

Triggers:

- `trg_check_capacity`: blocks a new enrollment if the section is full.
- `trg_promote_waitlist`: when an enrollment is deleted, moves the first waitlisted student into that section.
- `trg_recalc_gpa_insert`, `trg_recalc_gpa_update`, `trg_recalc_gpa_delete`: recalculate the student's credit-weighted GPA whenever a grade changes. Only the latest attempt of each course counts, so a retake replaces the old grade.

## Features

The app uses sql.js (SQLite compiled to WebAssembly), so the whole database runs in the browser with no server.

1. Load and export: load the sample database, upload a `.db` file, or download your changes as a `.db` file.
2. Dashboard and CRUD: record counts, recent enrollments, top students, and view/add/update/delete tabs for every table.
3. Validation: blocks schedule clashes (including partial overlaps like Mon/Wed vs Mon/Fri, or 13:00-14:30 vs 14:00-15:30), missing prerequisites and full sections, with a one-click option to join the waitlist.
4. Waitlist: queue positions per section and live seat availability.
5. Student Advisor: a student's history plus which sections they can take next, and why others are blocked.
6. GPA Simulator: previews how a new or retaken course would change the GPA without saving anything.
7. Admin Planner: lists full sections and finds rooms and instructors that are free at a chosen time.
8. Query Runner: run any SQL, with 11 shortcut queries.

## Try the Extra Features

After clicking Load Sample Database:

- **Waitlist:** SEC11 is full and STU108 is first in line. Go to Enrollments → Remove, delete ENR11, then check the Waitlist page. STU108 gets moved into the class automatically.

  Removing ENR11 (the app confirms the enrollment was deleted and the next waitlisted student was moved in):

  <img width="1592" height="212" alt="ENR11 removed and waitlist promoted" src="https://github.com/user-attachments/assets/108f48a8-6a69-4448-96a1-5d0c6392f8cc" />

  Query result: STU108 is now enrolled in SEC11:

  <img width="1556" height="331" alt="SEC11 after STU108 was promoted" src="https://github.com/user-attachments/assets/36593ac2-36f1-40a0-b961-de3f35258b99" />

- **Student Advisor:** Pick STU101. They passed CSC101, so CSC102 shows as ready to enroll.

  <img width="1602" height="807" alt="Student Advisor for STU101" src="https://github.com/user-attachments/assets/9db06f43-548f-4557-9209-cdd31c68cac1" />

- **GPA Simulator:** Pick STU104. She has an F in PHYS401 and an A in ENG101 (both 3 credits), so her GPA is 2.0.

  Retake example: choose PHYS401 with grade A. The retake replaces the F, so the GPA becomes (12 + 12) ÷ 6 = **4.0**.

  <img width="1592" height="791" alt="GPA retake preview" src="https://github.com/user-attachments/assets/2cf9c25c-e17e-494f-b475-c4fcf664b9a0" />

  New course example: choose CHEM101 with grade A. This adds 3 new credits and the F stays, so the GPA becomes (0 + 12 + 12) ÷ 9 = **2.67**.

  <img width="1590" height="782" alt="GPA new course preview" src="https://github.com/user-attachments/assets/d7346088-4ba6-42ae-b2e6-ba27f61bea56" />

- **Admin Planner:** The top table lists sections that are full like SEC11 (full, with students waiting). To find a slot for an extra section, choose **Spring 2026, Mon/Fri, 13:00 - 14:30** and click Find Free Slots. Lab 2 and Sarah Noor are excluded. SEC11 runs Mon/Wed 14:00 - 15:30, which shares Monday and overlaps 14:00 - 14:30.

  <img width="1617" height="657" alt="Admin Planner free slots" src="https://github.com/user-attachments/assets/1a065b97-351f-4739-af3e-ccf8bd9858f3" />

## Project Files

- `index.html`: page layout and forms
- `style.css`: styling
- `app.js`: JavaScript that connects the page to the database
- `database.sql`: tables, sample data, views and triggers
- `university.db`: ready-made database file you can upload
- `README.md`: this file

## How to Run

Option 1: open the live demo at https://emanab-sattar.github.io/university-registration-system/

Option 2: run it on your computer

1. Click the green Code button on this repo and choose Download ZIP.
2. Unzip the folder.
3. Double-click `index.html` to open it in your browser.
4. Click Load Sample Database, or upload `university.db`.

## Limitations

- No automatic saving. The database lives in the browser's memory, so changes are lost on refresh unless you download the `.db` file.
- No login or user roles. Anyone using the app can view and edit everything.
- One prerequisite per course, so courses that need two prerequisites can't be modelled.
- Needs internet, because sql.js and the fonts load from a CDN.
