package com.example.quanlydaotao.service;

import java.util.UUID;
import java.time.LocalDateTime;
import java.util.Locale;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.example.quanlydaotao.entity.Employee;
import com.example.quanlydaotao.entity.Lecturer;
import com.example.quanlydaotao.repository.DepartmentRepository;
import com.example.quanlydaotao.repository.EmployeeRepository;
import com.example.quanlydaotao.repository.LecturerRepository;

@Service
public class LecturerService extends AbstractCrudService<Lecturer> {

    private final LecturerRepository repository;
    private final DepartmentRepository departmentRepository;
    private final EmployeeRepository employeeRepository;
    private final JdbcTemplate jdbcTemplate;
    private final UserAccountProvisioningService accountProvisioningService;

    public LecturerService(
            LecturerRepository repository,
            DepartmentRepository departmentRepository,
            EmployeeRepository employeeRepository,
            JdbcTemplate jdbcTemplate,
            UserAccountProvisioningService accountProvisioningService) {
        super(repository);
        this.repository = repository;
        this.departmentRepository = departmentRepository;
        this.employeeRepository = employeeRepository;
        this.jdbcTemplate = jdbcTemplate;
        this.accountProvisioningService = accountProvisioningService;
    }

    public List<Map<String, Object>> availableEmployees() {
        return jdbcTemplate.queryForList("""
                SELECT employee.id,
                       employee.employee_code AS employeeCode,
                       employee.full_name AS fullName,
                       employee.department_id AS departmentId,
                       department.code AS departmentCode,
                       department.name AS departmentName,
                       CASE WHEN employee.user_id IS NULL THEN 0 ELSE 1 END AS hasUserAccount
                FROM employees employee
                JOIN departments department ON department.id = employee.department_id
                WHERE employee.deleted_at IS NULL
                  AND (employee.is_active = 1 OR employee.is_active IS NULL)
                  AND department.deleted_at IS NULL
                  AND (department.is_active = 1 OR department.is_active IS NULL)
                  AND NOT EXISTS (
                      SELECT 1
                      FROM lecturers lecturer
                      WHERE lecturer.id = employee.id
                  )
                ORDER BY employee.employee_code
                """);
    }

    @Override
    public List<Lecturer> list() {
        return repository.findAllByDeletedAtIsNull().stream()
                .map(this::hydrate)
                .collect(Collectors.toList());
    }

    @Override
    public Lecturer get(UUID id) {
        return hydrate(super.get(id));
    }

    public List<Map<String, Object>> teachingAssignments(UUID lecturerId) {
        repository.findByIdAndDeletedAtIsNull(lecturerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy giảng viên"));
        return jdbcTemplate.queryForList("""
                SELECT lecturer.id AS lecturerId,
                       employee.department_id AS departmentId,
                       department.name AS departmentName,
                       assignment.id AS assignmentId,
                       assignment.role AS assignmentRole,
                       section.id AS courseSectionId,
                       section.code AS courseSectionCode,
                       section.name AS courseSectionName,
                       section.status AS courseSectionStatus,
                       course.id AS courseId,
                       course.code AS courseCode,
                       course.name AS courseName,
                       course.department_id AS courseDepartmentId,
                       courseDepartment.name AS courseDepartmentName,
                       schedule.id AS scheduleId,
                       schedule.weekday AS weekday,
                       schedule.start_time AS startTime,
                       schedule.end_time AS endTime,
                       schedule.schedule_type AS scheduleType,
                       schedule.effective_from AS effectiveFrom,
                       schedule.effective_to AS effectiveTo
                FROM lecturers lecturer
                LEFT JOIN employees employee ON employee.id = lecturer.id
                LEFT JOIN departments department ON department.id = employee.department_id
                LEFT JOIN lecturer_course_sections assignment
                    ON assignment.lecturer_id = lecturer.id
                   AND assignment.deleted_at IS NULL
                   AND assignment.is_active = 1
                LEFT JOIN course_sections section
                    ON section.id = assignment.course_section_id
                   AND section.deleted_at IS NULL
                LEFT JOIN courses course
                    ON course.id = section.course_id
                   AND course.deleted_at IS NULL
                LEFT JOIN departments courseDepartment
                    ON courseDepartment.id = course.department_id
                LEFT JOIN course_section_schedules schedule
                    ON schedule.course_section_id = section.id
                   AND schedule.deleted_at IS NULL
                   AND schedule.is_active = 1
                WHERE lecturer.id = ?
                  AND lecturer.deleted_at IS NULL
                ORDER BY section.code, schedule.weekday, schedule.start_time
                """, lecturerId);
    }

    @Override
    @Transactional(isolation = Isolation.SERIALIZABLE)
    public Lecturer create(Lecturer lecturer) {
        if (lecturer.getEmployeeId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Phải chọn nhân viên có sẵn");
        }
        Employee employee = employeeRepository.findByIdAndDeletedAtIsNullForUpdate(lecturer.getEmployeeId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy nhân viên"));
        if (Boolean.FALSE.equals(employee.getIsActive())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nhân viên đã ngừng hoạt động");
        }
        if (repository.existsById(employee.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Nhân viên này đã có hồ sơ giảng viên");
        }

        lecturer.setDepartmentId(employee.getDepartmentId());
        lecturer.setFullName(employee.getFullName());
        lecturer.setGender(employee.getGender());
        lecturer.setDateOfBirth(employee.getDateOfBirth());
        lecturer.setEmail(employee.getEmail());
        lecturer.setPhone(employee.getPhone());
        lecturer.setPositionId(employee.getPositionId());
        lecturer.setHireDate(employee.getHireDate());
        validate(lecturer, null);
        if (employee.getUserId() == null) {
            employee.setUserId(accountProvisioningService.createAccount(
                    lecturer.getLecturerCode(), employee.getFullName(), employee.getEmail(),
                    lecturer.getInitialPassword(), List.of("LECTURER")));
        } else {
            validateActiveLecturerAccount(employee.getUserId());
        }
        lecturer.setUserId(employee.getUserId());
        lecturer.setInitialPassword(null);
        employeeRepository.save(employee);
        accountProvisioningService.updateAccountEmail(lecturer.getUserId(), lecturer.getEmail());
        LocalDateTime now = LocalDateTime.now();
        jdbcTemplate.update("""
                INSERT INTO lecturers (id, lecturer_code, created_at, updated_at, is_active)
                VALUES (?, ?, ?, ?, 1)
                """, employee.getId(), lecturer.getLecturerCode(), now, now);
        lecturer.setId(employee.getId());
        lecturer.setEmployeeId(employee.getId());
        lecturer.setCreatedAt(now);
        lecturer.setUpdatedAt(now);
        lecturer.setIsActive(true);
        return hydrate(lecturer);
    }

    @Override
    @Transactional(isolation = Isolation.SERIALIZABLE)
    public Lecturer update(UUID id, Lecturer lecturer) {
        Lecturer existing = get(id);
        lecturer.setInitialPassword(null);
        if (lecturer.getLecturerCode() == null) lecturer.setLecturerCode(existing.getLecturerCode());
        if (lecturer.getFullName() == null) lecturer.setFullName(existing.getFullName());
        if (lecturer.getGender() == null) lecturer.setGender(existing.getGender());
        if (lecturer.getDateOfBirth() == null) lecturer.setDateOfBirth(existing.getDateOfBirth());
        if (lecturer.getEmail() == null) lecturer.setEmail(existing.getEmail());
        if (lecturer.getPhone() == null) lecturer.setPhone(existing.getPhone());
        if (lecturer.getUserId() == null) lecturer.setUserId(existing.getUserId());
        if (lecturer.getDepartmentId() == null) lecturer.setDepartmentId(existing.getDepartmentId());
        if (lecturer.getPositionId() == null) lecturer.setPositionId(existing.getPositionId());
        if (lecturer.getHireDate() == null) lecturer.setHireDate(existing.getHireDate());
        validate(lecturer, id);
        validateActiveLecturerAccount(lecturer.getUserId());
        Employee employee = employeeRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.CONFLICT, "Không tìm thấy hồ sơ nhân sự tương ứng với giảng viên"));
        copyEmployeeFields(lecturer, employee);
        employeeRepository.save(employee);
        Lecturer saved = super.update(id, lecturer);
        accountProvisioningService.updateAccountEmail(lecturer.getUserId(), lecturer.getEmail());
        if (Boolean.FALSE.equals(saved.getIsActive())) {
            deactivateAccount(lecturer.getUserId());
        }
        return hydrate(saved);
    }

    @Override
    @Transactional
    public void delete(UUID id) {
        Employee employee = employeeRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.CONFLICT, "Không tìm thấy hồ sơ nhân sự tương ứng với giảng viên"));
        super.delete(id);
        employee.setIsActive(false);
        employee.setDeletedAt(LocalDateTime.now());
        employeeRepository.save(employee);
        deactivateAccount(employee.getUserId());
    }

    private void validate(Lecturer lecturer, UUID currentId) {
        lecturer.setLecturerCode(clean(lecturer.getLecturerCode()));
        lecturer.setFullName(clean(lecturer.getFullName()));
        lecturer.setEmail(clean(lecturer.getEmail()));
        lecturer.setPhone(clean(lecturer.getPhone()));
        if (lecturer.getLecturerCode() != null) {
            lecturer.setLecturerCode(lecturer.getLecturerCode().toUpperCase(Locale.ROOT));
        }
        if (lecturer.getEmail() != null) {
            lecturer.setEmail(lecturer.getEmail().toLowerCase(Locale.ROOT));
        }
        if (lecturer.getLecturerCode() == null || lecturer.getLecturerCode().length() < 3
                || lecturer.getLecturerCode().length() > 50 || lecturer.getFullName() == null
                || lecturer.getDepartmentId() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Mã giảng viên (3-50 ký tự), họ tên và khoa là bắt buộc");
        }
        departmentRepository.findByIdAndDeletedAtIsNull(lecturer.getDepartmentId())
                .filter(item -> !Boolean.FALSE.equals(item.getIsActive()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Khoa không tồn tại hoặc đã ngừng hoạt động"));
        boolean duplicateCode = currentId == null
                ? repository.existsByLecturerCode(lecturer.getLecturerCode())
                : repository.existsByLecturerCodeAndIdNot(lecturer.getLecturerCode(), currentId);
        if (duplicateCode) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Mã giảng viên đã tồn tại");
        }
        if (lecturer.getEmail() != null) {
            if (!lecturer.getEmail().matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Email giảng viên không hợp lệ");
            }
            UUID employeeId = currentId == null ? lecturer.getEmployeeId() : currentId;
            boolean duplicateEmail = employeeRepository.existsByEmailAndDeletedAtIsNullAndIdNot(
                    lecturer.getEmail(), employeeId);
            if (duplicateEmail) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Email giảng viên đã được sử dụng");
            }
        }
        if (lecturer.getPhone() != null && !lecturer.getPhone().matches("^[+0-9() .-]{7,20}$")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Số điện thoại giảng viên không hợp lệ");
        }
    }

    private String clean(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private void deactivateAccount(UUID userId) {
        if (userId != null) {
            jdbcTemplate.update("""
                    UPDATE users
                    SET is_active = 0, updated_at = ?
                    WHERE id = ?
                    """, LocalDateTime.now(), userId);
        }
    }

    private void validateActiveLecturerAccount(UUID userId) {
        Integer accountCount = jdbcTemplate.queryForObject("""
                SELECT COUNT(DISTINCT account.id)
                FROM users account
                JOIN user_roles assignedRole ON assignedRole.user_id = account.id
                JOIN roles assigned ON assigned.id = assignedRole.role_id
                WHERE account.id = ?
                  AND account.is_active = 1
                  AND assigned.code = N'LECTURER'
                  AND assigned.is_active = 1
                  AND assignedRole.revoked_at IS NULL
                """, Integer.class, userId);
        if (accountCount == null || accountCount != 1) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Tài khoản giảng viên không tồn tại hoặc đã bị vô hiệu hóa");
        }
    }

    private void copyEmployeeFields(Lecturer lecturer, Employee employee) {
        employee.setUserId(lecturer.getUserId());
        employee.setFullName(lecturer.getFullName());
        employee.setGender(lecturer.getGender());
        employee.setDateOfBirth(lecturer.getDateOfBirth());
        employee.setEmail(lecturer.getEmail());
        employee.setPhone(lecturer.getPhone());
        employee.setDepartmentId(lecturer.getDepartmentId());
        employee.setPositionId(lecturer.getPositionId());
        employee.setHireDate(lecturer.getHireDate());
    }

    private Lecturer hydrate(Lecturer lecturer) {
        lecturer.setEmployeeId(lecturer.getId());
        employeeRepository.findByIdAndDeletedAtIsNull(lecturer.getId()).ifPresent(employee -> {
            lecturer.setUserId(employee.getUserId());
            lecturer.setFullName(employee.getFullName());
            lecturer.setGender(employee.getGender());
            lecturer.setDateOfBirth(employee.getDateOfBirth());
            lecturer.setEmail(employee.getEmail());
            lecturer.setPhone(employee.getPhone());
            lecturer.setDepartmentId(employee.getDepartmentId());
            lecturer.setPositionId(employee.getPositionId());
            lecturer.setHireDate(employee.getHireDate());
        });
        return lecturer;
    }
}
