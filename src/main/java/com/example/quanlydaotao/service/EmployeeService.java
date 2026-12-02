package com.example.quanlydaotao.service;

import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.example.quanlydaotao.entity.Department;
import com.example.quanlydaotao.entity.Employee;
import com.example.quanlydaotao.repository.DepartmentRepository;
import com.example.quanlydaotao.repository.EmployeeRepository;
import com.example.quanlydaotao.repository.LecturerRepository;

@Service
public class EmployeeService extends AbstractCrudService<Employee> {

    private final EmployeeRepository repository;
    private final DepartmentRepository departmentRepository;
    private final LecturerRepository lecturerRepository;
    private final UserAccountProvisioningService accountProvisioningService;

    public EmployeeService(
            EmployeeRepository repository,
            DepartmentRepository departmentRepository,
            LecturerRepository lecturerRepository,
            UserAccountProvisioningService accountProvisioningService) {
        super(repository);
        this.repository = repository;
        this.departmentRepository = departmentRepository;
        this.lecturerRepository = lecturerRepository;
        this.accountProvisioningService = accountProvisioningService;
    }

    @Override
    public List<Employee> list() {
        return super.list().stream()
                .sorted(Comparator.comparing(Employee::getEmployeeCode, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    @Override
    @Transactional
    public Employee create(Employee employee) {
        validate(employee, null, null);
        employee.setId(null);
        employee.setUserId(null);
        employee.setPositionId(null);
        employee.setIsActive(true);
        employee.setCreatedBy(null);
        employee.setUpdatedBy(null);
        return super.create(employee);
    }

    @Override
    @Transactional
    public Employee update(UUID id, Employee employee) {
        Employee current = get(id);
        if (employee.getPositionId() == null) {
            employee.setPositionId(current.getPositionId());
        }
        employee.setUserId(current.getUserId());
        employee.setIsActive(current.getIsActive());
        employee.setUpdatedBy(current.getUpdatedBy());
        validate(employee, id, current);
        Employee saved = super.update(id, employee);
        if (saved.getUserId() != null) {
            accountProvisioningService.updateAccountEmail(saved.getUserId(), saved.getEmail());
        }
        return saved;
    }

    @Transactional
    public Employee setActive(UUID id, Boolean active) {
        if (active == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Trạng thái hoạt động là bắt buộc");
        }
        Employee employee = get(id);
        if (!active && lecturerRepository.hasActiveProfileForEmployee(id)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Hãy ngừng hoạt động hồ sơ giảng viên trước khi vô hiệu hóa nhân viên");
        }
        employee.setIsActive(active);
        return repository.save(employee);
    }

    private void validate(Employee employee, UUID currentId, Employee current) {
        employee.setEmployeeCode(clean(employee.getEmployeeCode()));
        employee.setFullName(clean(employee.getFullName()));
        employee.setGender(clean(employee.getGender()));
        employee.setEmail(normalizeEmail(employee.getEmail()));
        employee.setPhone(clean(employee.getPhone()));

        if (employee.getEmployeeCode() != null) {
            employee.setEmployeeCode(employee.getEmployeeCode().toUpperCase(Locale.ROOT));
        }
        if (employee.getEmployeeCode() == null || employee.getFullName() == null
                || employee.getDepartmentId() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Mã nhân viên, họ tên và khoa là bắt buộc");
        }
        if (employee.getEmployeeCode().length() > 50 || employee.getFullName().length() > 255
                || (employee.getGender() != null && employee.getGender().length() > 30)
                || (employee.getEmail() != null && employee.getEmail().length() > 254)
                || (employee.getPhone() != null && employee.getPhone().length() > 20)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Thông tin nhân viên vượt quá độ dài cho phép");
        }
        if (employee.getEmail() != null
                && !employee.getEmail().matches("(?U)^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Email không hợp lệ");
        }

        boolean duplicateCode = currentId == null
                ? repository.existsByEmployeeCode(employee.getEmployeeCode())
                : repository.existsByEmployeeCodeAndIdNot(employee.getEmployeeCode(), currentId);
        if (duplicateCode) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Mã nhân viên đã tồn tại");
        }
        boolean duplicateEmail = employee.getEmail() != null && (currentId == null
                ? repository.existsByEmailAndDeletedAtIsNull(employee.getEmail())
                : repository.existsByEmailAndDeletedAtIsNullAndIdNot(employee.getEmail(), currentId));
        if (duplicateEmail) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email nhân viên đã được sử dụng");
        }

        Department department = departmentRepository.findByIdAndDeletedAtIsNull(employee.getDepartmentId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy khoa đã chọn"));
        boolean keepingCurrentDepartment = current != null
                && current.getDepartmentId().equals(department.getId());
        if (!Boolean.TRUE.equals(department.getIsActive()) && !keepingCurrentDepartment) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể chọn khoa đã ngừng hoạt động");
        }
    }

    private String normalizeEmail(String value) {
        String cleaned = clean(value);
        return cleaned == null ? null : cleaned.toLowerCase(Locale.ROOT);
    }

    private String clean(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
