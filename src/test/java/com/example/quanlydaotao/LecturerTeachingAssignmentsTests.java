package com.example.quanlydaotao;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.Optional;
import java.util.UUID;

import org.h2.jdbcx.JdbcDataSource;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

import com.example.quanlydaotao.entity.Lecturer;
import com.example.quanlydaotao.repository.DepartmentRepository;
import com.example.quanlydaotao.repository.EmployeeRepository;
import com.example.quanlydaotao.repository.LecturerRepository;
import com.example.quanlydaotao.service.LecturerService;
import com.example.quanlydaotao.service.UserAccountProvisioningService;

class LecturerTeachingAssignmentsTests {

    private final UUID lecturerId = UUID.randomUUID();
    private final UUID departmentId = UUID.randomUUID();
    private final UUID courseId = UUID.randomUUID();
    private final UUID sectionId = UUID.randomUUID();
    private final UUID assignmentId = UUID.randomUUID();
    private final UUID scheduleId = UUID.randomUUID();
    private JdbcTemplate jdbcTemplate;
    private LecturerRepository lecturerRepository;
    private LecturerService service;

    @BeforeEach
    void setUp() {
        JdbcDataSource dataSource = new JdbcDataSource();
        dataSource.setURL("jdbc:h2:mem:lecturer_teaching_" + UUID.randomUUID()
                + ";DB_CLOSE_DELAY=-1;MODE=MSSQLServer");
        jdbcTemplate = new JdbcTemplate(dataSource);
        jdbcTemplate.execute("""
                CREATE TABLE lecturers (id UUID PRIMARY KEY, deleted_at TIMESTAMP)
                """);
        jdbcTemplate.execute("""
                CREATE TABLE employees (id UUID PRIMARY KEY, department_id UUID)
                """);
        jdbcTemplate.execute("""
                CREATE TABLE departments (id UUID PRIMARY KEY, name VARCHAR(255))
                """);
        jdbcTemplate.execute("""
                CREATE TABLE lecturer_course_sections (
                    id UUID PRIMARY KEY, lecturer_id UUID, course_section_id UUID,
                    deleted_at TIMESTAMP, is_active INT, role VARCHAR(50)
                )
                """);
        jdbcTemplate.execute("""
                CREATE TABLE course_sections (
                    id UUID PRIMARY KEY, code VARCHAR(100), name VARCHAR(255),
                    status VARCHAR(30), course_id UUID, deleted_at TIMESTAMP
                )
                """);
        jdbcTemplate.execute("""
                CREATE TABLE courses (
                    id UUID PRIMARY KEY, code VARCHAR(50), name VARCHAR(255),
                    department_id UUID, deleted_at TIMESTAMP
                )
                """);
        jdbcTemplate.execute("""
                CREATE TABLE course_section_schedules (
                    id UUID PRIMARY KEY, course_section_id UUID, weekday INT,
                    start_time TIME, end_time TIME, schedule_type VARCHAR(30),
                    effective_from DATE, effective_to DATE, deleted_at TIMESTAMP, is_active INT
                )
                """);

        lecturerRepository = mock(LecturerRepository.class);
        when(lecturerRepository.findByIdAndDeletedAtIsNull(lecturerId))
                .thenReturn(Optional.of(new Lecturer()));
        service = new LecturerService(
                lecturerRepository,
                mock(DepartmentRepository.class),
                mock(EmployeeRepository.class),
                jdbcTemplate,
                mock(UserAccountProvisioningService.class));

        jdbcTemplate.update("INSERT INTO lecturers (id) VALUES (?)", lecturerId);
        jdbcTemplate.update("INSERT INTO departments (id, name) VALUES (?, ?)", departmentId, "Khoa Công nghệ thông tin");
        jdbcTemplate.update("INSERT INTO employees (id, department_id) VALUES (?, ?)", lecturerId, departmentId);
        jdbcTemplate.update("INSERT INTO courses (id, code, name, department_id) VALUES (?, ?, ?, ?)",
                courseId, "IT101", "Lập trình cơ bản", departmentId);
        jdbcTemplate.update("INSERT INTO course_sections (id, code, name, status, course_id) VALUES (?, ?, ?, ?, ?)",
                sectionId, "IT101-01", "Lớp IT101", "OPEN", courseId);
        jdbcTemplate.update("""
                INSERT INTO lecturer_course_sections (id, lecturer_id, course_section_id, is_active, role)
                VALUES (?, ?, ?, 1, ?)
                """, assignmentId, lecturerId, sectionId, "PRIMARY");
        jdbcTemplate.update("""
                INSERT INTO course_section_schedules
                    (id, course_section_id, weekday, start_time, end_time, schedule_type,
                     effective_from, effective_to, is_active)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
                """, scheduleId, sectionId, 2, java.sql.Time.valueOf("08:00:00"),
                java.sql.Time.valueOf("10:00:00"), "ONSITE",
                java.time.LocalDate.of(2026, 9, 1), java.time.LocalDate.of(2026, 12, 31));
    }

    @Test
    void listsLecturerCourseSectionAndSchedule() {
        jdbcTemplate.update("""
                INSERT INTO course_section_schedules
                    (id, course_section_id, weekday, start_time, end_time, schedule_type, is_active)
                VALUES (?, ?, ?, ?, ?, ?, 0)
                """, UUID.randomUUID(), sectionId, 4, java.sql.Time.valueOf("12:00:00"),
                java.sql.Time.valueOf("14:00:00"), "ONSITE");

        var result = service.teachingAssignments(lecturerId);

        assertEquals(1, result.size());
        assertEquals("Khoa Công nghệ thông tin", result.get(0).get("departmentName"));
        assertEquals("IT101", result.get(0).get("courseCode"));
        assertEquals("IT101-01", result.get(0).get("courseSectionCode"));
        assertEquals(2, result.get(0).get("weekday"));
        assertEquals(java.sql.Time.valueOf("08:00:00"), result.get(0).get("startTime"));
        assertEquals(java.sql.Time.valueOf("10:00:00"), result.get(0).get("endTime"));
        assertEquals(java.sql.Date.valueOf("2026-09-01"), result.get(0).get("effectiveFrom"));
    }

    @Test
    void returnsNotFoundForMissingLecturer() {
        UUID missingLecturerId = UUID.randomUUID();

        ResponseStatusException error = assertThrows(
                ResponseStatusException.class, () -> service.teachingAssignments(missingLecturerId));

        assertEquals(404, error.getStatusCode().value());
    }
}
