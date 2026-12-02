
package com.example.quanlydaotao.controller;

import java.util.List;
import java.util.UUID;

import tools.jackson.databind.JsonNode;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import com.example.quanlydaotao.entity.Student;
import com.example.quanlydaotao.service.StudentService;
import com.example.quanlydaotao.service.JwtTokenService.AuthenticatedUser;

@RestController
@RequestMapping("/api/students")
public class StudentController {

    private final StudentService studentService;

    public StudentController(StudentService studentService) {
        this.studentService = studentService;
    }

    @GetMapping
    public List<Student> listStudents(
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "false") boolean includeInactive) {
        return studentService.search(keyword, includeInactive);
    }

    @GetMapping("/{id}")
    public Student getStudent(@PathVariable UUID id) {
        return studentService.getById(id);
    }

    @GetMapping("/me")
    public Student getMyProfile(@RequestAttribute("authenticatedUser") AuthenticatedUser user) {
        requireStudentRole(user);
        return studentService.getMyProfile(UUID.fromString(user.id()));
    }

    @PutMapping("/me")
    public Student updateMyProfile(
            @RequestAttribute("authenticatedUser") AuthenticatedUser user,
            @RequestBody Student changes) {
        requireStudentRole(user);
        return studentService.updateMyProfile(UUID.fromString(user.id()), changes);
    }

    @PostMapping
    public Student createStudent(@RequestBody Student student) {
        return studentService.save(student);
    }

    @PutMapping("/{id}")
    public Student updateStudent(
            @PathVariable UUID id,
            @RequestBody JsonNode changes) {
        return studentService.update(id, changes);
    }

    @DeleteMapping("/{id}")
    public void deleteStudent(@PathVariable UUID id) {
        studentService.delete(id);
    }

    private void requireStudentRole(AuthenticatedUser user) {
        if (!user.roles().contains("STUDENT")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Chỉ sinh viên mới được truy cập hồ sơ cá nhân");
        }
    }
}
