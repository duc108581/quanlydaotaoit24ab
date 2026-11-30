package com.example.quanlydaotao.service;

import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.example.quanlydaotao.dto.CourseSectionScheduleRequest;

@Service
public class CourseSectionScheduleService {

    private static final Set<String> SCHEDULE_TYPES = Set.of("ONSITE", "ONLINE", "UNASSIGNED");
    private final JdbcTemplate jdbcTemplate;

    public CourseSectionScheduleService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public List<Map<String, Object>> list(UUID courseSectionId) {
        requireCourseSection(courseSectionId);
        return jdbcTemplate.queryForList("""
                SELECT schedule.id,
                       schedule.course_section_id AS courseSectionId,
                       schedule.room_id AS roomId,
                       room.room_code AS roomCode,
                       room.room_name AS roomName,
                       schedule.weekday,
                       schedule.start_time AS startTime,
                       schedule.end_time AS endTime,
                       schedule.schedule_type AS scheduleType,
                       schedule.effective_from AS effectiveFrom,
                       schedule.effective_to AS effectiveTo
                FROM course_section_schedules schedule
                LEFT JOIN rooms room ON room.id = schedule.room_id
                WHERE schedule.course_section_id = ?
                  AND schedule.deleted_at IS NULL
                  AND schedule.is_active = 1
                ORDER BY schedule.weekday, schedule.start_time
                """, courseSectionId);
    }

    @Transactional
    public Map<String, Object> create(UUID courseSectionId, CourseSectionScheduleRequest request) {
        requireCourseSection(courseSectionId);
        ScheduleValues values = validate(request);
        UUID id = UUID.randomUUID();
        LocalDateTime now = LocalDateTime.now();
        jdbcTemplate.update("""
                INSERT INTO course_section_schedules
                    (id, course_section_id, room_id, weekday, start_time, end_time,
                     effective_from, effective_to, schedule_type, created_at, is_active)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
                """, id, courseSectionId, values.roomId(), values.weekday(), values.startTime(),
                values.endTime(), values.effectiveFrom(), values.effectiveTo(), values.scheduleType(), now);
        return jdbcTemplate.queryForMap("""
                SELECT id, course_section_id AS courseSectionId, room_id AS roomId,
                       weekday, start_time AS startTime, end_time AS endTime,
                       schedule_type AS scheduleType, effective_from AS effectiveFrom,
                       effective_to AS effectiveTo
                FROM course_section_schedules
                WHERE id = ?
                """, id);
    }

    @Transactional
    public Map<String, Object> update(
            UUID courseSectionId, UUID scheduleId, CourseSectionScheduleRequest request) {
        requireSchedule(courseSectionId, scheduleId);
        ScheduleValues values = validate(request);
        jdbcTemplate.update("""
                UPDATE course_section_schedules
                SET room_id = ?, weekday = ?, start_time = ?, end_time = ?,
                    effective_from = ?, effective_to = ?, schedule_type = ?, updated_at = ?
                WHERE id = ?
                  AND course_section_id = ?
                  AND deleted_at IS NULL
                  AND is_active = 1
                """, values.roomId(), values.weekday(), values.startTime(), values.endTime(),
                values.effectiveFrom(), values.effectiveTo(), values.scheduleType(),
                LocalDateTime.now(), scheduleId, courseSectionId);
        return jdbcTemplate.queryForMap("""
                SELECT id, course_section_id AS courseSectionId, room_id AS roomId,
                       weekday, start_time AS startTime, end_time AS endTime,
                       schedule_type AS scheduleType, effective_from AS effectiveFrom,
                       effective_to AS effectiveTo
                FROM course_section_schedules
                WHERE id = ?
                """, scheduleId);
    }

    @Transactional
    public void delete(UUID courseSectionId, UUID scheduleId) {
        requireSchedule(courseSectionId, scheduleId);
        jdbcTemplate.update("""
                UPDATE course_section_schedules
                SET deleted_at = ?, is_active = 0, updated_at = ?
                WHERE id = ?
                  AND course_section_id = ?
                  AND deleted_at IS NULL
                  AND is_active = 1
                """, LocalDateTime.now(), LocalDateTime.now(), scheduleId, courseSectionId);
    }

    private ScheduleValues validate(CourseSectionScheduleRequest request) {
        if (request == null || request.weekday() == null || request.weekday() < 1 || request.weekday() > 7) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Thứ trong tuần phải từ 1 đến 7");
        }
        LocalTime startTime = parseTime(request.startTime(), "Giờ bắt đầu");
        LocalTime endTime = parseTime(request.endTime(), "Giờ kết thúc");
        if (!startTime.isBefore(endTime)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Giờ bắt đầu phải trước giờ kết thúc");
        }
        String scheduleType = request.scheduleType() == null
                ? "" : request.scheduleType().trim().toUpperCase(Locale.ROOT);
        if (!SCHEDULE_TYPES.contains(scheduleType)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Hình thức học không hợp lệ");
        }
        if ("ONSITE".equals(scheduleType) != (request.roomId() != null)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Lịch tại lớp phải chọn phòng; lịch online không chọn phòng");
        }
        if (request.roomId() != null) {
            Integer roomCount = jdbcTemplate.queryForObject("""
                    SELECT COUNT(*)
                    FROM rooms
                    WHERE id = ?
                      AND deleted_at IS NULL
                      AND (is_active = 1 OR is_active IS NULL)
                    """, Integer.class, request.roomId());
            if (roomCount == null || roomCount != 1) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Phòng học không tồn tại hoặc đã ngừng hoạt động");
            }
        }
        if (request.effectiveFrom() != null && request.effectiveTo() != null
                && request.effectiveFrom().isAfter(request.effectiveTo())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Ngày bắt đầu hiệu lực phải trước hoặc bằng ngày kết thúc");
        }
        return new ScheduleValues(request.weekday(), startTime, endTime, scheduleType,
                request.roomId(), request.effectiveFrom(), request.effectiveTo());
    }

    private LocalTime parseTime(String value, String label) {
        if (value == null || value.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + " không hợp lệ");
        }
        try {
            return LocalTime.parse(value);
        } catch (DateTimeParseException error) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, label + " không hợp lệ");
        }
    }

    private void requireCourseSection(UUID courseSectionId) {
        Integer count = jdbcTemplate.queryForObject("""
                SELECT COUNT(*)
                FROM course_sections
                WHERE id = ?
                  AND deleted_at IS NULL
                """, Integer.class, courseSectionId);
        if (count == null || count != 1) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy lớp học phần");
        }
    }

    private void requireSchedule(UUID courseSectionId, UUID scheduleId) {
        Integer count = jdbcTemplate.queryForObject("""
                SELECT COUNT(*)
                FROM course_section_schedules
                WHERE id = ?
                  AND course_section_id = ?
                  AND deleted_at IS NULL
                  AND is_active = 1
                """, Integer.class, scheduleId, courseSectionId);
        if (count == null || count != 1) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy lịch học");
        }
    }

    private record ScheduleValues(
            int weekday,
            LocalTime startTime,
            LocalTime endTime,
            String scheduleType,
            UUID roomId,
            java.time.LocalDate effectiveFrom,
            java.time.LocalDate effectiveTo) {
    }
}
