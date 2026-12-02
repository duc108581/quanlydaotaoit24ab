package com.example.quanlydaotao.controller;

import java.util.List;
import java.util.Map;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/academic-form-options")
public class AcademicFormOptionsController {

    private final JdbcTemplate jdbcTemplate;

    public AcademicFormOptionsController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping("/courses")
    public List<Map<String, Object>> getCourses() {
        return jdbcTemplate.queryForList("""
            SELECT id, code, name
            FROM courses
            WHERE deleted_at IS NULL
              AND (is_active = 1 OR is_active IS NULL)
            ORDER BY code
            """);
    }

    @GetMapping("/course-types")
    public List<String> getCourseTypes() {
        return jdbcTemplate.queryForList("""
            SELECT DISTINCT course_type
            FROM courses
            WHERE deleted_at IS NULL
              AND course_type IS NOT NULL
              AND LTRIM(RTRIM(course_type)) <> ''
            ORDER BY course_type
            """, String.class);
    }

    @GetMapping("/rooms")
    public List<Map<String, Object>> getRooms() {
        return jdbcTemplate.queryForList("""
            SELECT id, room_code AS code, room_name AS name, building_id AS buildingId
            FROM rooms
            WHERE deleted_at IS NULL
              AND (is_active = 1 OR is_active IS NULL)
            ORDER BY room_code
            """);
    }

    @GetMapping("/buildings")
    public List<Map<String, Object>> getBuildings() {
        return jdbcTemplate.queryForList("""
            SELECT id, code, name
            FROM buildings
            WHERE deleted_at IS NULL
              AND (is_active = 1 OR is_active IS NULL)
            ORDER BY code
            """);
    }

    @GetMapping("/grading-scales")
    public List<Map<String, Object>> getGradingScales() {
        return jdbcTemplate.queryForList("""
            SELECT id, code, name, scale_status AS status
            FROM grading_scales
            ORDER BY code, version_no DESC
            """);
    }
}
