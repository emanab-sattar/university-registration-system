# Smart University Course Registration System

A relational SQLite database and browser-based university registration application built with **SQLite (`sql.js`)**, **HTML5**, **CSS3**, and **vanilla JavaScript**.

Originally designed and documented for **CSC302: Database Management Systems** (College of Engineering, Abu Dhabi University, Spring 2025-2026), and later expanded with SQL views, SQLite triggers, an automated waitlist, a student course advisor, a GPA simulator, and an admin schedule planner.

---

## Course & Project Context

- **Course:** CSC302 - Database Management Systems
- **Institution:** Abu Dhabi University (College of Engineering)
- **Instructor:** Dr. Shehzad Ashraf
- **Project Contributors:** Eman Abdul Sattar, Omme Farwa, Hauwa Heshma Ishaq Nabayi
- **Target Users:**
  - **Academic Advisors:** Monitor student GPA, review completed coursework, and verify prerequisite eligibility.
  - **Registration Staff:** Manage departments, courses, instructors, class sections, room/instructor conflicts, and seat capacity.
  - **Instructors:** View assigned sections, schedules, rooms, and enrolled student rosters.

---

## Business Rules & Database Design Decisions

The database enforces day-to-day university registration rules directly at the schema level:

1. **Departments as the Root Entity:** Every student, instructor, and course belongs to a department (`Department` has no foreign keys and sits at the top of the dependency chain).
2. **Natural vs. Artificial Primary Keys:**
   - `Department` (`dept_id`) and `Course` (`course_id`) use meaningful **natural keys** (e.g., `CSC`, `CSC101`).
   - `Enrollment` uses a dedicated **artificial key** (`enrollment_id`) instead of a heavy composite primary key, paired with `UNIQUE (student_id, section_id)` so a student cannot enroll in the same section twice.
3. **Course vs. Section Separation:** `Course` models the catalog definition (title, credits, level, prerequisite), while `Section` models each scheduled offering (`Fall`/`Spring`/`Summer`, year, days, time slot, room, capacity, instructor).
4. **Resolving Many-to-Many (M:M):** A student can enroll in many sections and a section holds many students. `Enrollment` resolves this M:M relationship into two `1:M` relationships and stores `grade` as intersection data.
5. **Recursive (Self-Referencing) Prerequisites:** `Course.prerequisite_id` references `Course.course_id` (`0..1`), allowing introductory-to-advanced course chains without an extra table, guarded by `CHECK (course_id <> prerequisite_id)`.
6. **Practical Entity Separation (Supertype/Subtype Tradeoff):** Although `Student` and `Instructor` share personal fields (`first_name`, `last_name`, `email`, `dept_id`), keeping them as separate tables avoids unnecessary 3-table joins and keeps student-only attributes (`gpa`) clean.
7. **Strict Table Creation Order:** Tables are created top-down based on foreign-key dependencies:
   `Department` -> (`Instructor`, `Student`, `Course`) -> `Section` -> (`Enrollment`, `Waitlist`).

---

## Normalization (1NF to 3NF)

The schema was engineered in **Third Normal Form (3NF)** from initial modeling to eliminate redundancy and update/insert/delete anomalies:

- **First Normal Form (1NF):** All attributes are atomic with no repeating groups or multi-valued cells. For example, if a student takes three classes, `Enrollment` stores three separate rows instead of multiple section IDs in one cell.
- **Second Normal Form (2NF):** Every table has a single-column primary key, eliminating partial dependencies. Attributes like `first_name` and `last_name` depend on `student_id` in `Student`, not on `enrollment_id` in `Enrollment`.
- **Third Normal Form (3NF):** No non-key attribute depends on another non-key attribute (no transitive dependencies). For example, `Instructor` and `Student` store only `dept_id` as a foreign key rather than duplicating `dept_name`, so renaming a department only requires updating one row in `Department`.

---

## Entity Relationship Diagram (ERD)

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

---

## Physical Schema & Integrity Constraints (`database.sql`)

| Table | Primary Key | Key Columns & Constraints | Referential Integrity |
| :--- | :--- | :--- | :--- |
| **Department** | `dept_id` | `dept_name NOT NULL` | Independent root table |
| **Course** | `course_id` | `credits`, `course_level IN ('Level 1','Level 2','Level 3')`, `course_id <> prerequisite_id` | `dept_id` & `prerequisite_id` `ON DELETE SET NULL` |
| **Instructor** | `instructor_id` | `email UNIQUE` (`%@instructor.adu.ac.ae`), `first_name`, `last_name` | `dept_id` `ON DELETE SET NULL` |
| **Student** | `student_id` | `email UNIQUE` (`%@students.adu.ac.ae`), `gpa BETWEEN 0.00 AND 4.50` | `dept_id` `ON DELETE SET NULL` |
| **Section** | `section_id` | `semester IN ('Fall','Spring','Summer')`, `year BETWEEN 2020 AND 2027`, `class_capacity BETWEEN 5 AND 200`, `time_slot LIKE '%:%-%:%'`, SQL `UNIQUE` exact-slot room & instructor schedule (plus JS day/time-range overlap checks) | `course_id` `ON DELETE CASCADE`; `instructor_id` `ON DELETE SET NULL` |
| **Enrollment** | `enrollment_id` | `grade IN ('A','B+','B-','C+','C-','D','F')` (or `NULL`), `UNIQUE (student_id, section_id)` | `section_id` & `student_id` `ON DELETE CASCADE` |
| **Waitlist** | `waitlist_id` | `requested_at DEFAULT CURRENT_TIMESTAMP`, `UNIQUE (section_id, student_id)` | `section_id` & `student_id` `ON DELETE CASCADE` |

### Why Both `ON DELETE CASCADE` and `ON DELETE SET NULL` Are Used
- **`ON DELETE CASCADE`:** Deleting a `Course` automatically removes its scheduled `Section` rows, and deleting a `Section` or `Student` removes orphaned `Enrollment` and `Waitlist` rows.
- **`ON DELETE SET NULL`:** Deleting a `Department` or an `Instructor` keeps existing `Student`, `Course`, and `Section` records intact with a `NULL` reference rather than wiping out academic history or scheduled classes.

---

## Views & SQLite Triggers (Extended Features)

Beyond the core 6-table report schema, the database includes live SQL views and automatic triggers:

### SQL Views
- **`v_section_load`:** Joins `Section`, `Course`, `Enrollment`, and `Waitlist` to compute `enrolled_count`, `waitlist_count`, `open_seats`, and `'FULL'` / `'OPEN'` status for every section.
- **`v_waitlist_queue`:** Joins `Waitlist`, `Student`, `Section`, and `Course` ordered by `requested_at ASC` to maintain fair first-come, first-served positions.

### SQLite Triggers
- **`trg_check_capacity` (`BEFORE INSERT ON Enrollment`):** Blocks inserting a new enrollment if a section has already reached `class_capacity`.
- **`trg_promote_waitlist` (`AFTER DELETE ON Enrollment`):** Automatically promotes the #1 waitlisted student into `Enrollment` and removes them from `Waitlist` as soon as a seat opens in that section.
- **`trg_recalc_gpa_insert` / `trg_recalc_gpa_update` / `trg_recalc_gpa_delete`:** Automatically recalculates a student's credit-weighted `Student.gpa` (`SUM(grade_points * credits) / SUM(credits)`) using the latest graded attempt per course (`MAX(rowid)`) so retakes replace earlier attempts consistently with the GPA Simulator.

---

## Web Application Features

The front-end uses **sql.js** (SQLite compiled to WebAssembly) so the entire database runs live in the browser without needing a backend server:

1. **Database Loader & `.db` Export:** Click **Load Sample Database** to build the schema and sample rows from `database.sql`, upload a compatible `.db` / `.sqlite` file via drag-and-drop (older `.db` files automatically get `Waitlist` and views added), or download your modified database with **Download .db**.
2. **Dashboard & Entity CRUD Tabs:** View live record counts, recent enrollments, top GPA students, and dedicated `View All / Add / Update / Delete` tabs for `Students`, `Enrollments`, `Courses`, `Instructors`, `Sections`, and `Departments`.
3. **Schedule Overlap & Enrollment Validation Rules:** Checks overlapping days (e.g., `Mon/Wed` vs `Mon/Fri`) and start/end time ranges (e.g., `13:00 - 14:30` vs `14:00 - 15:30`) across section scheduling (room/instructor clashes) and student enrollment, alongside passed prerequisites (`A` through `C-`) and remaining seat capacity (with one-click **Add to Waitlist** when full).
4. **Waitlist Manager:** Displays numbered queue positions per section and live seat availability (`OPEN` vs `FULL`).
5. **Student Advisor:** Shows a student's academic history and evaluates remaining sections against prerequisites, overlapping class times, open seats, and retake recommendations (filtered by the student's major by default).
6. **What-If GPA Simulator:** Previews how an expected grade in a new or retaken course changes cumulative GPA (replacing the older attempt on retakes, matching the database triggers) without altering database tables.
7. **Admin Planner:** Highlights full/waitlisted bottleneck sections from `v_section_load` and queries existing `Section` rows for the selected term to list rooms and instructors with zero overlapping days/times.
8. **SQL Query Runner:** Execute custom `SELECT`, `JOIN`, `GROUP BY`, `PRAGMA`, or DML queries with 11 built-in shortcut buttons.

---

## Project Files

- `index.html`: Multi-panel HTML interface and forms.
- `style.css`: Dashboard, table, card, badge, and responsive layout styles.
- `app.js`: Plain JavaScript controller connecting the UI to `sql.js`.
- `database.sql`: Complete SQLite DDL, sample university dataset, views, and triggers.
- `university.db`: Pre-built SQLite database binary ready for direct upload or inspection.
- `README.md`: Project documentation.

---

## How to Run

### Option 1: Live via GitHub Pages (Recommended)
Host the repository with **GitHub Pages** (`Settings -> Pages -> Deploy from main / root`). Because it runs client-side with `sql.js`, it works immediately online with zero server setup.

### Option 2: Locally on Your Computer
1. Open the project folder in **VS Code**.
2. Start **Live Server** (or any static server such as `npx serve`).
3. Click **Load Sample Database** to explore the full dataset, or upload `university.db`.

> **Note:** Opening `index.html` directly via `file://` is also supported for testing via the built-in SQL backup copy, though serving over Live Server or GitHub Pages is recommended so `database.sql` loads directly.
