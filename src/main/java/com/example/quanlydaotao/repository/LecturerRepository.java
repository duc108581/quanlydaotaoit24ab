package com.example.quanlydaotao.repository;

import java.util.UUID;

import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.example.quanlydaotao.entity.Lecturer;

public interface LecturerRepository extends SoftDeleteRepository<Lecturer> {
    boolean existsByLecturerCode(String code);
    boolean existsByLecturerCodeAndIdNot(String code, UUID id);

    @Query("""
            SELECT CASE WHEN COUNT(lecturer) > 0 THEN true ELSE false END
            FROM Lecturer lecturer
            WHERE lecturer.id = :employeeId
              AND lecturer.deletedAt IS NULL
              AND lecturer.isActive = true
            """)
    boolean hasActiveProfileForEmployee(@Param("employeeId") UUID employeeId);
}
