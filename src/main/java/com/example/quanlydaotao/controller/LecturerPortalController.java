package com.example.quanlydaotao.controller;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.example.quanlydaotao.entity.Employee;
import com.example.quanlydaotao.service.JwtTokenService.AuthenticatedUser;
import com.example.quanlydaotao.service.LecturerPortalService;

@RestController
@RequestMapping("/api/lecturer-portal")
public class LecturerPortalController {

    private final LecturerPortalService service;

    public LecturerPortalController(LecturerPortalService service) {
        this.service = service;
    }

    @GetMapping("/dashboard")
    public Map<String, Object> dashboard(
            @RequestAttribute("authenticatedUser") AuthenticatedUser user) {
        return service.dashboard(user);
    }

    @GetMapping("/sections")
    public List<Map<String, Object>> sections(
            @RequestAttribute("authenticatedUser") AuthenticatedUser user) {
        return service.sections(user);
    }

    @GetMapping("/students")
    public List<Map<String, Object>> students(
            @RequestAttribute("authenticatedUser") AuthenticatedUser user,
            @RequestParam(required = false) UUID courseSectionId) {
        return service.students(user, courseSectionId);
    }

    @GetMapping("/timetable")
    public List<Map<String, Object>> timetable(
            @RequestAttribute("authenticatedUser") AuthenticatedUser user) {
        return service.timetable(user);
    }

    @GetMapping("/profile")
    public Map<String, Object> profile(
            @RequestAttribute("authenticatedUser") AuthenticatedUser user) {
        return service.profile(user);
    }

    @PutMapping("/profile")
    public Map<String, Object> updateProfile(
            @RequestAttribute("authenticatedUser") AuthenticatedUser user,
            @RequestBody Employee changes) {
        return service.updateProfile(user, changes);
    }
}
