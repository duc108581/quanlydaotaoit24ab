package com.example.quanlydaotao.controller;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.quanlydaotao.dto.CourseSectionScheduleRequest;
import com.example.quanlydaotao.service.CourseSectionScheduleService;

@RestController
@RequestMapping("/api/course-sections/{courseSectionId}/schedules")
public class CourseSectionScheduleController {

    private final CourseSectionScheduleService service;

    public CourseSectionScheduleController(CourseSectionScheduleService service) {
        this.service = service;
    }

    @GetMapping
    public List<Map<String, Object>> list(@PathVariable UUID courseSectionId) {
        return service.list(courseSectionId);
    }

    @PostMapping
    public ResponseEntity<Map<String, Object>> create(
            @PathVariable UUID courseSectionId,
            @RequestBody CourseSectionScheduleRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(courseSectionId, request));
    }

    @PutMapping("/{scheduleId}")
    public Map<String, Object> update(
            @PathVariable UUID courseSectionId,
            @PathVariable UUID scheduleId,
            @RequestBody CourseSectionScheduleRequest request) {
        return service.update(courseSectionId, scheduleId, request);
    }

    @DeleteMapping("/{scheduleId}")
    public ResponseEntity<Void> delete(
            @PathVariable UUID courseSectionId,
            @PathVariable UUID scheduleId) {
        service.delete(courseSectionId, scheduleId);
        return ResponseEntity.noContent().build();
    }
}
