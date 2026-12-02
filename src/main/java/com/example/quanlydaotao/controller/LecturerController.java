package com.example.quanlydaotao.controller;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.quanlydaotao.entity.Lecturer;
import com.example.quanlydaotao.service.LecturerService;

@RestController
@RequestMapping("/api/lecturers")
public class LecturerController extends AbstractCrudController<Lecturer> {
    private final LecturerService service;

    public LecturerController(LecturerService service) {
        super(service);
        this.service = service;
    }

    @GetMapping("/available-employees")
    public List<Map<String, Object>> availableEmployees() {
        return service.availableEmployees();
    }

    @GetMapping("/{id}/teaching")
    public List<Map<String, Object>> teachingAssignments(@PathVariable UUID id) {
        return service.teachingAssignments(id);
    }
}
