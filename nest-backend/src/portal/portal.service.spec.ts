import { ConflictException } from '@nestjs/common';
import { validate } from 'class-validator';
import { Transaction } from 'mssql';
import { DatabaseService } from '../database/database.service';
import { CreateRegistrationDto } from './dto/create-registration.dto';
import { UpdateRegistrationStatusDto } from './dto/update-registration-status.dto';
import { PortalService } from './portal.service';

describe('PortalService registration rules', () => {
  function createService(responses: unknown[][]) {
    let responseIndex = 0;
    const query = jest.fn((statement?: string) =>
      Promise.resolve(responses[responseIndex++]),
    );
    const database = {
      query,
      withTransaction: jest.fn(
        (work: (transaction: Transaction) => Promise<unknown>) =>
          work({} as Transaction),
      ),
    } as unknown as DatabaseService;
    return { service: new PortalService(database), query };
  }

  const student = {
    id: 'user-id',
    username: 'student',
    fullName: 'Test Student',
    roles: ['STUDENT'],
    studentCode: 'SV001',
  };
  const studentRow = {
    id: 'student-id',
    userId: student.id,
  };
  const dto = { courseSectionId: '11111111-1111-4111-8111-111111111111' };
  const openSection = {
    id: dto.courseSectionId,
    status: 'open',
    isActive: true,
    deletedAt: null,
    isRegistrationOpen: true,
    maxStudents: 2,
  };

  it('groups schedule rows without multiplying a section enrollment count', async () => {
    const sectionRow = {
      id: 'section-id',
      code: 'SEC-1',
      name: 'Section 1',
      courseCode: 'CS1',
      courseName: 'Course 1',
      credits: 3,
      maxStudents: 20,
      enrolled: 2,
      semesterCode: 'S1',
      semesterName: 'Semester 1',
      schoolYearCode: '2026',
      schoolYearName: '2026-2027',
      lecturerId: 'lecturer-id',
      lecturerCode: 'GV001',
      lecturerName: 'Test Lecturer',
      scheduleId: 'schedule-1',
      weekday: 1,
      startTime: '08:00:00',
      endTime: '09:00:00',
      scheduleType: 'ONSITE',
      roomCode: 'R101',
      roomName: 'Room 101',
    };
    const { service, query } = createService([
      [sectionRow, { ...sectionRow, scheduleId: 'schedule-2', weekday: 3 }],
    ]);

    const sections = await service.openSections(student);

    expect(sections).toHaveLength(1);
    expect(sections[0].enrolled).toBe(2);
    expect(sections[0].schedules).toHaveLength(2);
    expect(sections[0].lecturers).toHaveLength(1);
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('AND NOT EXISTS'),
      { userId: student.id },
    );
  });

  it('rejects duplicate registrations before inserting', async () => {
    const { service, query } = createService([
      [studentRow],
      [openSection],
      [{ id: 'existing-registration' }],
    ]);

    await expect(service.createRegistration(student, dto)).rejects.toThrow(
      new ConflictException('Sinh viên đã đăng ký lớp học phần này.'),
    );
    expect(query).toHaveBeenCalledTimes(3);
  });

  it('rejects a registration when the section is already full', async () => {
    const { service, query } = createService([
      [studentRow],
      [openSection],
      [],
      [{ enrolled: 2 }],
    ]);

    await expect(service.createRegistration(student, dto)).rejects.toThrow(
      new ConflictException('Lớp học phần đã đủ sức chứa.'),
    );
    expect(query).toHaveBeenCalledTimes(4);
  });

  it('inserts a V2 registration with the next attempt number', async () => {
    const { service, query } = createService([
      [studentRow],
      [openSection],
      [],
      [{ enrolled: 1 }],
      [{ nextAttempt: 2 }],
      [{ id: 'new-registration' }],
      [],
      [
        {
          id: 'new-registration',
          studentCode: 'SV001',
          studentName: 'Test Student',
          sectionCode: 'SEC-1',
          sectionName: 'Section 1',
          courseName: 'Course 1',
          registrationDate: new Date(),
          status: 'REGISTERED',
        },
      ],
    ]);

    await service.createRegistration(student, dto);

    const statements = query.mock.calls.map(([statement]) => statement ?? '');
    expect(statements[0]).toContain('WHERE user_id = @userId');
    expect(statements[5]).toContain('INSERT INTO course_registrations');
    expect(statements[5]).toContain('is_active_registration');
    expect(query.mock.calls[5][0]).toContain('@attemptNumber');
  });

  it('builds the student dashboard from the authenticated student record', async () => {
    const sectionRow = {
      id: 'section-id',
      code: 'SEC-1',
      name: 'Section 1',
      courseCode: 'CS1',
      courseName: 'Course 1',
      credits: 3,
      maxStudents: 20,
      enrolled: 5,
      semesterCode: 'S1',
      semesterName: 'Semester 1',
      schoolYearCode: '2026',
      schoolYearName: '2026-2027',
      lecturerId: null,
      lecturerCode: null,
      lecturerName: null,
      scheduleId: null,
      weekday: null,
      startTime: null,
      endTime: null,
      scheduleType: null,
      roomCode: null,
      roomName: null,
    };
    const { service, query } = createService([
      [studentRow],
      [sectionRow],
      [{
        id: 'registration-id',
        courseSectionId: 'section-id',
        studentCode: 'SV001',
        studentName: 'Test Student',
        courseCode: 'CS1',
        sectionCode: 'SEC-1',
        sectionName: 'Section 1',
        courseName: 'Course 1',
        credits: 3,
        semesterCode: 'S1',
        semesterName: 'Semester 1',
        schoolYearCode: '2026',
        schoolYearName: '2026-2027',
        registrationDate: new Date(),
        status: 'CONFIRMED',
      }],
      [{ currentSemesterCredits: 3, unreadNotifications: 2 }],
      [],
    ]);

    const result = await service.studentDashboard(student);

    expect(result.openSectionsCount).toBe(1);
    expect(result.registeredSectionsCount).toBe(1);
    expect(result.currentSemesterCredits).toBe(3);
    expect(result.unreadNotifications).toBe(2);
    expect(query.mock.calls[0][1]).toEqual({ userId: student.id });
    expect(query.mock.calls[1][1]).toEqual({ userId: student.id });
    expect(query.mock.calls[2][1]).toEqual({ studentId: studentRow.id });
    expect(query.mock.calls[3][1]).toEqual({
      studentId: studentRow.id,
      userId: student.id,
    });
    expect(query.mock.calls[4][1]).toEqual({ studentId: studentRow.id });
  });

  it('marks a cancelled registration inactive in the V2 active-registration field', async () => {
    const { service, query } = createService([
      [studentRow],
      [{ studentId: studentRow.id, status: 'REGISTERED' }],
      [],
      [],
    ]);

    await service.cancelRegistration(student, 'registration-id');

    expect(query.mock.calls[2][0]).toContain('UPDATE course_registrations');
    expect(query.mock.calls[2][0]).toContain('is_active_registration = 0');
  });

  it('records reviewer data when an admin confirms a registration', async () => {
    const admin = {
      id: 'admin-id',
      username: 'admin',
      fullName: 'Administrator',
      roles: ['ADMIN'],
    };
    const { service, query } = createService([
      [{ userId: 'student-user-id', status: 'REGISTERED' }],
      [],
      [],
    ]);

    await service.updateRegistrationStatus(
      'registration-id',
      'CONFIRMED',
      admin.id,
    );

    expect(query.mock.calls[1][0]).toContain('reviewed_by = @reviewerId');
    expect(query.mock.calls[1][0]).toContain('reviewed_at = SYSUTCDATETIME()');
  });

  it('groups active registrations by semester and academic year', async () => {
    const { service, query } = createService([[]]);

    await service.registrationsBySemester();

    expect(query).toHaveBeenCalledTimes(1);
    expect(query.mock.calls[0][0]).toContain('FROM semesters semester');
    expect(query.mock.calls[0][0]).toContain('JOIN school_years schoolYear');
    expect(query.mock.calls[0][0]).toContain('registration.is_active_registration = 1');
    expect(query.mock.calls[0][0]).toContain('COUNT(DISTINCT registration.student_id)');
  });

  it('validates registration and review DTOs', async () => {
    const invalidRegistration = Object.assign(new CreateRegistrationDto(), {
      courseSectionId: 'not-a-uuid',
    });
    const invalidStatus = Object.assign(new UpdateRegistrationStatusDto(), {
      status: 'APPROVED',
    });

    expect(await validate(invalidRegistration)).toHaveLength(1);
    expect(await validate(invalidStatus)).toHaveLength(1);
  });
});
