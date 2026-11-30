package com.example.quanlydaotao.dto;

import java.time.LocalDate;
import java.util.UUID;

public record CourseSectionScheduleRequest(
        Integer weekday,
        String startTime,
        String endTime,
        String scheduleType,
        UUID roomId,
        LocalDate effectiveFrom,
        LocalDate effectiveTo) {
}
