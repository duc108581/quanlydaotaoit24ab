import { API_ENDPOINTS } from './config.js';

const resources = {
    courses: {
        title: 'Học phần',
        endpoint: API_ENDPOINTS.COURSES,
        columns: ['code', 'name', 'nameEn', 'departmentId', 'credits', 'courseType', 'isActive'],
        fields: [
            { name: 'code', label: 'Mã học phần', required: true },
            { name: 'name', label: 'Tên học phần', required: true },
            { name: 'nameEn', label: 'Tên học phần tiếng Anh' },
            { name: 'departmentId', label: 'Khoa', type: 'lookup', lookup: 'departments', required: true },
            { name: 'credits', label: 'Số tín chỉ', type: 'number', min: 0 },
            { name: 'courseType', label: 'Danh mục', type: 'select', options: [['required', 'Bắt buộc'], ['elective', 'Tự chọn'], ['practical', 'Thực hành'], ['GENERAL', 'Đại cương'], ['MAJOR', 'Chuyên ngành']] },
            { name: 'description', label: 'Mô tả', type: 'textarea', wide: true },
            { name: 'isActive', label: 'Trạng thái hoạt động', type: 'active-state' }
        ]
    },
    buildings: {
        title: 'Tòa nhà',
        endpoint: API_ENDPOINTS.BUILDINGS,
        columns: ['code', 'name', 'isActive'],
        fields: [
            { name: 'code', label: 'Mã tòa nhà', required: true },
            { name: 'name', label: 'Tên tòa nhà', required: true },
            { name: 'isActive', label: 'Trạng thái hoạt động', type: 'active-state' }
        ]
    },
    rooms: {
        title: 'Phòng học',
        endpoint: API_ENDPOINTS.ROOMS,
        columns: ['roomCode', 'roomName', 'buildingId', 'isActive'],
        fields: [
            { name: 'roomCode', label: 'Mã phòng', required: true },
            { name: 'roomName', label: 'Tên phòng', required: true },
            { name: 'buildingId', label: 'Tòa nhà', type: 'lookup', lookup: 'buildings', required: true },
            { name: 'isActive', label: 'Trạng thái hoạt động', type: 'active-state' }
        ]
    },
    departments: {
        title: 'Khoa',
        endpoint: API_ENDPOINTS.DEPARTMENTS,
        columns: ['code', 'name', 'establishedYear', 'isActive'],
        fields: [
            { name: 'code', label: 'Mã khoa', required: true },
            { name: 'name', label: 'Tên khoa', required: true },
            { name: 'establishedYear', label: 'Năm thành lập', type: 'number', min: 1, max: 32767 },
            { name: 'description', label: 'Mô tả', type: 'textarea', wide: true },
            { name: 'isActive', label: 'Trạng thái hoạt động', type: 'active-state' }
        ]
    },
    majors: {
        title: 'Ngành',
        endpoint: API_ENDPOINTS.MAJORS,
        columns: ['code', 'name', 'departmentId', 'effectiveDate', 'expiryDate', 'isActive'],
        fields: [
            { name: 'code', label: 'Mã ngành', required: true },
            { name: 'name', label: 'Tên ngành', required: true },
            { name: 'departmentId', label: 'Khoa', type: 'lookup', lookup: 'departments', required: true },
            { name: 'effectiveDate', label: 'Ngày hiệu lực', type: 'date' },
            { name: 'expiryDate', label: 'Ngày hết hiệu lực', type: 'date' },
            { name: 'description', label: 'Mô tả', type: 'textarea', wide: true },
            { name: 'isActive', label: 'Trạng thái hoạt động', type: 'active-state' }
        ]
    },
    'training-programs': {
        title: 'Chương trình đào tạo',
        endpoint: API_ENDPOINTS.TRAINING_PROGRAMS,
        columns: ['code', 'name', 'departmentId', 'majorId', 'admissionYear', 'totalCredits', 'isActive'],
        fields: [
            { name: 'code', label: 'Mã chương trình', required: true },
            { name: 'name', label: 'Tên chương trình', required: true },
            { name: 'departmentId', label: 'Khoa', type: 'lookup', lookup: 'departments', required: true },
            { name: 'majorId', label: 'Ngành', type: 'lookup', lookup: 'majors', filterField: 'departmentId', filterProperty: 'departmentId', required: true },
            { name: 'admissionYear', label: 'Năm tuyển sinh', type: 'number', min: 1, max: 32767 },
            { name: 'durationYears', label: 'Thời gian đào tạo (năm)', type: 'number', min: 1 },
            { name: 'totalCredits', label: 'Tổng số tín chỉ', type: 'number', min: 0 },
            { name: 'effectiveDate', label: 'Ngày hiệu lực', type: 'date' },
            { name: 'expiryDate', label: 'Ngày hết hiệu lực', type: 'date' },
            { name: 'status', label: 'Trạng thái', type: 'status' },
            { name: 'description', label: 'Mô tả', type: 'textarea', wide: true },
            { name: 'isActive', label: 'Trạng thái hoạt động', type: 'active-state' }
        ]
    },
    'student-classes': {
        title: 'Lớp sinh viên',
        endpoint: API_ENDPOINTS.STUDENT_CLASSES,
        columns: ['code', 'name', 'academicYearId', 'departmentId', 'majorId', 'trainingProgramId', 'advisorId', 'isActive'],
        fields: [
            { name: 'code', label: 'Mã lớp sinh viên', required: true, placeholder: 'IT24B' },
            { name: 'name', label: 'Tên lớp sinh viên', required: true },
            { name: 'academicYearId', label: 'Niên khóa', type: 'lookup', lookup: 'academic-years', required: true },
            { name: 'departmentId', label: 'Khoa', type: 'lookup', lookup: 'departments', required: true },
            { name: 'majorId', label: 'Ngành', type: 'lookup', lookup: 'majors', filterField: 'departmentId', filterProperty: 'departmentId', required: true },
            { name: 'trainingProgramId', label: 'Chương trình đào tạo', type: 'lookup', lookup: 'training-programs', filterField: 'majorId', filterProperty: 'majorId', required: true },
            { name: 'advisorId', label: 'Cố vấn học tập', type: 'lookup', lookup: 'lecturers' },
            { name: 'isActive', label: 'Trạng thái hoạt động', type: 'active-state' }
        ]
    },
    lecturers: {
        title: 'Giảng viên',
        endpoint: API_ENDPOINTS.LECTURERS,
        columns: ['lecturerCode', 'fullName', 'email', 'phone', 'departmentId', 'isActive'],
        fields: [
            { name: 'lecturerCode', label: 'Mã giảng viên', required: true },
            { name: 'fullName', label: 'Họ và tên', required: true },
            { name: 'departmentId', label: 'Khoa', type: 'lookup', lookup: 'departments', required: true },
            { name: 'email', label: 'Email', type: 'email' },
            { name: 'phone', label: 'Số điện thoại', type: 'tel' },
            { name: 'gender', label: 'Giới tính', type: 'select', options: [['Nam', 'Nam'], ['Nữ', 'Nữ'], ['Khác', 'Khác']] },
            { name: 'dateOfBirth', label: 'Ngày sinh', type: 'date' },
            { name: 'hireDate', label: 'Ngày tuyển dụng', type: 'date' },
            { name: 'isActive', label: 'Trạng thái hoạt động', type: 'active-state' }
        ]
    },
    'academic-years': {
        title: 'Niên khóa đào tạo',
        endpoint: API_ENDPOINTS.ACADEMIC_YEARS,
        columns: ['code', 'name', 'year', 'startDate', 'endDate', 'isActive'],
        fields: [
            { name: 'code', label: 'Mã niên khóa', required: true },
            { name: 'name', label: 'Tên niên khóa', required: true },
            { name: 'year', label: 'Niên khóa', placeholder: '2023-2027' },
            { name: 'description', label: 'Mô tả', type: 'textarea', wide: true },
            { name: 'startDate', label: 'Ngày bắt đầu', type: 'date' },
            { name: 'endDate', label: 'Ngày kết thúc', type: 'date' },
            { name: 'isActive', label: 'Trạng thái hoạt động', type: 'active-state' }
        ]
    },
    'school-years': {
        title: 'Năm đào tạo',
        endpoint: API_ENDPOINTS.SCHOOL_YEARS,
        columns: ['code', 'name', 'startDate', 'endDate', 'isActive'],
        fields: [
            { name: 'code', label: 'Mã năm học', required: true },
            { name: 'name', label: 'Tên năm học', required: true, placeholder: '2025-2026' },
            { name: 'description', label: 'Mô tả', type: 'textarea' },
            { name: 'note', label: 'Ghi chú', type: 'textarea' },
            { name: 'startDate', label: 'Ngày bắt đầu', type: 'date' },
            { name: 'endDate', label: 'Ngày kết thúc', type: 'date' },
            { name: 'isActive', label: 'Trạng thái hoạt động', type: 'active-state' }
        ]
    },
    semesters: {
        title: 'Học kỳ',
        endpoint: API_ENDPOINTS.SEMESTERS,
        columns: ['code', 'name', 'schoolYearId', 'startDate', 'endDate', 'isActive'],
        fields: [
            { name: 'code', label: 'Mã học kỳ', required: true, placeholder: 'HK1_2025_2026' },
            { name: 'name', label: 'Tên học kỳ', required: true },
            { name: 'schoolYearId', label: 'Năm học', type: 'lookup', lookup: 'school-years', required: true },
            { name: 'startDate', label: 'Ngày bắt đầu', type: 'date' },
            { name: 'endDate', label: 'Ngày kết thúc', type: 'date' },
            { name: 'isActive', label: 'Trạng thái hoạt động', type: 'active-state' }
        ]
    },
    'course-sections': {
        title: 'Lớp học phần',
        endpoint: API_ENDPOINTS.COURSE_SECTIONS,
        columns: ['code', 'name', 'courseId', 'semesterId', 'gradingScaleId', 'classType', 'status', 'maxStudents', 'isActive'],
        fields: [
            { name: 'code', label: 'Mã lớp học phần', required: true, placeholder: 'IT101-01' },
            { name: 'name', label: 'Tên lớp học phần', required: true },
            { name: 'courseId', label: 'Học phần', type: 'lookup', lookup: 'courses', required: true },
            { name: 'semesterId', label: 'Học kỳ', type: 'lookup', lookup: 'semesters', required: true },
            { name: 'gradingScaleId', label: 'Thang điểm', type: 'lookup', lookup: 'grading-scales', required: true },
            { name: 'maxStudents', label: 'Sĩ số tối đa', type: 'number', min: 1 },
            { name: 'minStudents', label: 'Sĩ số tối thiểu', type: 'number', min: 0 },
            { name: 'classType', label: 'Loại lớp', type: 'select', options: [['theory', 'Lý thuyết'], ['lab', 'Thực hành'], ['hybrid', 'Kết hợp'], ['repeat', 'Học lại']] },
            { name: 'status', label: 'Trạng thái', type: 'status' },
            { name: 'registrationStart', label: 'Bắt đầu đăng ký', type: 'datetime-local' },
            { name: 'registrationEnd', label: 'Kết thúc đăng ký', type: 'datetime-local' },
            { name: 'note', label: 'Ghi chú', type: 'textarea', wide: true },
            { name: 'isActive', label: 'Trạng thái hoạt động', type: 'active-state' }
        ]
    },
    'lecturer-course-classes': {
        title: 'Phân công giảng viên',
        endpoint: API_ENDPOINTS.LECTURER_COURSE_CLASSES,
        columns: ['lecturerId', 'courseClassId', 'role', 'isActive'],
        fields: [
            { name: 'lecturerId', label: 'Giảng viên', type: 'lookup', lookup: 'lecturers', required: true },
            { name: 'courseClassId', label: 'Lớp học phần', type: 'lookup', lookup: 'course-sections', required: true },
            { name: 'role', label: 'Vai trò', type: 'select', options: [['Giảng viên chính', 'Giảng viên chính'], ['Giảng viên phụ', 'Giảng viên phụ']] },
            { name: 'isActive', label: 'Trạng thái hoạt động', type: 'active-state' }
        ]
    }
};

const columnLabels = {
    code: 'Mã',
    name: 'Tên',
    year: 'Niên khóa',
    startDate: 'Bắt đầu',
    endDate: 'Kết thúc',
    schoolYearId: 'Năm học',
    isActive: 'Hiệu lực',
    semesterId: 'Học kỳ',
    courseId: 'Học phần',
    gradingScaleId: 'Thang điểm',
    roomId: 'Phòng học',
    roomCode: 'Mã phòng',
    roomName: 'Tên phòng',
    buildingId: 'Tòa nhà',
    departmentId: 'Khoa',
    majorId: 'Ngành',
    trainingProgramId: 'Chương trình đào tạo',
    academicYearId: 'Niên khóa',
    advisorId: 'Cố vấn học tập',
    establishedYear: 'Thành lập',
    classType: 'Loại lớp',
    status: 'Trạng thái',
    maxStudents: 'Sĩ số tối đa',
    studentId: 'Sinh viên',
    courseSectionId: 'Lớp học phần',
    registrationType: 'Loại đăng ký',
    attemptNumber: 'Lần học',
    registrationDate: 'Ngày đăng ký',
    lecturerId: 'Giảng viên',
    courseClassId: 'Lớp học phần',
    role: 'Vai trò',
    lecturerCode: 'Mã giảng viên',
    fullName: 'Họ và tên',
    email: 'Email',
    phone: 'Số điện thoại',
    gender: 'Giới tính',
    dateOfBirth: 'Ngày sinh',
    hireDate: 'Ngày tuyển dụng',
    admissionYear: 'Khóa tuyển sinh',
    durationYears: 'Thời gian đào tạo (năm)',
    totalCredits: 'Tổng số tín chỉ',
    effectiveDate: 'Ngày hiệu lực',
    expiryDate: 'Ngày hết hiệu lực',
    description: 'Mô tả',
    note: 'Ghi chú',
    minStudents: 'Sĩ số tối thiểu',
    registrationStart: 'Bắt đầu đăng ký',
    registrationEnd: 'Kết thúc đăng ký',
    nameEn: 'Tên tiếng Anh',
    credits: 'Số tín chỉ',
    courseType: 'Loại học phần'
};

const lookupEndpoints = {
    students: API_ENDPOINTS.STUDENTS,
    'course-sections': API_ENDPOINTS.COURSE_SECTIONS,
    'school-years': API_ENDPOINTS.SCHOOL_YEARS,
    semesters: API_ENDPOINTS.SEMESTERS,
    'academic-years': API_ENDPOINTS.ACADEMIC_YEARS,
    courses: `${API_ENDPOINTS.ACADEMIC_FORM_OPTIONS}/courses`,
    'grading-scales': `${API_ENDPOINTS.ACADEMIC_FORM_OPTIONS}/grading-scales`,
    rooms: `${API_ENDPOINTS.ACADEMIC_FORM_OPTIONS}/rooms`,
    buildings: `${API_ENDPOINTS.ACADEMIC_FORM_OPTIONS}/buildings`,
    departments: API_ENDPOINTS.DEPARTMENTS,
    majors: API_ENDPOINTS.MAJORS,
    'training-programs': API_ENDPOINTS.TRAINING_PROGRAMS,
    lecturers: API_ENDPOINTS.LECTURERS
};

const columnLookups = {
    courseId: 'courses',
    semesterId: 'semesters',
    roomId: 'rooms',
    buildingId: 'buildings',
    studentId: 'students',
    courseSectionId: 'course-sections',
    courseClassId: 'course-sections',
    lecturerId: 'lecturers',
    departmentId: 'departments',
    majorId: 'majors',
    trainingProgramId: 'training-programs',
    academicYearId: 'academic-years',
    advisorId: 'lecturers',
    schoolYearId: 'school-years'
};

const columnValueLabels = {
    courseType: {
        required: 'Bắt buộc',
        elective: 'Tự chọn',
        practical: 'Thực hành'
    },
    registrationType: {
        first: 'Học lần đầu',
        retake: 'Học lại',
        improvement: 'Học cải thiện',
        replacement: 'Học thay thế'
    },
    status: {
        REGISTERED: 'Đã đăng ký',
        CONFIRMED: 'Đã xác nhận',
        STUDYING: 'Đang học',
        COMPLETED: 'Đã hoàn thành',
        CANCELLED: 'Đã hủy',
        DROPPED: 'Đã rút học phần'
    },
    role: {
        primary: 'Giảng viên chính',
        secondary: 'Giảng viên phụ',
        assistant: 'Giảng viên phụ'
    }
};

function statusLabel(status) {
    const labels = {
        ACTIVE: 'Hoạt động',
        INACTIVE: 'Không hoạt động',
        DRAFT: 'Nháp',
        OPEN: 'Đang mở đăng ký',
        CLOSED: 'Đã đóng đăng ký',
        COMPLETED: 'Đã hoàn thành',
        CANCELLED: 'Đã hủy'
    };
    return labels[String(status).toUpperCase()] || String(status);
}

let activeKey = 'academic-years';
let activeRecords = [];
let editRecord = null;
const lookupData = new Map();

const elements = {
    tabs: document.getElementById('resourceTabs'),
    title: document.getElementById('resourceTitle'),
    hint: document.getElementById('resourceHint'),
    search: document.getElementById('resourceSearch'),
    head: document.getElementById('tableHead'),
    body: document.getElementById('resourceTableBody'),
    error: document.getElementById('resourceError'),
    count: document.getElementById('resultCount'),
    dialog: document.getElementById('recordDialog'),
    form: document.getElementById('recordForm'),
    dialogTitle: document.getElementById('dialogTitle'),
    dialogFields: document.getElementById('dialogFields'),
    formError: document.getElementById('formError'),
    saveButton: document.getElementById('saveButton')
};

document.addEventListener('DOMContentLoaded', () => {
    const requestedResource = new URLSearchParams(window.location.search).get('resource');
    if (requestedResource && resources[requestedResource]) {
        activeKey = requestedResource;
    }

    renderTabs();
    selectResource(activeKey);

    document.getElementById('createButton').addEventListener('click', () => openDialog());
    document.getElementById('refreshButton').addEventListener('click', () => {
        lookupData.clear();
        loadRecords();
    });
    elements.search.addEventListener('input', renderRecords);
    elements.tabs.addEventListener('click', (event) => {
        const tab = event.target.closest('[data-resource]');
        if (tab) {
            selectResource(tab.dataset.resource);
        }
    });
    elements.body.addEventListener('click', handleTableAction);
    document.getElementById('closeDialog').addEventListener('click', closeDialog);
    document.getElementById('cancelDialog').addEventListener('click', closeDialog);
    elements.form.addEventListener('submit', saveRecord);
});

function renderTabs() {
    elements.tabs.innerHTML = Object.entries(resources).map(([key, resource]) => `
        <button class="resource-tab${key === activeKey ? ' active' : ''}" type="button"
                role="tab" aria-selected="${key === activeKey}" data-resource="${key}">
            ${escapeHtml(resource.title)}
        </button>
    `).join('');
}

function selectResource(key) {
    activeKey = key;
    const resource = resources[key];
    elements.title.textContent = resource.title;
    elements.hint.textContent = `Danh sách ${resource.title.toLocaleLowerCase('vi')}`;
    elements.search.value = '';
    renderTabs();
    renderHead();
    loadRecords();
}

async function fetchJson(url, options = {}) {
    const requestOptions = { ...options };
    const headers = new Headers(requestOptions.headers || {});
    const accessToken = localStorage.getItem('nestAccessToken');
    if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
    requestOptions.headers = headers;
    const response = await fetch(url, requestOptions);
    if (!response.ok) {
        let message = `Yêu cầu thất bại (HTTP ${response.status})`;
        try {
            const body = await response.json();
            message = body.detail || body.message || message;
        } catch {
            // Keep the HTTP status message when the server response is not JSON.
        }
        const statusDescriptions = {
            400: 'Dữ liệu gửi lên không hợp lệ',
            401: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn',
            403: 'Tài khoản không có quyền thực hiện thao tác này',
            500: 'Máy chủ gặp lỗi khi xử lý yêu cầu'
        };
        const description = statusDescriptions[response.status] || 'Yêu cầu thất bại';
        const error = new Error(`${description} (HTTP ${response.status}): ${message}`);
        error.status = response.status;
        throw error;
    }
    if (response.status === 204) {
        return null;
    }
    return response.json();
}

async function loadRecords() {
    elements.error.classList.add('d-none');
    elements.body.innerHTML = `<tr><td colspan="${resources[activeKey].columns.length + 1}" class="text-center text-secondary py-5"><span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>Đang tải dữ liệu...</td></tr>`;

    try {
        activeRecords = await fetchJson(resources[activeKey].endpoint);
        const lookups = [...new Set(resources[activeKey].columns.map(column => columnLookups[column]).filter(Boolean))];
        await Promise.all(lookups.map(loadLookup));
        renderRecords();
    } catch (error) {
        console.error('Không thể tải dữ liệu:', error);
        elements.body.innerHTML = `<tr><td colspan="${resources[activeKey].columns.length + 1}" class="text-center text-danger py-5">Không thể tải dữ liệu. ${escapeHtml(error.message)}</td></tr>`;
        elements.count.textContent = 'Không tải được dữ liệu';
    }
}

function renderHead() {
    const columns = resources[activeKey].columns;
    elements.head.innerHTML = columns.map((column) => `<th>${escapeHtml(columnLabels[column] || column)}</th>`).join('')
        + '<th class="text-end">Thao tác</th>';
}

function renderRecords() {
    const columns = resources[activeKey].columns;
    const keyword = elements.search.value.trim().toLocaleLowerCase('vi');
    const records = activeRecords.filter((record) => !keyword
        || Object.values(record).some((value) => value != null && String(value).toLocaleLowerCase('vi').includes(keyword)));

    if (!records.length) {
        elements.body.innerHTML = `<tr><td colspan="${columns.length + 1}" class="text-center text-secondary py-5">${activeRecords.length ? 'Không tìm thấy bản ghi phù hợp.' : 'Chưa có dữ liệu. Hãy thêm bản ghi đầu tiên.'}</td></tr>`;
        elements.count.textContent = `${activeRecords.length} bản ghi`;
        return;
    }

    elements.body.innerHTML = records.map((record) => `
        <tr>
            ${columns.map((column) => `<td>${renderCell(column, record[column])}</td>`).join('')}
            <td class="text-end">
                <div class="table-actions">
                    ${activeKey === 'course-sections' ? `<button type="button" class="btn btn-sm" title="Quản lý lịch học" aria-label="Quản lý lịch học" data-action="schedules" data-id="${escapeHtml(record.id)}"><i class="bi bi-calendar-week"></i></button>` : ''}
                    <button type="button" class="btn btn-sm" title="Sửa" aria-label="Sửa"
                            data-action="edit" data-id="${escapeHtml(record.id)}"><i class="bi bi-pencil-square"></i></button>
                    <button type="button" class="btn btn-sm" title="Xóa mềm" aria-label="Xóa"
                            data-action="delete" data-id="${escapeHtml(record.id)}"><i class="bi bi-trash"></i></button>
                </div>
            </td>
        </tr>
    `).join('');
    elements.count.textContent = `${records.length} / ${activeRecords.length} bản ghi`;
}

function renderCell(column, value) {
    if (value == null || value === '') {
        return '<span class="text-secondary">—</span>';
    }
    if (column === 'isActive') {
        return `<span class="status-pill">${value ? 'Đang hiệu lực' : 'Ngừng hiệu lực'}</span>`;
    }
    const labels = columnValueLabels[column];
    if (labels?.[String(value)]) {
        return escapeHtml(labels[String(value)]);
    }
    if (columnLookups[column]) {
        const lookup = columnLookups[column];
        const record = (lookupData.get(lookup) || []).find((item) =>
            normalizeIdentifier(item.id) === normalizeIdentifier(value));
        if (record) {
            const code = record.code || record.lecturerCode || record.studentCode;
            const name = record.name || record.fullName || record.roomName;
            return escapeHtml([code, name].filter(Boolean).join(' — ') || value);
        }
    }
    return escapeHtml(String(value));
}

async function handleTableAction(event) {
    const button = event.target.closest('[data-action]');
    if (!button) {
        return;
    }
    const { action, id } = button.dataset;
    if (action === 'schedules') {
        const section = activeRecords.find((item) => item.id === id);
        if (section) {
            await openCourseSectionSchedules(section);
        }
        return;
    }
    if (action === 'edit') {
        const record = activeRecords.find((item) => item.id === id);
        if (record) {
            await openDialog(record);
        }
        return;
    }
    if (action === 'delete' && window.confirm('Xóa mềm bản ghi này? Dữ liệu vẫn được lưu trong hệ thống.')) {
        button.disabled = true;
        try {
            await fetchJson(`${resources[activeKey].endpoint}/${encodeURIComponent(id)}`, { method: 'DELETE' });
            lookupData.clear();
            await loadRecords();
        } catch (error) {
            console.error('Không thể xóa bản ghi:', error);
            showError(elements.error, error.message);
            button.disabled = false;
        }
    }
}

async function openCourseSectionSchedules(section) {
    const dialog = document.createElement('dialog');
    dialog.className = 'record-dialog schedule-dialog';
    dialog.innerHTML = `
        <div class="schedule-dialog-content">
            <div class="dialog-header">
                <div><span class="text-primary small fw-semibold">LỊCH HỌC</span><h2 class="h5 mb-0 mt-1">${escapeHtml(section.code)} — ${escapeHtml(section.name)}</h2></div>
                <button type="button" class="btn-close schedule-close" aria-label="Đóng"></button>
            </div>
            <div class="schedule-error alert alert-danger d-none" role="alert"></div>
            <div class="schedule-list text-secondary py-3">Đang tải lịch học...</div>
            <div class="schedule-form-host"></div>
            <div class="dialog-actions"><button type="button" class="btn btn-outline-secondary schedule-close">Đóng</button></div>
        </div>`;
    document.body.append(dialog);
    dialog.addEventListener('close', () => dialog.remove());
    dialog.querySelectorAll('.schedule-close').forEach((button) =>
        button.addEventListener('click', () => dialog.close()));
    dialog.showModal();

    const endpoint = `${API_ENDPOINTS.COURSE_SECTIONS}/${encodeURIComponent(section.id)}/schedules`;
    const list = dialog.querySelector('.schedule-list');
    const formHost = dialog.querySelector('.schedule-form-host');
    const errorBox = dialog.querySelector('.schedule-error');
    const weekdays = ['', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];
    const reportError = (error) => {
        errorBox.textContent = error.message || 'Không thể thực hiện thao tác.';
        errorBox.classList.remove('d-none');
    };

    const renderScheduleList = async () => {
        errorBox.classList.add('d-none');
        list.textContent = 'Đang tải lịch học...';
        formHost.replaceChildren();
        try {
            const [schedules, rooms] = await Promise.all([
                fetchJson(endpoint),
                fetchJson(`${API_ENDPOINTS.ACADEMIC_FORM_OPTIONS}/rooms`)
            ]);
            const roomById = new Map(rooms.map((room) => [normalizeIdentifier(room.id), room]));
            list.innerHTML = `
                <div class="schedule-toolbar"><strong>${schedules.length} lịch học</strong><button type="button" class="btn btn-primary btn-sm schedule-add"><i class="bi bi-plus-lg me-1"></i>Thêm lịch</button></div>
                <div class="table-responsive"><table class="table table-hover align-middle"><thead><tr><th>Thứ</th><th>Bắt đầu</th><th>Kết thúc</th><th>Hình thức</th><th>Phòng</th><th>Hiệu lực</th><th>Thao tác</th></tr></thead><tbody>
                    ${schedules.length ? schedules.map((schedule) => {
                        const room = roomById.get(normalizeIdentifier(schedule.roomId));
                        const location = room
                            ? [room.code, room.name].filter(Boolean).join(' — ')
                            : schedule.scheduleType === 'ONLINE' ? 'Trực tuyến' : 'Chưa phân phòng';
                        return `<tr>
                            <td>${escapeHtml(weekdays[Number(schedule.weekday)] || '—')}</td>
                            <td>${escapeHtml(String(schedule.startTime || '').slice(0, 5))}</td>
                            <td>${escapeHtml(String(schedule.endTime || '').slice(0, 5))}</td>
                            <td>${escapeHtml(schedule.scheduleType || '—')}</td>
                            <td>${escapeHtml(location)}</td>
                            <td>${escapeHtml(String(schedule.effectiveFrom || 'Không giới hạn').slice(0, 10))} – ${escapeHtml(String(schedule.effectiveTo || 'Không giới hạn').slice(0, 10))}</td>
                            <td class="text-nowrap"><button type="button" class="btn btn-sm" title="Sửa" aria-label="Sửa" data-schedule-edit="${escapeHtml(schedule.id)}"><i class="bi bi-pencil-square"></i></button><button type="button" class="btn btn-sm" title="Xóa" aria-label="Xóa" data-schedule-delete="${escapeHtml(schedule.id)}"><i class="bi bi-trash"></i></button></td>
                        </tr>`;
                    }).join('') : '<tr><td colspan="7" class="text-center text-secondary py-4">Chưa có lịch học. Thêm lịch để hiển thị giờ dạy trong hồ sơ giảng viên.</td></tr>'}
                </tbody></table></div>`;

            const openForm = (record = null) => {
                const roomOptions = rooms.length
                    ? `<option value="">-- Chọn phòng --</option>${rooms.map((room) => `<option value="${escapeHtml(room.id)}"${normalizeIdentifier(room.id) === normalizeIdentifier(record?.roomId) ? ' selected' : ''}>${escapeHtml([room.code, room.name].filter(Boolean).join(' — '))}</option>`).join('')}`
                    : '<option value="" selected disabled>Không có phòng đang hoạt động</option>';
                formHost.innerHTML = `
                    <form class="schedule-form">
                        <h3>${record ? 'Sửa lịch học' : 'Thêm lịch học'}</h3>
                        <p class="text-secondary">Chọn thứ và nhập giờ bắt đầu/kết thúc. Lịch áp dụng theo khoảng hiệu lực bên dưới.</p>
                        <div class="schedule-fields">
                            <div class="field-group"><label class="form-label">Thứ</label><select class="form-select" name="weekday" required>${weekdays.slice(1).map((label, index) => `<option value="${index + 1}"${Number(record?.weekday) === index + 1 ? ' selected' : ''}>${label}</option>`).join('')}</select></div>
                            <div class="field-group"><label class="form-label">Giờ bắt đầu</label><input class="form-control" name="startTime" type="time" required value="${escapeHtml(String(record?.startTime || '').slice(0, 5))}"></div>
                            <div class="field-group"><label class="form-label">Giờ kết thúc</label><input class="form-control" name="endTime" type="time" required value="${escapeHtml(String(record?.endTime || '').slice(0, 5))}"></div>
                            <div class="field-group"><label class="form-label">Hình thức</label><select class="form-select" name="scheduleType" required><option value="ONSITE"${record?.scheduleType === 'ONSITE' ? ' selected' : ''}>Tại lớp</option><option value="ONLINE"${record?.scheduleType === 'ONLINE' ? ' selected' : ''}>Trực tuyến</option><option value="UNASSIGNED"${record?.scheduleType === 'UNASSIGNED' ? ' selected' : ''}>Chưa xác định</option></select></div>
                            <div class="field-group schedule-room-field"><label class="form-label">Phòng học</label><select class="form-select" name="roomId">${roomOptions}</select>${rooms.length ? '' : '<small class="text-secondary">Chưa có phòng đang hoạt động trong danh sách. Lịch trực tuyến không cần chọn phòng.</small>'}</div>
                            <div class="field-group"><label class="form-label">Hiệu lực từ</label><input class="form-control" name="effectiveFrom" type="date" value="${escapeHtml(record?.effectiveFrom || '')}"></div>
                            <div class="field-group"><label class="form-label">Hiệu lực đến</label><input class="form-control" name="effectiveTo" type="date" value="${escapeHtml(record?.effectiveTo || '')}"></div>
                        </div>
                        <div class="dialog-actions"><button type="button" class="btn btn-outline-secondary schedule-cancel">Hủy</button><button type="submit" class="btn btn-primary">Lưu lịch</button></div>
                    </form>`;
                const form = formHost.querySelector('form');
                const typeSelect = form.elements.scheduleType;
                const roomSelect = form.elements.roomId;
                const updateRoomField = () => {
                    const onsite = typeSelect.value === 'ONSITE';
                    form.querySelector('.schedule-room-field').hidden = !onsite;
                    roomSelect.required = onsite;
                    if (!onsite) roomSelect.value = '';
                };
                typeSelect.addEventListener('change', updateRoomField);
                updateRoomField();
                form.querySelector('.schedule-cancel').addEventListener('click', () => formHost.replaceChildren());
                form.addEventListener('submit', async (event) => {
                    event.preventDefault();
                    const values = new FormData(form);
                    const payload = {
                        weekday: Number(values.get('weekday')),
                        startTime: values.get('startTime'),
                        endTime: values.get('endTime'),
                        scheduleType: values.get('scheduleType'),
                        roomId: values.get('roomId') || null,
                        effectiveFrom: values.get('effectiveFrom') || null,
                        effectiveTo: values.get('effectiveTo') || null
                    };
                    const saveButton = form.querySelector('[type="submit"]');
                    saveButton.disabled = true;
                    try {
                        await fetchJson(`${endpoint}${record ? `/${encodeURIComponent(record.id)}` : ''}`, {
                            method: record ? 'PUT' : 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify(payload)
                        });
                        await renderScheduleList();
                    } catch (error) {
                        reportError(error);
                        saveButton.disabled = false;
                    }
                });
            };
            list.querySelector('.schedule-add').addEventListener('click', () => openForm());
            list.querySelectorAll('[data-schedule-edit]').forEach((button) =>
                button.addEventListener('click', () =>
                    openForm(schedules.find((schedule) => schedule.id === button.dataset.scheduleEdit))));
            list.querySelectorAll('[data-schedule-delete]').forEach((button) => {
                button.addEventListener('click', async () => {
                    if (!window.confirm('Xóa lịch học này?')) return;
                    button.disabled = true;
                    try {
                        await fetchJson(`${endpoint}/${encodeURIComponent(button.dataset.scheduleDelete)}`, { method: 'DELETE' });
                        await renderScheduleList();
                    } catch (error) {
                        reportError(error);
                        button.disabled = false;
                    }
                });
            });
        } catch (error) {
            list.textContent = 'Không thể tải lịch học.';
            reportError(error);
        }
    };

    await renderScheduleList();
}

async function openDialog(record = null) {
    editRecord = record;
    const resource = resources[activeKey];
    elements.dialogTitle.textContent = record ? `Cập nhật ${resource.title.toLocaleLowerCase('vi')}` : `Thêm ${resource.title.toLocaleLowerCase('vi')}`;
    elements.formError.classList.add('d-none');
    elements.saveButton.disabled = true;
    elements.dialogFields.innerHTML = '<div class="text-secondary">Đang tải biểu mẫu...</div>';
    elements.dialog.showModal();

    try {
        const lookups = [...new Set(resource.fields.filter((field) => field.lookup).map((field) => field.lookup))];
        await Promise.all(lookups.map(loadLookup));
        let formFields = resource.fields;
        if (activeKey === 'courses') {
            const storedTypes = await fetchJson(`${API_ENDPOINTS.ACADEMIC_FORM_OPTIONS}/course-types`);
            const typeField = resource.fields.find((field) => field.name === 'courseType');
            const typeOptions = new Map(typeField.options);
            storedTypes.forEach((value) => {
                if (!typeOptions.has(value)) typeOptions.set(value, value);
            });
            formFields = resource.fields.map((field) => field.name === 'courseType'
                ? { ...field, options: [...typeOptions.entries()] }
                : field);
        } else if (['training-programs', 'course-sections'].includes(activeKey)) {
            formFields = resource.fields.map((field) => {
                if (field.type !== 'status') return field;
                const values = activeKey === 'course-sections'
                    ? (record
                        ? ['DRAFT', 'OPEN', 'CLOSED', 'COMPLETED', 'CANCELLED']
                        : ['DRAFT'])
                    : [...new Set([
                        ...activeRecords.map((item) => item.status).filter(Boolean),
                        record?.status,
                        'ACTIVE',
                        'INACTIVE'
                    ].filter(Boolean).map(String))];
                return {
                    ...field,
                    options: values.map((value) => [value, statusLabel(value)])
                };
            });
        }
        elements.dialogFields.innerHTML = formFields.map((field) => renderField(field, record)).join('');
        setupDependentLookups(resource);
        elements.saveButton.disabled = false;
    } catch (error) {
        console.error('Không thể tải dữ liệu tham chiếu:', error);
        showError(elements.formError, error.message);
        elements.dialogFields.innerHTML = '';
    }
}

async function loadLookup(key) {
    if (!lookupData.has(key)) {
        const data = await fetchJson(lookupEndpoints[key]);
        lookupData.set(key, data);
    }
    return lookupData.get(key);
}

function renderField(field, record) {
    const id = `field-${field.name}`;
    const value = record?.[field.name];
    const required = field.required ? ' required' : '';
    const wide = field.wide ? ' field-wide' : '';

    if (field.type === 'active-state') {
        const selected = value === false ? 'false' : 'true';
        return `<div class="field-group${wide}"><label class="form-label" for="${id}">${escapeHtml(field.label)}</label><select class="form-select" id="${id}" name="${field.name}"><option value="true"${selected === 'true' ? ' selected' : ''}>Hoạt động</option><option value="false"${selected === 'false' ? ' selected' : ''}>Không hoạt động</option></select></div>`;
    }
    if (field.type === 'textarea') {
        return `<div class="field-group${wide}"><label class="form-label" for="${id}">${escapeHtml(field.label)}</label><textarea class="form-control" id="${id}" name="${field.name}" rows="2" maxlength="255" placeholder="${escapeHtml(field.placeholder || '')}">${escapeHtml(value || '')}</textarea></div>`;
    }

    let input;
    if (field.type === 'select' || field.type === 'lookup' || field.type === 'status') {
        const lookupItems = field.type === 'lookup'
            ? (lookupData.get(field.lookup) || []).filter(item => {
                if (!field.filterField) return true;
                const selectedParent = record?.[field.filterField]
                    ?? elements.form.elements.namedItem(field.filterField)?.value;
                return !selectedParent
                    || normalizeIdentifier(item[field.filterProperty]) === normalizeIdentifier(selectedParent);
            })
            : [];
        const options = field.type === 'lookup'
            ? lookupItems.map((item) => [
                item.id,
                [item.code || item.lecturerCode || item.studentCode, item.name || item.fullName || item.roomName].filter(Boolean).join(' — ') || item.id
            ])
            : field.options;
        const defaultValue = field.type === 'status'
            ? activeKey === 'course-sections' ? 'DRAFT' : 'ACTIVE'
            : '';
        const selectedValue = value ?? defaultValue;
        input = `<select class="form-select" id="${id}" name="${field.name}"${required}><option value="">-- Chọn ${escapeHtml(field.label.toLocaleLowerCase('vi'))} --</option>${options.map(([optionValue, label]) => `<option value="${escapeHtml(optionValue)}"${String(selectedValue) === String(optionValue) ? ' selected' : ''}>${escapeHtml(label)}</option>`).join('')}</select>`;
    } else {
        const type = field.type || 'text';
        const fieldValue = value == null ? '' : type === 'datetime-local' ? String(value).slice(0, 16) : value;
        input = `<input class="form-control" type="${type}" id="${id}" name="${field.name}" value="${escapeHtml(fieldValue)}" placeholder="${escapeHtml(field.placeholder || '')}"${field.min == null ? '' : ` min="${field.min}"`}${field.type === 'uuid' ? ' pattern="[0-9a-fA-F-]{36}" title="Nhập UUID gồm 36 ký tự"' : ''}${required}>`;
    }
    const hint = field.type === 'uuid' ? '<span class="id-field-hint">Nhập mã định danh UUID từ dữ liệu tương ứng.</span>' : '';
    return `<div class="field-group${wide}"><label class="form-label" for="${id}">${escapeHtml(field.label)}${field.required ? ' <span class="text-danger">*</span>' : ''}</label>${input}${hint}</div>`;
}

function setupDependentLookups(resource) {
    for (const parentField of resource.fields) {
        const parentInput = elements.form.elements.namedItem(parentField.name);
        if (!parentInput) continue;
        parentInput.addEventListener('change', () => {
            for (const field of resource.fields.filter(item => item.filterField === parentField.name)) {
                const select = elements.form.elements.namedItem(field.name);
                const current = select.value;
                const options = (lookupData.get(field.lookup) || []).filter(item =>
                    !parentInput.value
                    || normalizeIdentifier(item[field.filterProperty]) === normalizeIdentifier(parentInput.value));
                select.innerHTML = '<option value="">-- Chọn --</option>' + options.map(item => {
                    const label = [item.code || item.lecturerCode, item.name || item.fullName]
                        .filter(Boolean).join(' — ') || item.id;
                    return `<option value="${escapeHtml(item.id)}">${escapeHtml(label)}</option>`;
                }).join('');
                const matchingOption = options.find(item =>
                    normalizeIdentifier(item.id) === normalizeIdentifier(current));
                if (matchingOption) select.value = matchingOption.id;
            }
        });
    }
}

async function saveRecord(event) {
    event.preventDefault();
    elements.formError.classList.add('d-none');
    const resource = resources[activeKey];
    const payload = {};

    for (const field of resource.fields) {
        const input = elements.form.elements.namedItem(field.name);
        if (field.type === 'active-state') {
            payload[field.name] = input.value === 'true';
        } else if (input.value !== '') {
            payload[field.name] = field.type === 'number' ? Number(input.value) : input.value;
        } else {
            payload[field.name] = null;
        }
    }

    if (activeKey === 'course-sections') {
        if (payload.minStudents != null && payload.maxStudents != null && payload.minStudents > payload.maxStudents) {
            showError(elements.formError, 'Sĩ số tối thiểu không được lớn hơn sĩ số tối đa.');
            return;
        }
        if (payload.registrationStart && payload.registrationEnd && payload.registrationStart > payload.registrationEnd) {
            showError(elements.formError, 'Thời gian bắt đầu đăng ký phải trước thời gian kết thúc.');
            return;
        }
    }
    if (['academic-years', 'school-years', 'semesters'].includes(activeKey)
        && payload.startDate && payload.endDate && payload.startDate > payload.endDate) {
        showError(elements.formError, 'Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.');
        return;
    }

    elements.saveButton.disabled = true;
    try {
        const url = editRecord
            ? `${resource.endpoint}/${encodeURIComponent(editRecord.id)}`
            : resource.endpoint;
        await fetchJson(url, {
            method: editRecord ? 'PUT' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        closeDialog();
        lookupData.clear();
        await loadRecords();
    } catch (error) {
        console.error('Không thể lưu bản ghi:', error);
        showError(elements.formError, error.message);
    } finally {
        elements.saveButton.disabled = false;
    }
}

function closeDialog() {
    elements.dialog.close();
    elements.form.reset();
    editRecord = null;
}

function showError(element, message) {
    element.textContent = message || 'Đã xảy ra lỗi.';
    element.classList.remove('d-none');
}

function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (character) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[character]);
}

function normalizeIdentifier(value) {
    return value == null ? '' : String(value).trim().toLowerCase();
}
