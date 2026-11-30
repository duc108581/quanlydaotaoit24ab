package com.example.quanlydaotao;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.time.LocalDate;
import java.util.UUID;

import org.h2.jdbcx.JdbcDataSource;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

import com.example.quanlydaotao.dto.CourseSectionScheduleRequest;
import com.example.quanlydaotao.service.CourseSectionScheduleService;

class CourseSectionScheduleServiceTests {

    private final UUID sectionId = UUID.randomUUID();
    private final UUID roomId = UUID.randomUUID();
    private JdbcTemplate jdbcTemplate;
    private CourseSectionScheduleService service;

    @BeforeEach
    void setUp() {
        JdbcDataSource dataSource = new JdbcDataSource();
        dataSource.setURL("jdbc:h2:mem:course_schedule_" + UUID.randomUUID()
                + ";DB_CLOSE_DELAY=-1;MODE=MSSQLServer");
        jdbcTemplate = new JdbcTemplate(dataSource);
        jdbcTemplate.execute("""
                CREATE TABLE course_sections (id UUID PRIMARY KEY, deleted_at TIMESTAMP)
                """);
        jdbcTemplate.execute("""
                CREATE TABLE rooms (
                    id UUID PRIMARY KEY, room_code VARCHAR(50), room_name VARCHAR(255),
                    deleted_at TIMESTAMP, is_active INT
                )
                """);
        jdbcTemplate.execute("""
                CREATE TABLE course_section_schedules (
                    id UUID PRIMARY KEY, course_section_id UUID, room_id UUID, weekday INT,
                    start_time TIME, end_time TIME, effective_from DATE, effective_to DATE,
                    schedule_type VARCHAR(30), created_at TIMESTAMP, updated_at TIMESTAMP,
                    deleted_at TIMESTAMP, is_active INT
                )
                """);
        jdbcTemplate.update("INSERT INTO course_sections (id) VALUES (?)", sectionId);
        jdbcTemplate.update("INSERT INTO rooms (id, room_code, room_name, is_active) VALUES (?, ?, ?, 1)",
                roomId, "A101", "Phòng A101");
        service = new CourseSectionScheduleService(jdbcTemplate);
    }

    @Test
    void createsListsUpdatesAndSoftDeletesSchedule() {
        var created = service.create(sectionId, request(2, "08:00", "10:00", "ONSITE", roomId));
        UUID scheduleId = (UUID) created.get("id");

        assertEquals(2, created.get("weekday"));
        assertEquals(1, service.list(sectionId).size());

        var updated = service.update(sectionId, scheduleId,
                request(3, "09:00", "11:00", "ONLINE", null));
        assertEquals(3, updated.get("weekday"));

        service.delete(sectionId, scheduleId);

        assertEquals(0, service.list(sectionId).size());
        assertEquals(0, jdbcTemplate.queryForObject(
                "SELECT is_active FROM course_section_schedules WHERE id = ?", Integer.class, scheduleId));
    }

    @Test
    void rejectsInvalidTimeAndRoomCombination() {
        ResponseStatusException invalidTime = assertThrows(ResponseStatusException.class,
                () -> service.create(sectionId, request(2, "10:00", "09:00", "ONLINE", null)));
        assertEquals(400, invalidTime.getStatusCode().value());

        ResponseStatusException missingRoom = assertThrows(ResponseStatusException.class,
                () -> service.create(sectionId, request(2, "08:00", "10:00", "ONSITE", UUID.randomUUID())));
        assertEquals(400, missingRoom.getStatusCode().value());
        assertEquals(0, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM course_section_schedules", Integer.class));
    }

    private CourseSectionScheduleRequest request(
            int weekday, String startTime, String endTime, String type, UUID room) {
        return new CourseSectionScheduleRequest(
                weekday, startTime, endTime, type, room,
                LocalDate.of(2026, 9, 1), LocalDate.of(2026, 12, 31));
    }
}
