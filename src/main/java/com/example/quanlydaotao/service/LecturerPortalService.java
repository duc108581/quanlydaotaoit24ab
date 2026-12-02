package com.example.quanlydaotao.service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.example.quanlydaotao.entity.Employee;
import com.example.quanlydaotao.service.JwtTokenService.AuthenticatedUser;

@Service
public class LecturerPortalService {

    private final JdbcTemplate jdbcTemplate;
    private final UserAccountProvisioningService accountProvisioningService;

    public LecturerPortalService(
            JdbcTemplate jdbcTemplate,
            UserAccountProvisioningService accountProvisioningService) {
        this.jdbcTemplate = jdbcTemplate;
        this.accountProvisioningService = accountProvisioningService;
    }

    public Map<String, Object> dashboard(AuthenticatedUser user) {
        UUID lecturerId = lecturerId(user);
        return jdbcTemplate.queryForMap("""
                SELECT
                    (SELECT COUNT(DISTINCT section.id)
                     FROM lecturer_course_sections assignment
                     JOIN course_sections section ON section.id = assignment.course_section_id
                     WHERE assignment.lecturer_id = ?
                       AND assignment.deleted_at IS NULL AND assignment.is_active = 1
                       AND section.deleted_at IS NULL) AS assignedSections,
                    (SELECT COUNT(DISTINCT registration.student_id)
                     FROM lecturer_course_sections assignment
                     JOIN course_registrations registration
                       ON registration.course_section_id = assignment.course_section_id
                     JOIN course_sections section ON section.id = assignment.course_section_id
                     WHERE assignment.lecturer_id = ?
                       AND assignment.deleted_at IS NULL AND assignment.is_active = 1
                       AND section.deleted_at IS NULL
                       AND registration.deleted_at IS NULL
                       AND registration.is_active_registration = 1
                       AND registration.status IN ('REGISTERED', 'CONFIRMED', 'STUDYING')) AS teachingStudents,
                    (SELECT COUNT(DISTINCT section.id)
                     FROM lecturer_course_sections assignment
                     JOIN course_sections section ON section.id = assignment.course_section_id
                     WHERE assignment.lecturer_id = ?
                       AND assignment.deleted_at IS NULL AND assignment.is_active = 1
                       AND section.deleted_at IS NULL
                       AND section.status NOT IN ('CANCELLED', 'COMPLETED')
                       AND EXISTS (
                           SELECT 1
                           FROM course_section_schedules schedule
                           WHERE schedule.course_section_id = section.id
                             AND schedule.deleted_at IS NULL
                             AND COALESCE(schedule.is_active, 1) = 1
                             AND schedule.weekday =
                                 ((DATEDIFF(day, '19000101', CAST(GETDATE() AS date)) % 7) + 1)
                             AND CAST(GETDATE() AS time) >= schedule.start_time
                             AND CAST(GETDATE() AS time) < schedule.end_time
                             AND (schedule.effective_from IS NULL OR schedule.effective_from <= CAST(GETDATE() AS date))
                             AND (schedule.effective_to IS NULL OR schedule.effective_to >= CAST(GETDATE() AS date))
                       )) AS ongoingSections,
                    (SELECT COUNT(DISTINCT section.id)
                     FROM lecturer_course_sections assignment
                     JOIN course_sections section ON section.id = assignment.course_section_id
                     WHERE assignment.lecturer_id = ?
                       AND assignment.deleted_at IS NULL AND assignment.is_active = 1
                       AND section.deleted_at IS NULL AND section.status = 'COMPLETED') AS completedSections
                """, lecturerId, lecturerId, lecturerId, lecturerId);
    }

    public List<Map<String, Object>> sections(AuthenticatedUser user) {
        UUID lecturerId = lecturerId(user);
        return jdbcTemplate.queryForList("""
                SELECT section.id AS courseSectionId,
                       section.code AS sectionCode,
                       section.name AS sectionName,
                       course.code AS courseCode,
                       course.name AS courseName,
                       course.credits,
                       semester.code AS semesterCode,
                       semester.name AS semesterName,
                       schoolYear.code AS schoolYearCode,
                       schoolYear.name AS schoolYearName,
                       section.status,
                       section.max_students AS maxStudents,
                       COUNT(DISTINCT registration.id) AS enrolled
                FROM lecturer_course_sections assignment
                JOIN course_sections section ON section.id = assignment.course_section_id
                LEFT JOIN courses course ON course.id = section.course_id
                LEFT JOIN semesters semester ON semester.id = section.semester_id
                LEFT JOIN school_years schoolYear ON schoolYear.id = semester.school_year_id
                LEFT JOIN course_registrations registration
                  ON registration.course_section_id = section.id
                 AND registration.deleted_at IS NULL
                 AND registration.is_active_registration = 1
                 AND registration.status IN ('REGISTERED', 'CONFIRMED', 'STUDYING')
                WHERE assignment.lecturer_id = ?
                  AND assignment.deleted_at IS NULL AND assignment.is_active = 1
                  AND section.deleted_at IS NULL
                GROUP BY section.id, section.code, section.name, course.code, course.name,
                         course.credits, semester.code, semester.name,
                         schoolYear.code, schoolYear.name, section.status, section.max_students
                ORDER BY semester.code DESC, section.code
                """, lecturerId);
    }

    public List<Map<String, Object>> students(AuthenticatedUser user, UUID courseSectionId) {
        UUID lecturerId = lecturerId(user);
        if (courseSectionId != null && !isAssigned(lecturerId, courseSectionId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không được phân công lớp học phần này");
        }
        return jdbcTemplate.queryForList("""
                SELECT DISTINCT student.id AS studentId,
                       student.code AS studentCode,
                       student.full_name AS fullName,
                       student.email,
                       student.phone,
                       studentClass.code AS studentClassCode,
                       studentClass.name AS studentClassName,
                       section.id AS courseSectionId,
                       section.code AS sectionCode,
                       section.name AS sectionName,
                       registration.status AS registrationStatus
                FROM lecturer_course_sections assignment
                JOIN course_sections section ON section.id = assignment.course_section_id
                JOIN course_registrations registration
                  ON registration.course_section_id = section.id
                 AND registration.deleted_at IS NULL
                 AND registration.is_active_registration = 1
                 AND registration.status IN ('REGISTERED', 'CONFIRMED', 'STUDYING')
                JOIN students student ON student.id = registration.student_id
                LEFT JOIN student_classes studentClass
                  ON studentClass.id = student.current_student_class_id
                WHERE assignment.lecturer_id = ?
                  AND assignment.deleted_at IS NULL AND assignment.is_active = 1
                  AND section.deleted_at IS NULL
                  AND student.deleted_at IS NULL
                  AND (? IS NULL OR section.id = ?)
                ORDER BY section.code, student.code
                """, lecturerId, courseSectionId, courseSectionId);
    }

    public List<Map<String, Object>> timetable(AuthenticatedUser user) {
        UUID lecturerId = lecturerId(user);
        return jdbcTemplate.queryForList("""
                SELECT schedule.id AS scheduleId,
                       section.id AS courseSectionId,
                       section.code AS sectionCode,
                       section.name AS sectionName,
                       course.code AS courseCode,
                       course.name AS courseName,
                       semester.code AS semesterCode,
                       semester.name AS semesterName,
                       schedule.weekday,
                       schedule.start_time AS startTime,
                       schedule.end_time AS endTime,
                       schedule.schedule_type AS scheduleType,
                       room.room_code AS roomCode,
                       room.room_name AS roomName,
                       schedule.effective_from AS effectiveFrom,
                       schedule.effective_to AS effectiveTo
                FROM lecturer_course_sections assignment
                JOIN course_sections section ON section.id = assignment.course_section_id
                JOIN courses course ON course.id = section.course_id
                LEFT JOIN semesters semester ON semester.id = section.semester_id
                JOIN course_section_schedules schedule
                  ON schedule.course_section_id = section.id
                 AND schedule.deleted_at IS NULL
                 AND COALESCE(schedule.is_active, 1) = 1
                LEFT JOIN rooms room ON room.id = schedule.room_id
                WHERE assignment.lecturer_id = ?
                  AND assignment.deleted_at IS NULL AND assignment.is_active = 1
                  AND section.deleted_at IS NULL
                  AND (schedule.effective_from IS NULL OR schedule.effective_from <= CAST(GETDATE() AS date))
                  AND (schedule.effective_to IS NULL OR schedule.effective_to >= CAST(GETDATE() AS date))
                ORDER BY schedule.weekday, schedule.start_time
                """, lecturerId);
    }

    public Map<String, Object> profile(AuthenticatedUser user) {
        UUID lecturerId = lecturerId(user);
        return jdbcTemplate.queryForMap("""
                SELECT employee.id,
                       employee.employee_code AS employeeCode,
                       employee.full_name AS fullName,
                       employee.gender,
                       employee.date_of_birth AS dateOfBirth,
                       employee.email,
                       employee.phone,
                       employee.hire_date AS hireDate,
                       department.name AS departmentName,
                       lecturer.lecturer_code AS lecturerCode
                FROM employees employee
                JOIN lecturers lecturer ON lecturer.id = employee.id
                LEFT JOIN departments department ON department.id = employee.department_id
                WHERE employee.id = ?
                  AND employee.deleted_at IS NULL
                  AND lecturer.deleted_at IS NULL
                """, lecturerId);
    }

    @Transactional
    public Map<String, Object> updateProfile(AuthenticatedUser user, Employee changes) {
        UUID lecturerId = lecturerId(user);
        String email = clean(changes.getEmail());
        String phone = clean(changes.getPhone());
        String gender = clean(changes.getGender());
        if ((email != null && (email.length() > 254
                    || !email.matches("(?U)^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")))
                || (phone != null && phone.length() > 20)
                || (gender != null && gender.length() > 30)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Email, số điện thoại hoặc giới tính không hợp lệ");
        }
        jdbcTemplate.update("""
                UPDATE employees
                SET email = ?, phone = ?, gender = ?, date_of_birth = ?,
                    updated_at = ?
                WHERE id = ? AND deleted_at IS NULL
                """, email == null ? null : email.toLowerCase(Locale.ROOT), phone, gender,
                changes.getDateOfBirth(), LocalDateTime.now(), lecturerId);
        UUID userId = jdbcTemplate.queryForObject(
                "SELECT user_id FROM employees WHERE id = ? AND deleted_at IS NULL",
                UUID.class, lecturerId);
        if (userId != null) {
            accountProvisioningService.updateAccountEmail(userId, email);
        }
        return profile(user);
    }

    private UUID lecturerId(AuthenticatedUser user) {
        List<UUID> lecturerIds = jdbcTemplate.query("""
                SELECT lecturer.id
                FROM lecturers lecturer
                JOIN employees employee ON employee.id = lecturer.id
                WHERE employee.user_id = ?
                  AND employee.deleted_at IS NULL
                  AND COALESCE(employee.is_active, 1) = 1
                  AND lecturer.deleted_at IS NULL
                  AND COALESCE(lecturer.is_active, 1) = 1
                """, (rs, rowNum) -> rs.getObject("id", UUID.class), UUID.fromString(user.id()));
        if (lecturerIds.size() != 1) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Tài khoản chưa liên kết hồ sơ giảng viên hoạt động");
        }
        return lecturerIds.get(0);
    }

    private boolean isAssigned(UUID lecturerId, UUID courseSectionId) {
        Integer count = jdbcTemplate.queryForObject("""
                SELECT COUNT(*)
                FROM lecturer_course_sections
                WHERE lecturer_id = ?
                  AND course_section_id = ?
                  AND deleted_at IS NULL
                  AND is_active = 1
                """, Integer.class, lecturerId, courseSectionId);
        return count != null && count > 0;
    }

    private String clean(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
