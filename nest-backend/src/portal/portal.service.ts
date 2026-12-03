import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Transaction } from 'mssql';
import { AuthUser } from '../auth/auth-user';
import { DatabaseService } from '../database/database.service';
import { CreateRegistrationDto } from './dto/create-registration.dto';

interface StudentRow {
  id: string;
  userId: string;
}

interface SectionRow {
  id: string;
  status: string | null;
  isActive: boolean | null;
  deletedAt: Date | null;
  isRegistrationOpen: boolean;
  maxStudents: number | null;
}

interface IdRow {
  id: string;
}

interface CountRow {
  enrolled: number;
}

interface OpenSectionRow {
  id: string;
  code: string;
  name: string;
  courseCode: string | null;
  courseName: string | null;
  credits: number | string | null;
  maxStudents: number | null;
  enrolled: number | string;
  semesterCode: string | null;
  semesterName: string | null;
  schoolYearCode: string | null;
  schoolYearName: string | null;
  lecturerId: string | null;
  lecturerCode: string | null;
  lecturerName: string | null;
  scheduleId: string | null;
  weekday: number | null;
  startTime: string | null;
  endTime: string | null;
  scheduleType: string | null;
  roomCode: string | null;
  roomName: string | null;
}

export interface RegistrationRow {
  id: string;
  courseSectionId: string;
  studentCode: string;
  studentName: string;
  courseCode: string | null;
  sectionCode: string;
  sectionName: string;
  courseName: string | null;
  credits: number | null;
  semesterCode: string | null;
  semesterName: string | null;
  schoolYearCode: string | null;
  schoolYearName: string | null;
  registrationDate: Date | null;
  status: string;
}

export interface StudentScheduleRow {
  id: string;
  courseSectionId: string;
  courseCode: string | null;
  courseName: string | null;
  sectionCode: string;
  semesterCode: string | null;
  semesterName: string | null;
  schoolYearName: string | null;
  weekday: number;
  startTime: string;
  endTime: string;
  scheduleType: string;
  roomCode: string | null;
  roomName: string | null;
  lecturerCode: string | null;
  lecturerName: string | null;
}

@Injectable()
export class PortalService {
  constructor(private readonly database: DatabaseService) {}

  async openSections(user: AuthUser) {
    const rows = await this.database.query<OpenSectionRow>(`
      SELECT cs.id, cs.code, cs.name, c.code AS courseCode,
             c.name AS courseName, c.credits,
             cs.max_students AS maxStudents,
             COALESCE(registrationCount.enrolled, 0) AS enrolled,
             semester.code AS semesterCode, semester.name AS semesterName,
             schoolYear.code AS schoolYearCode, schoolYear.name AS schoolYearName,
             lecturer.id AS lecturerId, lecturer.lecturer_code AS lecturerCode,
             employee.full_name AS lecturerName,
             schedule.id AS scheduleId, schedule.weekday,
             CONVERT(varchar(8), schedule.start_time, 108) AS startTime,
             CONVERT(varchar(8), schedule.end_time, 108) AS endTime,
             schedule.schedule_type AS scheduleType,
             room.room_code AS roomCode, room.room_name AS roomName
      FROM course_sections cs
      LEFT JOIN courses c ON c.id = cs.course_id
      LEFT JOIN semesters semester ON semester.id = cs.semester_id
      LEFT JOIN school_years schoolYear ON schoolYear.id = semester.school_year_id
      LEFT JOIN (
        SELECT course_section_id, COUNT(*) AS enrolled
        FROM course_registrations
        WHERE deleted_at IS NULL
          AND is_active_registration = 1
          AND status IN ('REGISTERED', 'CONFIRMED')
        GROUP BY course_section_id
      ) registrationCount ON registrationCount.course_section_id = cs.id
      LEFT JOIN lecturer_course_sections assignment
        ON assignment.course_section_id = cs.id
       AND assignment.deleted_at IS NULL
       AND COALESCE(assignment.is_active, 1) = 1
      LEFT JOIN lecturers lecturer
        ON lecturer.id = assignment.lecturer_id
       AND lecturer.deleted_at IS NULL
      LEFT JOIN employees employee
        ON employee.id = lecturer.id
       AND employee.deleted_at IS NULL
      LEFT JOIN course_section_schedules schedule
        ON schedule.course_section_id = cs.id
       AND schedule.deleted_at IS NULL
       AND COALESCE(schedule.is_active, 1) = 1
      LEFT JOIN rooms room ON room.id = schedule.room_id
      WHERE cs.deleted_at IS NULL
        AND COALESCE(cs.is_active, 1) = 1
        AND LOWER(COALESCE(cs.status, '')) = 'open'
        AND (cs.registration_start IS NULL OR cs.registration_start <= GETDATE())
        AND (cs.registration_end IS NULL OR cs.registration_end >= GETDATE())
        AND NOT EXISTS (
          SELECT 1
          FROM course_registrations registration
          JOIN students registeredStudent ON registeredStudent.id = registration.student_id
          WHERE registeredStudent.user_id = @userId
            AND registration.course_section_id = cs.id
            AND registration.deleted_at IS NULL
            AND registration.is_active = 1
            AND registration.is_active_registration = 1
            AND registration.status IN ('REGISTERED', 'CONFIRMED')
        )
      ORDER BY cs.code
    `, { userId: user.id });
    const sections = new Map<string, {
      id: string;
      code: string;
      name: string;
      courseCode: string | null;
      courseName: string | null;
      credits: number | null;
      maxStudents: number | null;
      enrolled: number;
      semesterCode: string | null;
      semesterName: string | null;
      schoolYearCode: string | null;
      schoolYearName: string | null;
      lecturers: Array<{ id: string; code: string | null; name: string | null }>;
      schedules: Array<{
        id: string;
        weekday: number | null;
        startTime: string | null;
        endTime: string | null;
        scheduleType: string | null;
        roomCode: string | null;
        roomName: string | null;
      }>;
    }>();
    for (const row of rows) {
      let section = sections.get(row.id);
      if (!section) {
        section = {
          id: row.id,
          code: row.code,
          name: row.name,
          courseCode: row.courseCode,
          courseName: row.courseName,
          credits: row.credits === null ? null : Number(row.credits),
          maxStudents: row.maxStudents,
          enrolled: Number(row.enrolled ?? 0),
          semesterCode: row.semesterCode,
          semesterName: row.semesterName,
          schoolYearCode: row.schoolYearCode,
          schoolYearName: row.schoolYearName,
          lecturers: [],
          schedules: [],
        };
        sections.set(row.id, section);
      }
      if (row.lecturerId && !section.lecturers.some((item) => item.id === row.lecturerId)) {
        section.lecturers.push({
          id: row.lecturerId,
          code: row.lecturerCode,
          name: row.lecturerName,
        });
      }
      if (row.scheduleId && !section.schedules.some((item) => item.id === row.scheduleId)) {
        section.schedules.push({
          id: row.scheduleId,
          weekday: row.weekday,
          startTime: row.startTime,
          endTime: row.endTime,
          scheduleType: row.scheduleType,
          roomCode: row.roomCode,
          roomName: row.roomName,
        });
      }
    }
    return [...sections.values()];
  }

  async studentDashboard(user: AuthUser) {
    const student = await this.requireStudent(user);
    const [openSections, registrations, summary, upcomingSchedule] =
      await Promise.all([
        this.openSections(user),
        this.registrationRows('r.student_id = @studentId', {
          studentId: student.id,
        }),
        this.database.query<{
          currentSemesterCredits: number | string;
          unreadNotifications: number | string;
        }>(
          `SELECT
             COALESCE((
               SELECT SUM(course.credits)
               FROM course_registrations registration
               JOIN course_sections section ON section.id = registration.course_section_id
               JOIN courses course ON course.id = section.course_id
               JOIN semesters semester ON semester.id = section.semester_id
               WHERE registration.student_id = @studentId
                 AND registration.deleted_at IS NULL
                 AND registration.is_active_registration = 1
                 AND registration.status IN ('REGISTERED', 'CONFIRMED')
                 AND semester.start_date <= CAST(GETDATE() AS date)
                 AND semester.end_date >= CAST(GETDATE() AS date)
             ), 0) AS currentSemesterCredits,
             (SELECT COUNT(*)
              FROM notifications
              WHERE user_id = @userId AND read_at IS NULL) AS unreadNotifications`,
          { studentId: student.id, userId: user.id },
        ),
        this.studentTimetableFor(student.id, 5),
      ]);
    const activeRegistrations = registrations.filter((registration) =>
      ['REGISTERED', 'CONFIRMED', 'STUDYING'].includes(
        registration.status.toUpperCase(),
      ),
    );
    return {
      openSectionsCount: openSections.length,
      registeredSectionsCount: activeRegistrations.length,
      currentSemesterCredits: Number(summary[0]?.currentSemesterCredits ?? 0),
      unreadNotifications: Number(summary[0]?.unreadNotifications ?? 0),
      registrations: activeRegistrations.slice(0, 5),
      upcomingSchedule,
    };
  }

  async studentTimetable(user: AuthUser) {
    const student = await this.requireStudent(user);
    return this.studentTimetableFor(student.id);
  }

  private async studentTimetableFor(studentId: string, limit?: number) {
    const rows = await this.database.query<StudentScheduleRow>(
      `SELECT schedule.id,
              section.id AS courseSectionId,
              course.code AS courseCode,
              course.name AS courseName,
              section.code AS sectionCode,
              semester.code AS semesterCode,
              semester.name AS semesterName,
              schoolYear.name AS schoolYearName,
              schedule.weekday,
              CONVERT(varchar(8), schedule.start_time, 108) AS startTime,
              CONVERT(varchar(8), schedule.end_time, 108) AS endTime,
              schedule.schedule_type AS scheduleType,
              room.room_code AS roomCode,
              room.room_name AS roomName,
              lecturer.lecturer_code AS lecturerCode,
              employee.full_name AS lecturerName
       FROM course_registrations registration
       JOIN course_sections section ON section.id = registration.course_section_id
       JOIN courses course ON course.id = section.course_id
       LEFT JOIN semesters semester ON semester.id = section.semester_id
       LEFT JOIN school_years schoolYear ON schoolYear.id = semester.school_year_id
       JOIN course_section_schedules schedule
         ON schedule.course_section_id = section.id
        AND schedule.deleted_at IS NULL
        AND COALESCE(schedule.is_active, 1) = 1
       LEFT JOIN rooms room ON room.id = schedule.room_id
       LEFT JOIN lecturer_course_sections assignment
         ON assignment.course_section_id = section.id
        AND assignment.deleted_at IS NULL
        AND COALESCE(assignment.is_active, 1) = 1
       LEFT JOIN lecturers lecturer ON lecturer.id = assignment.lecturer_id
       LEFT JOIN employees employee ON employee.id = lecturer.id
       WHERE registration.student_id = @studentId
         AND registration.deleted_at IS NULL
         AND registration.is_active_registration = 1
         AND registration.status IN ('REGISTERED', 'CONFIRMED', 'STUDYING')
         AND section.deleted_at IS NULL
         AND (schedule.effective_from IS NULL OR schedule.effective_from <= CAST(GETDATE() AS date))
         AND (schedule.effective_to IS NULL OR schedule.effective_to >= CAST(GETDATE() AS date))
       ORDER BY schedule.weekday, schedule.start_time`,
      { studentId },
    );
    const today = new Date().getDay() || 7;
    const sorted = rows.sort((a, b) => {
      const daysA = (a.weekday - today + 7) % 7;
      const daysB = (b.weekday - today + 7) % 7;
      return daysA - daysB || a.startTime.localeCompare(b.startTime);
    });
    const scheduleMap = new Map<string, StudentScheduleRow & { lecturers: string[] }>();
    for (const row of sorted) {
      let schedule = scheduleMap.get(row.id);
      if (!schedule) {
        schedule = { ...row, lecturers: [] };
        scheduleMap.set(row.id, schedule);
      }
      const lecturer = [row.lecturerCode, row.lecturerName].filter(Boolean).join(' — ');
      if (lecturer && !schedule.lecturers.includes(lecturer)) {
        schedule.lecturers.push(lecturer);
      }
    }
    const result = [...scheduleMap.values()];
    return limit === undefined ? result : result.slice(0, limit);
  }

  async myRegistrations(user: AuthUser) {
    const student = await this.requireStudent(user);
    return this.registrationRows('r.student_id = @studentId', {
      studentId: student.id,
    });
  }

  async createRegistration(user: AuthUser, dto: CreateRegistrationDto) {
    const student = await this.requireStudent(user);
    return this.database.withTransaction(async (transaction) => {
      const sections = await this.database.query<SectionRow>(
        `SELECT id, status, is_active AS isActive, deleted_at AS deletedAt,
                CAST(CASE WHEN (registration_start IS NULL OR registration_start <= GETDATE())
                               AND (registration_end IS NULL OR registration_end >= GETDATE())
                          THEN 1 ELSE 0 END AS BIT) AS isRegistrationOpen,
                max_students AS maxStudents
         FROM course_sections WITH (UPDLOCK, HOLDLOCK)
         WHERE id = @sectionId`,
        { sectionId: dto.courseSectionId },
        transaction,
      );
      const section = sections[0];
      if (!section || section.deletedAt || section.isActive === false) {
        throw new NotFoundException(
          'Không tìm thấy lớp học phần đang hoạt động.',
        );
      }
      if (section.status?.toLowerCase() !== 'open') {
        throw new ConflictException('Lớp học phần hiện không mở đăng ký.');
      }
      if (!section.isRegistrationOpen) {
        throw new ConflictException('Đã ngoài thời gian đăng ký lớp học phần.');
      }

      const duplicates = await this.database.query<IdRow>(
        `SELECT id
         FROM course_registrations WITH (UPDLOCK, HOLDLOCK)
         WHERE student_id = @studentId
           AND course_section_id = @sectionId
           AND deleted_at IS NULL
           AND is_active_registration = 1
           AND status IN ('REGISTERED', 'CONFIRMED')`,
        { studentId: student.id, sectionId: dto.courseSectionId },
        transaction,
      );
      if (duplicates.length) {
        throw new ConflictException('Sinh viên đã đăng ký lớp học phần này.');
      }

      const counts = await this.database.query<CountRow>(
        `SELECT COUNT(id) AS enrolled
         FROM course_registrations WITH (UPDLOCK, HOLDLOCK)
         WHERE course_section_id = @sectionId
           AND deleted_at IS NULL
           AND is_active_registration = 1
           AND status IN ('REGISTERED', 'CONFIRMED')`,
        { sectionId: dto.courseSectionId },
        transaction,
      );
      if (
        section.maxStudents !== null &&
        Number(counts[0]?.enrolled ?? 0) >= section.maxStudents
      ) {
        throw new ConflictException('Lớp học phần đã đủ sức chứa.');
      }

      const attempts = await this.database.query<{ nextAttempt: number }>(
        `SELECT COALESCE(MAX(attempt_number), 0) + 1 AS nextAttempt
         FROM course_registrations WITH (UPDLOCK, HOLDLOCK)
         WHERE student_id = @studentId
           AND course_section_id = @sectionId`,
        { studentId: student.id, sectionId: dto.courseSectionId },
        transaction,
      );
      const inserted = await this.database.query<IdRow>(
        `INSERT INTO course_registrations
           (id, student_id, course_section_id, registration_date, registration_type,
            status, attempt_number, is_active_registration, created_at, is_active)
         OUTPUT INSERTED.id AS id
         VALUES (NEWID(), @studentId, @sectionId, SYSUTCDATETIME(), 'FIRST', 'REGISTERED',
                 @attemptNumber, 1, SYSUTCDATETIME(), 1)`,
        {
          studentId: student.id,
          sectionId: dto.courseSectionId,
          attemptNumber: Number(attempts[0]?.nextAttempt ?? 1),
        },
        transaction,
      );
      const registrationId = inserted[0]?.id;
      if (!registrationId) {
        throw new Error('Không thể tạo đăng ký học phần.');
      }
      await this.addNotification(
        user.id,
        'Đăng ký học phần',
        'Yêu cầu đăng ký của bạn đã được gửi.',
        'REGISTRATION',
        transaction,
      );
      const rows = await this.registrationRows(
        'r.id = @registrationId',
        { registrationId },
        transaction,
      );
      if (!rows[0]) {
        throw new Error('Không thể tải đăng ký vừa tạo.');
      }
      return rows[0];
    });
  }

  async cancelRegistration(user: AuthUser, id: string) {
    const student = await this.requireStudent(user);
    return this.database.withTransaction(async (transaction) => {
      const rows = await this.database.query<{
        studentId: string;
        status: string;
      }>(
        `SELECT student_id AS studentId, status
         FROM course_registrations WITH (UPDLOCK, HOLDLOCK)
         WHERE id = @id AND deleted_at IS NULL AND is_active = 1`,
        { id },
        transaction,
      );
      const current = rows[0];
      if (!current) {
        throw new NotFoundException('Không tìm thấy đăng ký.');
      }
      if (current.studentId.toLowerCase() !== student.id.toLowerCase()) {
        throw new ForbiddenException(
          'Bạn không thể hủy đăng ký của người khác.',
        );
      }
      if (
        ['CANCELLED', 'DROPPED'].includes((current.status ?? '').toUpperCase())
      ) {
        throw new ConflictException('Đăng ký này đã được hủy.');
      }
      await this.database.query(
        `UPDATE course_registrations
         SET status = 'CANCELLED',
             is_active_registration = 0,
             updated_at = SYSUTCDATETIME()
         WHERE id = @id`,
        { id },
        transaction,
      );
      await this.addNotification(
        user.id,
        'Đã hủy đăng ký',
        'Đăng ký học phần của bạn đã được hủy.',
        'REGISTRATION',
        transaction,
      );
      return { message: 'Đã hủy đăng ký học phần.' };
    });
  }

  allRegistrations() {
    return this.registrationRows('1 = 1', {});
  }

  async updateRegistrationStatus(
    id: string,
    status: 'CONFIRMED' | 'CANCELLED' | 'REJECTED',
    reviewerId: string,
  ) {
    return this.database.withTransaction(async (transaction) => {
      const rows = await this.database.query<{
        userId: string;
        status: string;
      }>(
        `SELECT s.user_id AS userId, r.status
         FROM course_registrations r WITH (UPDLOCK, HOLDLOCK)
         JOIN students s ON s.id = r.student_id
         WHERE r.id = @id AND r.deleted_at IS NULL AND r.is_active = 1`,
        { id },
        transaction,
      );
      const current = rows[0];
      if (!current) {
        throw new NotFoundException('Không tìm thấy đăng ký.');
      }
      if (
        ['CANCELLED', 'DROPPED', 'REJECTED'].includes(
          (current.status ?? '').toUpperCase(),
        )
      ) {
        throw new ConflictException('Đăng ký đã bị hủy và không thể duyệt.');
      }
      await this.database.query(
        `UPDATE course_registrations
         SET status = @status,
             is_active_registration = CASE WHEN @status = 'CONFIRMED' THEN 1 ELSE 0 END,
             reviewed_by = @reviewerId,
             reviewed_at = SYSUTCDATETIME(),
             updated_at = SYSUTCDATETIME(),
             updated_by = @reviewerId
         WHERE id = @id`,
        { id, status, reviewerId },
        transaction,
      );
      await this.addNotification(
        current.userId,
        'Cập nhật đăng ký học phần',
        `Yêu cầu đăng ký của bạn đã được ${status === 'CONFIRMED' ? 'duyệt' : 'từ chối'}.`,
        'REGISTRATION',
        transaction,
      );
      return { message: 'Đã cập nhật trạng thái đăng ký.', status };
    });
  }

  notifications(user: AuthUser) {
    return this.database.query(
      `SELECT id, title, content, type, created_at AS createdAt, read_at AS readAt
       FROM notifications
       WHERE user_id = @userId
       ORDER BY created_at DESC`,
      { userId: user.id },
    );
  }

  async markNotificationRead(user: AuthUser, id: string) {
    const updated = await this.database.query<IdRow>(
      `UPDATE notifications
       SET read_at = GETDATE()
       OUTPUT INSERTED.id AS id
       WHERE id = @id AND user_id = @userId AND read_at IS NULL`,
      { id, userId: user.id },
    );
    if (!updated.length) {
      const existing = await this.database.query<IdRow>(
        `SELECT id FROM notifications WHERE id = @id AND user_id = @userId`,
        { id, userId: user.id },
      );
      if (!existing.length) {
        throw new NotFoundException('Không tìm thấy thông báo.');
      }
    }
    return { message: 'Đã đánh dấu thông báo là đã đọc.' };
  }

  registrationSummary() {
    return this.database.query(`
      SELECT COUNT(DISTINCT r.student_id) AS registeredStudents,
             COUNT(r.id) AS totalRegistrations
      FROM course_registrations r
      WHERE r.deleted_at IS NULL
        AND r.is_active_registration = 1
        AND r.status IN ('REGISTERED', 'CONFIRMED')
    `);
  }

  courseSectionSummary() {
    return this.database.query(`
      SELECT COUNT(cs.id) AS openSections,
             COALESCE(SUM(CASE
               WHEN cs.max_students IS NOT NULL AND COALESCE(r.enrolled, 0) >= cs.max_students
               THEN 1 ELSE 0 END), 0) AS fullSections,
             COALESCE(SUM(CASE
               WHEN cs.max_students IS NULL THEN 0
               WHEN cs.max_students > COALESCE(r.enrolled, 0)
               THEN cs.max_students - COALESCE(r.enrolled, 0)
               ELSE 0 END), 0) AS remainingSeats
      FROM course_sections cs
      LEFT JOIN (
        SELECT course_section_id, COUNT(id) AS enrolled
        FROM course_registrations
        WHERE deleted_at IS NULL
          AND is_active_registration = 1
          AND status IN ('REGISTERED', 'CONFIRMED')
        GROUP BY course_section_id
      ) r ON r.course_section_id = cs.id
      WHERE cs.deleted_at IS NULL
        AND COALESCE(cs.is_active, 1) = 1
        AND LOWER(COALESCE(cs.status, '')) = 'open'
        AND (cs.registration_start IS NULL OR cs.registration_start <= GETDATE())
        AND (cs.registration_end IS NULL OR cs.registration_end >= GETDATE())
    `);
  }

  registrationsBySection() {
    return this.database
      .query(
        `
      SELECT cs.id, cs.code, cs.name, cs.max_students AS maxStudents,
             COUNT(r.id) AS enrolled
      FROM course_sections cs
      LEFT JOIN course_registrations r
        ON r.course_section_id = cs.id
       AND r.deleted_at IS NULL
       AND r.is_active_registration = 1
       AND r.status IN ('REGISTERED', 'CONFIRMED')
      WHERE cs.deleted_at IS NULL
      GROUP BY cs.id, cs.code, cs.name, cs.max_students
      ORDER BY cs.code
    `,
      )
      .then((rows: Array<Record<string, unknown>>) =>
        rows.map((row) => {
          const maximum =
            row.maxStudents === null || row.maxStudents === undefined
              ? null
              : Number(row.maxStudents);
          const enrolled = Number(row.enrolled ?? 0);
          return {
            ...row,
            maxStudents: maximum,
            enrolled,
            remainingSeats:
              maximum === null ? null : Math.max(maximum - enrolled, 0),
            isFull: maximum !== null && enrolled >= maximum,
          };
        }),
      );
  }

  registrationsBySemester() {
    return this.database.query(`
      SELECT semester.id AS semesterId,
             semester.code AS semesterCode,
             semester.name AS semesterName,
             schoolYear.code AS schoolYearCode,
             schoolYear.name AS schoolYearName,
             COUNT(registration.id) AS totalRegistrations,
             COUNT(DISTINCT registration.student_id) AS registeredStudents
      FROM semesters semester
      LEFT JOIN school_years schoolYear
        ON schoolYear.id = semester.school_year_id
       AND schoolYear.deleted_at IS NULL
      LEFT JOIN course_sections section
        ON section.semester_id = semester.id
       AND section.deleted_at IS NULL
      LEFT JOIN course_registrations registration
        ON registration.course_section_id = section.id
       AND registration.deleted_at IS NULL
       AND registration.is_active_registration = 1
       AND registration.status IN ('REGISTERED', 'CONFIRMED')
      WHERE semester.deleted_at IS NULL
      GROUP BY semester.id, semester.code, semester.name,
               schoolYear.code, schoolYear.name
      ORDER BY schoolYear.code DESC, semester.code
    `);
  }

  private async requireStudent(user: AuthUser): Promise<StudentRow> {
    const students = await this.database.query<StudentRow>(
      `SELECT id, user_id AS userId
       FROM students
       WHERE user_id = @userId
         AND deleted_at IS NULL
         AND COALESCE(is_active, 1) = 1`,
      { userId: user.id },
    );
    if (!students[0]) {
      throw new ForbiddenException(
        'Không tìm thấy hồ sơ sinh viên đang hoạt động.',
      );
    }
    return students[0];
  }

  private registrationRows(
    predicate: string,
    parameters: Record<string, string>,
    transaction?: Transaction,
  ) {
    const query = `
      SELECT r.id, r.course_section_id AS courseSectionId,
             r.registration_date AS registrationDate, r.status,
             s.code AS studentCode, s.full_name AS studentName,
             cs.code AS sectionCode, cs.name AS sectionName,
             c.code AS courseCode, c.name AS courseName, c.credits,
             semester.code AS semesterCode, semester.name AS semesterName,
             schoolYear.code AS schoolYearCode, schoolYear.name AS schoolYearName
      FROM course_registrations r
      JOIN students s ON s.id = r.student_id
      JOIN course_sections cs ON cs.id = r.course_section_id
      LEFT JOIN courses c ON c.id = cs.course_id
      LEFT JOIN semesters semester ON semester.id = cs.semester_id
      LEFT JOIN school_years schoolYear ON schoolYear.id = semester.school_year_id
      WHERE r.deleted_at IS NULL
        AND r.is_active = 1
        AND (${predicate})
      ORDER BY r.registration_date DESC
    `;
    return this.database.query<RegistrationRow>(query, parameters, transaction);
  }

  private async addNotification(
    userId: string,
    title: string,
    content: string,
    type: string,
    transaction: Transaction,
  ) {
    await this.database.query(
      `INSERT INTO notifications (id, user_id, title, content, type, created_at)
       VALUES (NEWID(), @userId, @title, @content, @type, SYSUTCDATETIME())`,
      { userId, title, content, type },
      transaction,
    );
  }

}
