const nestApi = window.NEST_API_BASE_URL
    || `${window.location.protocol}//${window.location.hostname}:3000/api`;
const springApi = '/api';

const state = {
    accessToken: localStorage.getItem('nestAccessToken') || '',
    refreshToken: localStorage.getItem('nestRefreshToken') || '',
    user: null
};
let refreshInProgress;
let navigationVersion = 0;
const API_REQUEST_TIMEOUT_MS = 15000;

const adminMenu = [
    { id: 'dashboard', label: 'Dashboard', icon: 'bi-grid-1x2-fill' },
    { id: 'students', label: 'Quản lý sinh viên', icon: 'bi-person-vcard' },
    { id: 'student-classes', label: 'Quản lý lớp sinh viên', icon: 'bi-people' },
    { id: 'employees', label: 'Quản lý nhân viên', icon: 'bi-person-workspace' },
    { id: 'lecturers', label: 'Quản lý giảng viên', icon: 'bi-person-badge' },
    { id: 'academic-catalogs', label: 'Danh mục đào tạo', icon: 'bi-collection' },
    { id: 'courses', label: 'Quản lý học phần', icon: 'bi-journal-text' },
    { id: 'course-sections', label: 'Quản lý lớp học phần', icon: 'bi-building' },
    { id: 'registrations', label: 'Quản lý đăng ký', icon: 'bi-card-checklist' },
    { id: 'reports', label: 'Thống kê đào tạo', icon: 'bi-bar-chart-line' },
    { id: 'accounts', label: 'Quản lý tài khoản', icon: 'bi-shield-lock' }
];

const studentMenu = [
    { id: 'student-dashboard', label: 'Dashboard', icon: 'bi-grid-1x2-fill' },
    { id: 'open-sections', label: 'Lớp mở đăng ký', icon: 'bi-journal-check' },
    { id: 'student-registration', label: 'Đăng ký học phần', icon: 'bi-plus-circle' },
    { id: 'my-registrations', label: 'Đăng ký của tôi', icon: 'bi-card-checklist' },
    { id: 'student-timetable', label: 'Thời khóa biểu', icon: 'bi-calendar-week' },
    { id: 'student-results', label: 'Kết quả học tập', icon: 'bi-award' },
    { id: 'notifications', label: 'Thông báo', icon: 'bi-bell' },
    { id: 'student-profile', label: 'Thông tin cá nhân', icon: 'bi-person-lines-fill' },
    { id: 'logout', label: 'Đăng xuất', icon: 'bi-box-arrow-right' }
];

const lecturerMenu = [
    { id: 'lecturer-dashboard', label: 'Dashboard', icon: 'bi-grid-1x2-fill' },
    { id: 'lecturer-sections', label: 'Lớp học phần phụ trách', icon: 'bi-journal-text' },
    { id: 'lecturer-students', label: 'Danh sách sinh viên', icon: 'bi-people' },
    { id: 'lecturer-timetable', label: 'Thời khóa biểu giảng dạy', icon: 'bi-calendar-week' },
    { id: 'lecturer-grades', label: 'Quản lý điểm', icon: 'bi-pencil-square' },
    { id: 'lecturer-results', label: 'Kết quả học tập', icon: 'bi-award' },
    { id: 'lecturer-notifications', label: 'Thông báo', icon: 'bi-bell' },
    { id: 'lecturer-profile', label: 'Thông tin cá nhân', icon: 'bi-person-lines-fill' },
    { id: 'logout', label: 'Đăng xuất', icon: 'bi-box-arrow-right' }
];

let activePortalMenu = [];
let selectedLecturerSectionId = '';

const loginScreen = document.getElementById('loginScreen');
const appShell = document.getElementById('appShell');
const loginForm = document.getElementById('loginForm');
const loginStatus = document.getElementById('loginStatus');
const portalMenu = document.getElementById('portalMenu');
const portalContent = document.getElementById('portalContent');
const portalTitle = document.getElementById('portalTitle');
const portalBreadcrumb = document.getElementById('portalBreadcrumb');

function saveTokens(accessToken, refreshToken) {
    state.accessToken = accessToken || '';
    state.refreshToken = refreshToken || '';
    if (state.accessToken) localStorage.setItem('nestAccessToken', state.accessToken);
    else localStorage.removeItem('nestAccessToken');
    if (state.refreshToken) localStorage.setItem('nestRefreshToken', state.refreshToken);
    else localStorage.removeItem('nestRefreshToken');
}

function clearAuthenticatedState() {
    navigationVersion++;
    saveTokens('', '');
    state.user = null;
    appShell.hidden = true;
    loginScreen.hidden = false;
    loginForm.reset();
    loginStatus.textContent = '';
    portalMenu.replaceChildren();
    portalContent.replaceChildren();
    document.querySelectorAll('dialog[open]').forEach((dialog) => dialog.close());
    document.getElementById('accountRole').textContent = 'Tài khoản';
    document.getElementById('accountName').textContent = 'Tài khoản';
    document.getElementById('accountMeta').textContent = 'Vai trò';
    document.getElementById('accountInitial').textContent = '';
    portalTitle.textContent = 'Đăng nhập';
    portalBreadcrumb.textContent = 'Chưa đăng nhập';
}

async function refreshAccessToken() {
    if (!state.refreshToken) return false;
    if (!refreshInProgress) {
        refreshInProgress = (async () => {
            const { response, payload } = await fetchWithTimeout(`${springApi}/auth/refresh`, {
                method: 'POST',
                headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
                body: JSON.stringify({ refreshToken: state.refreshToken })
            });
            if (!response.ok) {
                clearAuthenticatedState();
                return false;
            }
            saveTokens(payload.accessToken, payload.refreshToken);
            return true;
        })();
    }
    try {
        return await refreshInProgress;
    } finally {
        refreshInProgress = null;
    }
}

async function fetchWithTimeout(url, options) {
    const controller = new AbortController();
    let timeout;
    const request = (async () => {
        const response = await fetch(url, { ...options, signal: controller.signal });
        const body = response.status === 204 ? '' : await response.text();
        let payload = null;
        if (body.trim()) {
            try {
                payload = JSON.parse(body);
            } catch (error) {
                if (!(error instanceof SyntaxError)) throw error;
                if (response.ok) throw new Error('Máy chủ trả về dữ liệu JSON không hợp lệ.');
                payload = { message: body };
            }
        }
        return { response, payload };
    })();
    const timedOut = new Promise((_, reject) => {
        timeout = setTimeout(() => {
            controller.abort();
            reject(new Error(`Máy chủ không phản hồi sau ${API_REQUEST_TIMEOUT_MS / 1000} giây. Kiểm tra kết nối API và cơ sở dữ liệu.`));
        }, API_REQUEST_TIMEOUT_MS);
    });
    try {
        return await Promise.race([request, timedOut]);
    } catch (error) {
        if (error instanceof TypeError && /fetch/i.test(error.message)) {
            const nestEndpoint = url.startsWith(nestApi);
            throw new Error(nestEndpoint
                ? `Không kết nối được NestJS (${nestApi}). Kiểm tra dịch vụ NestJS đang chạy, NEST_API_BASE_URL và WEB_ORIGINS/CORS có cho phép trang hiện tại không.`
                : `Không kết nối được máy chủ API (${url}). Kiểm tra dịch vụ và cấu hình kết nối.`);
        }
        throw error;
    } finally {
        clearTimeout(timeout);
    }
}

async function apiRequest(baseUrl, path, options = {}) {
    const headers = { Accept: 'application/json', ...(options.headers || {}) };
    if (options.body) headers['Content-Type'] = 'application/json';
    if (state.accessToken) headers.Authorization = `Bearer ${state.accessToken}`;
    const url = `${baseUrl}${path}`;
    let { response, payload } = await fetchWithTimeout(url, { ...options, headers });
    const publicAuthPaths = [
        '/auth/login',
        '/auth/register',
        '/auth/forgot-password',
        '/auth/reset-password',
        '/auth/refresh',
        '/auth/logout'
    ];
    if (response.status === 401 && state.refreshToken && !publicAuthPaths.includes(path)) {
        if (await refreshAccessToken()) {
            headers.Authorization = `Bearer ${state.accessToken}`;
            ({ response, payload } = await fetchWithTimeout(url, { ...options, headers }));
        }
    }
    if (response.status === 204) return null;
    if (!response.ok) {
        const detail = payload?.detail || payload?.message || payload?.errorDescription;
        const fallback = response.status === 409
            ? conflictMessage(path)
            : response.status === 401
                ? 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn (HTTP 401). Hãy đăng nhập lại; nếu lỗi vẫn còn, kiểm tra JWT_SECRET hiệu lực của Spring Boot và NestJS có khớp nhau không.'
            : `Yêu cầu thất bại (HTTP ${response.status})`;
        const error = new Error(detail && !['Conflict', 'ConflictException', 'Unauthorized', 'UnauthorizedException'].includes(detail)
            ? detail
            : fallback);
        error.status = response.status;
        throw error;
    }
    return payload;
}

async function nestRequest(path, options = {}) {
    return apiRequest(path.startsWith('/auth/') ? springApi : nestApi, path, options);
}

async function springRequest(path, options = {}) {
    return apiRequest(springApi, path, options);
}

function conflictMessage(path) {
    if (path === '/students') {
        return 'Không thể lưu sinh viên: mã sinh viên hoặc email có thể đã tồn tại. Kiểm tra lại hai giá trị này rồi thử lại.';
    }
    if (path === '/lecturers') {
        return 'Không thể lưu giảng viên: mã giảng viên hoặc email có thể đã tồn tại, hoặc tài khoản của nhân viên đang xung đột. Kiểm tra thông tin và chọn nhân viên chưa có hồ sơ giảng viên.';
    }
    if (path === '/course-sections') {
        return 'Không thể lưu lớp học phần: mã lớp có thể bị trùng, hoặc chưa đủ điều kiện mở lớp. Lớp mới cần ở trạng thái Nháp; hãy phân công giảng viên và dùng thang điểm đang hoạt động trước khi mở lớp.';
    }
    return 'Dữ liệu bị trùng hoặc xung đột với dữ liệu hiện có.';
}

function requireArrayPayload(payload, label) {
    if (!Array.isArray(payload)) {
        throw new Error(`Dữ liệu ${label} từ máy chủ không đúng định dạng.`);
    }
    return payload;
}

loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    loginStatus.textContent = 'Đang đăng nhập...';
    const payload = Object.fromEntries(new FormData(loginForm));
    try {
        if (!payload.username?.trim()) throw new Error('Vui lòng nhập tên đăng nhập.');
        if (!payload.password) throw new Error('Vui lòng nhập mật khẩu.');
        const result = await nestRequest('/auth/login', { method: 'POST', body: JSON.stringify(payload) });
        saveTokens(result.accessToken, result.refreshToken);
        state.user = result.user;
        showShell();
    } catch (error) {
        loginStatus.textContent = error.message;
    }
});

document.getElementById('forgotPasswordButton').addEventListener('click', () => {
    openPasswordRecoveryDialog();
});

function openPasswordRecoveryDialog() {
    const dialog = document.createElement('dialog');
    dialog.className = 'unified-dialog';
    dialog.innerHTML = `
        <form id="forgotPasswordForm">
            <div class="dialog-heading"><div><small>HỖ TRỢ TÀI KHOẢN</small><h2>Quên mật khẩu</h2></div><button type="button" class="dialog-close forgot-close"><i class="bi bi-x-lg"></i></button></div>
            <div class="dialog-fields" style="grid-template-columns:1fr">
                <div class="dialog-field"><label>Tên đăng nhập, email, mã sinh viên hoặc mã giảng viên</label><input name="identifier" required maxlength="255" placeholder="Ví dụ: SV001 hoặc gv001@..." /></div>
                <div class="dialog-field" id="resetTokenGroup" hidden><label>Mã đặt lại mật khẩu</label><input name="resetToken" maxlength="100" /></div>
                <div class="dialog-field" id="newPasswordGroup" hidden><label>Mật khẩu mới</label><input name="password" type="password" minlength="5" maxlength="72" /></div>
            </div>
            <p id="forgotPasswordStatus" class="dialog-status"></p>
            <div class="dialog-actions"><button type="button" class="outline-button forgot-close">Đóng</button><button type="submit" class="primary-button" id="forgotPasswordSubmit">Gửi yêu cầu</button></div>
        </form>`;
    document.body.append(dialog);
    dialog.showModal();
    dialog.querySelectorAll('.forgot-close').forEach((button) =>
        button.addEventListener('click', () => dialog.close()));
    dialog.addEventListener('close', () => dialog.remove());

    let resetMode = false;
    const form = dialog.querySelector('#forgotPasswordForm');
    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const status = dialog.querySelector('#forgotPasswordStatus');
        const payload = Object.fromEntries(new FormData(form).entries());
        try {
            if (!resetMode) {
                const result = await nestRequest('/auth/forgot-password', {
                    method: 'POST',
                    body: JSON.stringify({ identifier: payload.identifier })
                });
                status.textContent = result.resetToken
                    ? `${result.message} Mã kiểm thử: ${result.resetToken}`
                    : result.message;
                if (result.resetToken) {
                    resetMode = true;
                    dialog.querySelector('#resetTokenGroup').hidden = false;
                    dialog.querySelector('#newPasswordGroup').hidden = false;
                    dialog.querySelector('[name="resetToken"]').value = result.resetToken;
                    dialog.querySelector('#forgotPasswordSubmit').textContent = 'Đặt lại mật khẩu';
                }
            } else {
                await nestRequest('/auth/reset-password', {
                    method: 'POST',
                    body: JSON.stringify({ token: payload.resetToken, password: payload.password })
                });
                status.textContent = 'Đặt lại mật khẩu thành công. Vui lòng đăng nhập bằng mật khẩu mới.';
                dialog.querySelector('#forgotPasswordSubmit').disabled = true;
            }
        } catch (error) {
            status.textContent = error.message;
        }
    });
}

document.getElementById('portalLogout').addEventListener('click', async () => {
    const button = document.getElementById('portalLogout');
    button.disabled = true;
    let serverLogoutFailed = false;
    try {
        if (state.refreshToken) {
            await springRequest('/auth/logout', {
                method: 'POST',
                body: JSON.stringify({ refreshToken: state.refreshToken })
            });
        }
    } catch {
        serverLogoutFailed = true;
    } finally {
        clearAuthenticatedState();
        if (serverLogoutFailed) {
            loginStatus.textContent = 'Đã xóa thông tin đăng nhập trên trình duyệt nhưng không thể xác nhận thu hồi phiên phía máy chủ.';
        }
        button.disabled = false;
    }
});

async function restoreSession() {
    if (!state.accessToken) return;
    try {
        state.user = await nestRequest('/auth/me');
        showShell();
    } catch (error) {
        clearAuthenticatedState();
        loginStatus.textContent = error.status === 401
            ? 'Phiên đăng nhập đã hết hạn hoặc không được máy chủ xác thực. Vui lòng đăng nhập lại.'
            : `Không thể khôi phục phiên đăng nhập: ${error.message}`;
    }
}

function showShell() {
    if (!state.accessToken || !state.user) {
        clearAuthenticatedState();
        return;
    }
    loginScreen.hidden = true;
    appShell.hidden = false;
    const roles = state.user.roles || [];
    const isAdmin = roles.includes('ADMIN');
    const isLecturer = !isAdmin && !roles.includes('STAFF') && roles.includes('LECTURER');
    const isStudent = !isAdmin && !isLecturer && !roles.includes('STAFF') && roles.includes('STUDENT');
    const accountRole = isAdmin ? 'Quản trị viên' : isLecturer ? 'Giảng viên' : isStudent ? 'Sinh viên' : 'Portal chưa triển khai';
    document.getElementById('accountRole').textContent = accountRole;
    document.getElementById('accountName').textContent = state.user.fullName;
    document.getElementById('accountMeta').textContent = translateRoles(state.user.roles);
    document.getElementById('accountInitial').textContent = state.user.fullName.charAt(0).toUpperCase();
    if (isAdmin) {
        activePortalMenu = adminMenu;
        renderMenu(activePortalMenu);
        navigate('dashboard');
    } else if (isLecturer) {
        activePortalMenu = lecturerMenu;
        renderMenu(activePortalMenu);
        navigate('lecturer-dashboard');
    } else if (isStudent) {
        activePortalMenu = studentMenu;
        renderMenu(activePortalMenu);
        navigate('student-dashboard');
    } else {
        activePortalMenu = [];
        renderMenu(activePortalMenu);
        portalTitle.textContent = 'Portal chưa triển khai';
        portalBreadcrumb.textContent = 'Vai trò chưa được cấu hình';
        portalContent.innerHTML = '<section class="panel-card"><div class="empty-state"><strong>Chưa có portal cho vai trò này</strong><span>Đăng nhập đã được xác thực, nhưng chức năng STAFF chưa được phân định quyền.</span></div></section>';
    }
}

function renderMenu(items) {
    portalMenu.replaceChildren();
    items.forEach((item) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'menu-button';
        button.dataset.page = item.id;
        button.innerHTML = `<i class="bi ${item.icon}"></i><span>${escapeHtml(item.label)}</span>`;
        button.addEventListener('click', () => navigate(item.id));
        portalMenu.append(button);
    });
}

async function navigate(pageId) {
    if (!state.accessToken || !state.user) {
        clearAuthenticatedState();
        return;
    }
    if (!activePortalMenu.some((entry) => entry.id === pageId)) {
        portalContent.innerHTML = '<section class="panel-card"><div class="empty-state"><strong>Vai trò hiện tại không được phép mở trang này.</strong></div></section>';
        return;
    }
    if (pageId === 'logout') {
        document.getElementById('portalLogout').click();
        return;
    }
    const currentNavigation = ++navigationVersion;
    document.querySelectorAll('.menu-button').forEach((button) =>
        button.classList.toggle('active', button.dataset.page === pageId));
    const item = activePortalMenu.find((entry) => entry.id === pageId);
    portalTitle.textContent = item?.label || 'Bảng điều khiển';
    portalBreadcrumb.textContent = state.user?.roles.includes('ADMIN')
        ? 'Quản trị hệ thống'
        : state.user?.roles.includes('LECTURER') && !state.user?.roles.includes('STAFF')
            ? 'Cổng giảng viên'
            : state.user?.roles.includes('STUDENT') && !state.user?.roles.includes('STAFF')
                ? 'Cổng sinh viên'
                : 'Vai trò chưa được cấu hình';
    portalContent.innerHTML = `<section class="panel-card"><div class="empty-state"><strong>Đang tải ${escapeHtml(item?.label || 'trang')}...</strong></div></section>`;
    if (['employees', 'lecturers', 'courses', 'course-sections'].includes(pageId)) {
        setTimeout(() => {
            if (currentNavigation !== navigationVersion) return;
            const loadingText = portalContent.querySelector('.empty-state strong')?.textContent || '';
            if (loadingText.startsWith('Đang tải ')) {
                renderResourceLoadError(item?.label || 'Dữ liệu', new Error('Tải dữ liệu quá lâu. Kiểm tra API hoặc kết nối cơ sở dữ liệu rồi thử lại.'), () => navigate(pageId));
            }
        }, API_REQUEST_TIMEOUT_MS + 5000);
    }

    if (pageId === 'dashboard') return renderAdminDashboard(currentNavigation);
    if (pageId === 'student-dashboard') return renderStudentDashboard(currentNavigation);
    if (pageId === 'students') return renderStudentManager(currentNavigation);
    if (pageId === 'student-classes') return renderStudentClasses(currentNavigation);
    if (pageId === 'employees') return renderSimpleResource('/employees', 'employee', currentNavigation);
    if (pageId === 'lecturers') return renderSimpleResource('/lecturers', 'lecturer', currentNavigation);
    if (pageId === 'academic-catalogs') return renderAcademicCatalogs('departments', currentNavigation);
    if (pageId === 'academic-years') return renderSimpleResource('/academic-years', 'academic-year', currentNavigation);
    if (pageId === 'school-years') return renderSchoolYearPage(currentNavigation);
    if (pageId === 'courses') return renderSimpleResource('/courses', 'course', currentNavigation);
    if (pageId === 'course-sections') return renderSimpleResource('/course-sections', 'course-section', currentNavigation);
    if (pageId === 'registrations') return renderRegistrationAdmin(currentNavigation);
    if (pageId === 'reports') return renderReports(currentNavigation);
    if (pageId === 'accounts') return renderAccountManager(currentNavigation);
    if (pageId === 'open-sections') return renderOpenSections(false, currentNavigation);
    if (pageId === 'student-registration') return renderOpenSections(true, currentNavigation);
    if (pageId === 'my-registrations') return renderMyRegistrations();
    if (pageId === 'student-timetable') return renderStudentTimetable(currentNavigation);
    if (pageId === 'student-results') return renderStudentResults();
    if (pageId === 'student-profile') return renderStudentProfile();
    if (pageId === 'lecturer-dashboard') return renderLecturerDashboard();
    if (pageId === 'lecturer-sections') return renderLecturerSections();
    if (pageId === 'lecturer-students') return renderLecturerStudents();
    if (pageId === 'lecturer-timetable') return renderLecturerTimetable();
    if (pageId === 'lecturer-grades') return renderLecturerGrades();
    if (pageId === 'lecturer-results') return renderLecturerResults();
    if (pageId === 'lecturer-notifications') return renderNotifications();
    if (pageId === 'lecturer-profile') return renderLecturerProfile();
    if (pageId === 'notifications') return renderNotifications();
}

async function renderAdminDashboard(currentNavigation = navigationVersion) {
    portalContent.innerHTML = `
        <section class="metric-grid" id="dashboardMetrics">
            ${metricCard('bi-person-vcard', 'Sinh viên', 'students', '—')}
            ${metricCard('bi-person-badge', 'Giảng viên', 'lecturers', '—')}
            ${metricCard('bi-person-workspace', 'Nhân viên', 'employees', '—')}
            ${metricCard('bi-journal-text', 'Học phần', 'courses', '—')}
            ${metricCard('bi-building', 'Lớp học phần', 'course-sections', '—')}
            ${metricCard('bi-card-checklist', 'Tổng đăng ký', 'registrations', '—')}
            ${metricCard('bi-door-open', 'Lớp đang mở', 'open-registrations', '—')}
            ${metricCard('bi-building-x', 'Lớp đã đầy', 'full-sections', '—')}
            ${metricCard('bi-person-plus', 'Chỗ còn lại', 'remaining-seats', '—')}
        </section>
        <p id="dashboardStatus" class="dialog-status" role="status"></p>
        <section class="dashboard-grid">
            <article class="panel-card"><div class="panel-heading"><h2>Hoạt động hệ thống</h2></div>
                <div class="activity-list">
                    <div class="activity-item"><span class="activity-icon blue"><i class="bi bi-database-check"></i></span><div><strong>Trạng thái SQL Server chưa được xác minh</strong><small>Dashboard không có health check riêng để xác nhận kết nối database</small></div></div>
                    <div class="activity-item"><span class="activity-icon blue"><i class="bi bi-cloud-check"></i></span><div><strong>Spring Boot API</strong><small>Xử lý xác thực và nghiệp vụ quản lý đào tạo</small></div></div>
                    <div class="activity-item"><span class="activity-icon violet"><i class="bi bi-shield-check"></i></span><div><strong>Tài khoản Admin đã xác thực</strong><small>Toàn quyền quản trị và theo dõi đăng ký</small></div></div>
                </div>
            </article>
            <article class="panel-card"><div class="panel-heading"><h2>Truy cập nhanh</h2></div>
                <div class="quick-grid">
                    ${quickAction('students', 'bi-person-plus', 'Thêm sinh viên', 'Tạo hồ sơ sinh viên')}
                    ${quickAction('lecturers', 'bi-person-badge', 'Giảng viên', 'Danh sách giảng viên')}
                    ${quickAction('course-sections', 'bi-building', 'Lớp học phần', 'Lịch học và sĩ số')}
                    ${quickAction('registrations', 'bi-card-checklist', 'Đăng ký', 'Duyệt và theo dõi')}
                </div>
            </article>
        </section>`;

    const metricRequests = [
        ['students', () => springRequest('/students')],
        ['lecturers', () => springRequest('/lecturers')],
        ['employees', () => springRequest('/employees')],
        ['courses', () => springRequest('/courses')],
        ['course-sections', () => springRequest('/course-sections')],
        ['registrations', () => nestRequest('/reports/registrations')],
        ['open-registrations', () => nestRequest('/reports/course-sections')]
    ];
    const results = await Promise.allSettled(metricRequests.map(([, request]) => request()));
    if (currentNavigation !== navigationVersion) return;
    const errors = [];
    results.forEach((result, index) => {
        const [metricName] = metricRequests[index];
        const element = portalContent.querySelector(`[data-metric="${metricName}"]`);
        if (!element) return;
        if (result.status === 'rejected') {
            element.textContent = '—';
            errors.push(`${metricName}: ${result.reason?.message || 'Không tải được dữ liệu.'}`);
            return;
        }
        const payload = result.value;
        if (['students', 'lecturers', 'employees', 'courses', 'course-sections'].includes(metricName)) {
            if (!Array.isArray(payload)) {
                element.textContent = '—';
                errors.push(`${metricName}: Dữ liệu API không đúng định dạng.`);
            } else {
                element.textContent = String(payload.length);
            }
        } else {
            const summary = Array.isArray(payload) ? payload[0] : null;
            if (!summary) {
                element.textContent = '—';
                errors.push(`${metricName}: Dữ liệu API không đúng định dạng.`);
            } else if (metricName === 'registrations') {
                element.textContent = String(summary.totalRegistrations ?? 0);
            } else {
                element.textContent = String(summary.openSections ?? 0);
                portalContent.querySelector('[data-metric="full-sections"]').textContent =
                    String(summary.fullSections ?? 0);
                portalContent.querySelector('[data-metric="remaining-seats"]').textContent =
                    String(summary.remainingSeats ?? 0);
            }
        }
    });
    const dashboardStatus = portalContent.querySelector('#dashboardStatus');
    dashboardStatus.textContent = errors.length
        ? `Một số thống kê chưa tải được: ${errors.join(' ')}`
        : 'Thống kê đã được tải.';
    portalContent.querySelectorAll('[data-navigate]').forEach((button) =>
        button.addEventListener('click', () => navigate(button.dataset.navigate)));
}

function metricCard(icon, label, key, value) {
    return `<article class="metric-card"><div class="metric-icon"><i class="bi ${icon}"></i></div><div><strong data-metric="${key}">${value}</strong><span>${label}</span></div></article>`;
}

function quickAction(pageId, icon, title, description) {
    return `<button type="button" class="quick-action" data-navigate="${pageId}"><span><i class="bi ${icon}"></i></span><div><strong>${title}</strong><small>${description}</small></div><i class="bi bi-chevron-right quick-arrow"></i></button>`;
}

async function renderStudentDashboard(currentNavigation = navigationVersion) {
    portalContent.innerHTML = `
        <section class="page-heading"><div><h2>Dashboard sinh viên</h2><p>Thông tin đăng ký và lịch học của bạn.</p></div><button type="button" class="outline-button" id="studentDashboardRefresh"><i class="bi bi-arrow-clockwise"></i>Làm mới</button></section>
        <p id="studentDashboardStatus" class="dialog-status" role="status">Đang tải dữ liệu...</p>
        <section class="metric-grid">
            ${metricCard('bi-journal-check', 'Lớp mở đăng ký', 'open', '—')}
            ${metricCard('bi-card-checklist', 'Lớp đã đăng ký', 'mine', '—')}
            ${metricCard('bi-journal-bookmark', 'Tín chỉ học kỳ hiện tại', 'credits', '—')}
            ${metricCard('bi-bell', 'Thông báo chưa đọc', 'notifications', '—')}
        </section>
        <section class="dashboard-grid">
            <article class="panel-card"><div class="panel-heading"><h2>Lớp học phần đã đăng ký</h2><button class="text-button" type="button" data-navigate="my-registrations">Xem tất cả</button></div><div id="studentDashboardRegistrations"></div></article>
            <article class="panel-card"><div class="panel-heading"><h2>Lịch học sắp tới theo tuần</h2><button class="text-button" type="button" data-navigate="student-timetable">Thời khóa biểu</button></div><div id="studentDashboardSchedule"></div></article>
            <article class="panel-card"><div class="panel-heading"><h2>Tài khoản</h2></div>
                <div class="activity-item"><span class="activity-icon green"><i class="bi bi-person-check"></i></span><div><strong>${escapeHtml(state.user.fullName)}</strong><small>Mã hồ sơ: ${escapeHtml(state.user.studentCode || 'Chưa xác định')}</small></div></div>
                <button type="button" class="outline-button" data-navigate="student-profile">Thông tin cá nhân</button>
            </article>
        </section>`;
    portalContent.querySelector('#studentDashboardRefresh').addEventListener('click', () =>
        renderStudentDashboard(currentNavigation));
    try {
        const summary = await nestRequest('/student/dashboard');
        if (currentNavigation !== navigationVersion) return;
        if (!summary || !Array.isArray(summary.registrations) || !Array.isArray(summary.upcomingSchedule)) {
            throw new Error('Dữ liệu Dashboard sinh viên từ máy chủ không đúng định dạng.');
        }
        portalContent.querySelector('[data-metric="open"]').textContent = String(summary.openSectionsCount);
        portalContent.querySelector('[data-metric="mine"]').textContent = String(summary.registeredSectionsCount);
        portalContent.querySelector('[data-metric="credits"]').textContent = String(summary.currentSemesterCredits);
        portalContent.querySelector('[data-metric="notifications"]').textContent = String(summary.unreadNotifications);
        document.getElementById('studentDashboardRegistrations').innerHTML = summary.registrations.length
            ? summary.registrations.map((item) => `<div class="activity-item"><span class="activity-icon blue"><i class="bi bi-journal-check"></i></span><div><strong>${escapeHtml(item.sectionCode)} · ${escapeHtml(item.courseName || item.sectionName)}</strong><small>${escapeHtml(item.status)}</small></div></div>`).join('')
            : '<div class="empty-state"><strong>Chưa có lớp học phần được đăng ký</strong></div>';
        document.getElementById('studentDashboardSchedule').innerHTML = renderScheduleRows(summary.upcomingSchedule);
        document.getElementById('studentDashboardStatus').textContent = 'Dữ liệu Dashboard đã được cập nhật.';
    } catch (error) {
        if (currentNavigation !== navigationVersion) return;
        const status = portalContent.querySelector('#studentDashboardStatus');
        if (!status) return;
        status.innerHTML = `${escapeHtml(error.message)} <button type="button" class="text-button" id="studentDashboardRetry">Thử lại</button>`;
        portalContent.querySelector('#studentDashboardRetry').addEventListener('click', () =>
            renderStudentDashboard(currentNavigation));
    }
    if (currentNavigation !== navigationVersion) return;
    portalContent.querySelectorAll('[data-navigate]').forEach((button) =>
        button.addEventListener('click', () => navigate(button.dataset.navigate)));
}

async function renderStudentManager(currentNavigation = navigationVersion) {
    let rows;
    let classes;
    let statuses;
    portalContent.innerHTML = '<section class="panel-card"><div class="empty-state"><strong>Đang tải hồ sơ sinh viên...</strong></div></section>';
    try {
        [rows, classes, statuses] = await Promise.all([
            springRequest('/students'),
            springRequest('/student-form-options/classes?includeInactive=true'),
            springRequest('/student-form-options/statuses')
        ]);
    } catch (error) {
        if (currentNavigation !== navigationVersion) return;
        portalContent.innerHTML = `
            <section class="catalog-error" role="alert"><strong>Không tải được dữ liệu sinh viên hoặc lớp.</strong><div>${escapeHtml(error.message)}</div>
                <button type="button" class="outline-button" id="studentManagerRetry">Thử lại</button></section>`;
        document.getElementById('studentManagerRetry').addEventListener('click', renderStudentManager);
        return;
    }
    if (currentNavigation !== navigationVersion) return;
    const activeClasses = classes.filter((item) => item.isActive !== false);
    renderResourceShell({
        title: 'Quản lý sinh viên',
        description: 'Thêm, sửa, xóa và tìm kiếm hồ sơ sinh viên.',
        endpoint: '/students',
        rows,
        fields: [
            ['code', 'Mã sinh viên'],
            ['fullName', 'Họ và tên'],
            ['email', 'Email'],
            ['phone', 'Số điện thoại'],
            ['statusId', 'Trạng thái sinh viên'],
            ['studentClassessId', 'Lớp sinh viên']
        ],
        formFields: [
            ['code', 'Mã sinh viên'],
            ['fullName', 'Họ và tên'],
            ['email', 'Email'],
            ['phone', 'Số điện thoại'],
            ['statusId', 'Trạng thái sinh viên'],
            ['studentClassessId', 'Lớp sinh viên'],
            ['initialPassword', 'Mật khẩu ban đầu']
        ],
        createOnlyFields: ['initialPassword'],
        inputTypes: { initialPassword: 'password', email: 'email', phone: 'tel' },
        requiredFields: ['code', 'fullName', 'studentClassessId', 'initialPassword'],
        inputAttributes: { initialPassword: { minlength: '5', maxlength: '72', autocomplete: 'new-password' } },
        formSelects: {
            statusId: {
                rows: statuses,
                label: (item) => [item.code, item.name].filter(Boolean).join(' - ')
            },
            studentClassessId: {
                rows: classes,
                label: (item) => [item.code, item.name, item.isActive === false ? '(Ngừng hoạt động)' : ''].filter(Boolean).join(' - '),
                visibleWhen: (item, record) => item.isActive !== false
                    || normalizeIdentifier(item.id) === normalizeIdentifier(record?.studentClassessId)
            }
        },
        formNotice: activeClasses.length ? '' : 'Chưa có lớp sinh viên đang hoạt động. Hãy tạo hoặc kích hoạt lớp trước khi thêm sinh viên.',
        lookupDefinitions: {
            studentClassessId: { rows: classes, codeKey: 'code', nameKey: 'name' },
            statusId: { rows: statuses, codeKey: 'code', nameKey: 'name' }
        },
        addLabel: 'Thêm sinh viên'
    });
}

async function renderStudentClasses(currentNavigation = navigationVersion) {
    portalContent.innerHTML = '<section class="panel-card"><div class="empty-state"><strong>Đang tải lớp sinh viên...</strong></div></section>';
    let classes;
    let departments;
    let majors;
    let programs;
    let academicYears;
    let lecturers;
    let students;
    try {
        [classes, departments, majors, programs, academicYears, lecturers, students] = await Promise.all([
            springRequest('/student-classes'),
            springRequest('/departments'),
            springRequest('/majors'),
            springRequest('/training-programs'),
            springRequest('/academic-years'),
            springRequest('/lecturers'),
            springRequest('/students?includeInactive=true')
        ]);
    } catch (error) {
        if (currentNavigation !== navigationVersion) return;
        portalContent.innerHTML = `
            <section class="catalog-error" role="alert"><strong>Không tải được dữ liệu quản lý lớp sinh viên.</strong><div>${escapeHtml(error.message)}</div>
                <button type="button" class="outline-button" id="studentClassesRetry">Thử lại</button></section>`;
        document.getElementById('studentClassesRetry').addEventListener('click', renderStudentClasses);
        return;
    }
    if (currentNavigation !== navigationVersion) return;
    const lookup = {
        departments: new Map(departments.map((item) => [normalizeIdentifier(item.id), item])),
        majors: new Map(majors.map((item) => [normalizeIdentifier(item.id), item])),
        programs: new Map(programs.map((item) => [normalizeIdentifier(item.id), item])),
        academicYears: new Map(academicYears.map((item) => [normalizeIdentifier(item.id), item])),
        lecturers: new Map(lecturers.map((item) => [normalizeIdentifier(item.id), item]))
    };
    const studentCounts = new Map();
    students.forEach((student) => {
        const classId = normalizeIdentifier(student.studentClassessId || student.currentStudentClassId);
        if (classId) studentCounts.set(classId, (studentCounts.get(classId) || 0) + 1);
    });
    const display = (map, id) => {
        const item = map.get(normalizeIdentifier(id));
        if (!item) return '—';
        const code = item.code || item.lecturerCode || '';
        const name = item.name || item.fullName || '';
        return [code, name].filter(Boolean).join(' - ') || '—';
    };
    const state = { keyword: '', departmentId: '', majorId: '', academicYearId: '', status: 'all', page: 1, pageSize: 10 };
    const getFiltered = () => classes.filter((item) => {
        const keyword = state.keyword.trim().toLocaleLowerCase('vi');
        const matchesKeyword = !keyword || `${item.code || ''} ${item.name || ''}`.toLocaleLowerCase('vi').includes(keyword);
        return matchesKeyword
            && (!state.departmentId || normalizeIdentifier(item.departmentId) === normalizeIdentifier(state.departmentId))
            && (!state.majorId || normalizeIdentifier(item.majorId) === normalizeIdentifier(state.majorId))
            && (!state.academicYearId || normalizeIdentifier(item.academicYearId) === normalizeIdentifier(state.academicYearId))
            && (state.status === 'all' || (state.status === 'active') === (item.isActive !== false));
    });
    portalContent.innerHTML = `
        <section class="page-heading">
            <div><h2>Quản lý lớp sinh viên</h2><p>Quản lý lớp theo khoa, ngành, chương trình và niên khóa; lớp có hồ sơ sẽ được ngừng hoạt động thay vì xóa.</p></div>
            <button type="button" class="primary-button" id="studentClassAdd"><i class="bi bi-plus-lg"></i>Thêm lớp</button>
        </section>
        <section class="panel-card resource-card">
            <div class="resource-toolbar class-filter-toolbar">
                <div class="search-box"><i class="bi bi-search"></i><input id="studentClassSearch" type="search" placeholder="Tìm mã lớp hoặc tên lớp" /></div>
                <select class="catalog-filter" id="studentClassDepartment"><option value="">Tất cả khoa</option>${departments.map((item) => `<option value="${escapeHtml(item.id)}">${escapeHtml([item.code, item.name].filter(Boolean).join(' - '))}</option>`).join('')}</select>
                <select class="catalog-filter" id="studentClassMajor"><option value="">Tất cả ngành</option>${majors.map((item) => `<option value="${escapeHtml(item.id)}" data-department-id="${escapeHtml(item.departmentId)}">${escapeHtml([item.code, item.name].filter(Boolean).join(' - '))}</option>`).join('')}</select>
                <select class="catalog-filter" id="studentClassAcademicYear"><option value="">Tất cả niên khóa</option>${academicYears.map((item) => `<option value="${escapeHtml(item.id)}">${escapeHtml([item.code, item.name, item.year].filter(Boolean).join(' - '))}</option>`).join('')}</select>
                <select class="catalog-filter" id="studentClassStatus"><option value="all">Mọi trạng thái</option><option value="active">Đang hoạt động</option><option value="inactive">Ngừng hoạt động</option></select>
                <button type="button" class="outline-button" id="studentClassRefresh"><i class="bi bi-arrow-clockwise"></i>Làm mới</button>
            </div>
            <div id="studentClassMessage" class="catalog-error class-page-message" role="alert" hidden></div>
            <div id="studentClassTable"></div>
        </section>`;

    const departmentSelect = document.getElementById('studentClassDepartment');
    const majorSelect = document.getElementById('studentClassMajor');
    const updateMajorFilter = () => {
        Array.from(majorSelect.options).forEach((option, index) => {
            if (index === 0) return;
            option.hidden = Boolean(departmentSelect.value)
                && normalizeIdentifier(option.dataset.departmentId) !== normalizeIdentifier(departmentSelect.value);
        });
        if (majorSelect.selectedOptions[0]?.hidden) majorSelect.value = '';
        state.departmentId = departmentSelect.value;
        state.majorId = majorSelect.value;
        state.page = 1;
        renderTablePage();
    };
    const renderTablePage = () => {
        const filtered = getFiltered();
        const pageCount = Math.max(1, Math.ceil(filtered.length / state.pageSize));
        state.page = Math.min(state.page, pageCount);
        const pageRows = filtered.slice((state.page - 1) * state.pageSize, state.page * state.pageSize);
        document.getElementById('studentClassTable').innerHTML = pageRows.length ? `
            <div class="table-scroll"><table class="unified-table"><thead><tr>
                <th>Mã lớp / Tên lớp</th><th>Khoa</th><th>Ngành</th><th>Chương trình</th><th>Niên khóa</th><th>Cố vấn</th><th>Sĩ số</th><th>Trạng thái</th><th class="text-end">Thao tác</th>
            </tr></thead><tbody>${pageRows.map((item) => {
                const active = item.isActive !== false;
                const count = studentCounts.get(normalizeIdentifier(item.id)) || 0;
                return `<tr>
                    <td><strong>${escapeHtml(item.code)}</strong><small class="table-subtext">${escapeHtml(item.name)}</small></td>
                    <td>${escapeHtml(display(lookup.departments, item.departmentId))}</td>
                    <td>${escapeHtml(display(lookup.majors, item.majorId))}</td>
                    <td>${escapeHtml(display(lookup.programs, item.trainingProgramId))}</td>
                    <td>${escapeHtml(display(lookup.academicYears, item.academicYearId))}</td>
                    <td>${escapeHtml(display(lookup.lecturers, item.advisorId))}</td>
                    <td>${count}</td>
                    <td>${active ? '<span class="status-badge active">Đang hoạt động</span>' : '<span class="status-badge muted">Ngừng hoạt động</span>'}</td>
                    <td class="table-actions"><button type="button" class="status-action" data-class-action="students" data-class-id="${escapeHtml(item.id)}">Danh sách SV</button><button type="button" class="status-action" data-class-action="view" data-class-id="${escapeHtml(item.id)}">Chi tiết</button><button type="button" class="status-action" data-class-action="edit" data-class-id="${escapeHtml(item.id)}">Sửa</button><button type="button" class="status-action ${active ? 'reject' : 'approve'}" data-class-action="toggle" data-class-id="${escapeHtml(item.id)}" data-class-active="${active ? '1' : '0'}">${active ? 'Ngừng' : 'Kích hoạt'}</button></td>
                </tr>`;
            }).join('')}</tbody></table></div>
            <div class="table-footer class-table-footer"><span>${filtered.length} lớp · Trang ${state.page}/${pageCount}</span><div><button type="button" class="outline-button" id="studentClassPrevious" ${state.page <= 1 ? 'disabled' : ''}>Trước</button><button type="button" class="outline-button" id="studentClassNext" ${state.page >= pageCount ? 'disabled' : ''}>Sau</button></div></div>`
            : '<div class="empty-state"><i class="bi bi-people"></i><strong>Không có lớp phù hợp</strong></div>';
        bindClassRowActions();
        document.getElementById('studentClassPrevious')?.addEventListener('click', () => { state.page--; renderTablePage(); });
        document.getElementById('studentClassNext')?.addEventListener('click', () => { state.page++; renderTablePage(); });
    };
    const bindClassRowActions = () => {
        portalContent.querySelectorAll('[data-class-action]').forEach((button) => button.addEventListener('click', async () => {
            const item = classes.find((row) => normalizeIdentifier(row.id) === normalizeIdentifier(button.dataset.classId));
            if (!item) return;
            if (button.dataset.classAction === 'students') {
                openStudentClassRoster(item, students);
            } else if (button.dataset.classAction === 'view') {
                try {
                    const detail = await springRequest(`/student-classes/${encodeURIComponent(item.id)}`);
                    openStudentClassDetails(detail, lookup, display, studentCounts.get(normalizeIdentifier(item.id)) || 0);
                } catch (error) {
                    showClassPageError(error.message);
                }
            } else if (button.dataset.classAction === 'edit') {
                openStudentClassDialog(item, { classes, departments, majors, programs, academicYears, lecturers }, saveClass);
            } else {
                const active = button.dataset.classActive !== '1';
                const action = active ? 'kích hoạt' : 'ngừng hoạt động';
                if (!confirm(`Bạn có chắc muốn ${action} lớp ${item.code}?`)) return;
                try {
                    await springRequest(`/student-classes/${encodeURIComponent(item.id)}/status`, {
                        method: 'PATCH',
                        body: JSON.stringify({ isActive: active })
                    });
                    await renderStudentClasses();
                } catch (error) {
                    showClassPageError(error.message);
                }
            }
        }));
    };
    const saveClass = async (item, payload) => {
        await springRequest(`/student-classes${item ? `/${encodeURIComponent(item.id)}` : ''}`, {
            method: item ? 'PUT' : 'POST',
            body: JSON.stringify(payload)
        });
        await renderStudentClasses();
    };

    document.getElementById('studentClassSearch').addEventListener('input', (event) => {
        state.keyword = event.target.value;
        state.page = 1;
        renderTablePage();
    });
    departmentSelect.addEventListener('change', updateMajorFilter);
    majorSelect.addEventListener('change', () => { state.majorId = majorSelect.value; state.page = 1; renderTablePage(); });
    document.getElementById('studentClassAcademicYear').addEventListener('change', (event) => {
        state.academicYearId = event.target.value; state.page = 1; renderTablePage();
    });
    document.getElementById('studentClassStatus').addEventListener('change', (event) => {
        state.status = event.target.value; state.page = 1; renderTablePage();
    });
    document.getElementById('studentClassRefresh').addEventListener('click', renderStudentClasses);
    document.getElementById('studentClassAdd').addEventListener('click', () =>
        openStudentClassDialog(null, { classes, departments, majors, programs, academicYears, lecturers }, saveClass));
    updateMajorFilter();
}

function openStudentClassRoster(classRecord, students) {
    const classId = normalizeIdentifier(classRecord.id);
    const rows = students.filter((student) =>
        normalizeIdentifier(student.studentClassessId || student.currentStudentClassId) === classId);
    const dialog = createClassDialogShell(
        `Sinh viên lớp ${classRecord.code}`,
        'DANH SÁCH SINH VIÊN',
        false
    );
    const fields = dialog.querySelector('.dialog-fields');
    fields.innerHTML = `
        <div class="resource-toolbar">
            <div class="search-box"><i class="bi bi-search"></i><input type="search" id="classRosterSearch" placeholder="Tìm mã sinh viên, họ tên, email, số điện thoại..." /></div>
        </div>
        <div id="classRosterTable"></div>`;
    const draw = () => {
        const keyword = fields.querySelector('#classRosterSearch').value.trim().toLocaleLowerCase('vi');
        const filtered = rows.filter((student) =>
            [student.code, student.fullName, student.email, student.phone]
                .filter(Boolean).join(' ').toLocaleLowerCase('vi').includes(keyword));
        fields.querySelector('#classRosterTable').innerHTML = filtered.length
            ? `<div class="table-scroll"><table class="unified-table"><thead><tr><th>Mã sinh viên</th><th>Họ và tên</th><th>Email</th><th>Số điện thoại</th></tr></thead><tbody>${filtered.map((student) => `<tr><td>${escapeHtml(student.code || '—')}</td><td>${escapeHtml(student.fullName || '—')}</td><td>${escapeHtml(student.email || 'Chưa cập nhật')}</td><td>${escapeHtml(student.phone || 'Chưa cập nhật')}</td></tr>`).join('')}</tbody></table></div><div class="table-footer"><span>${filtered.length} / ${rows.length} sinh viên</span></div>`
            : '<div class="empty-state"><i class="bi bi-people"></i><strong>Không có sinh viên phù hợp</strong></div>';
    };
    fields.querySelector('#classRosterSearch').addEventListener('input', draw);
    dialog.querySelector('.dialog-actions').innerHTML = '<button type="button" class="outline-button class-dialog-close">Đóng</button>';
    dialog.querySelectorAll('.class-dialog-close').forEach((button) => button.addEventListener('click', () => dialog.close()));
    draw();
    dialog.showModal();
}

function openStudentClassDetails(record, lookup, display, studentCount) {
    const details = [
        ['Mã lớp', record.code],
        ['Tên lớp', record.name],
        ['Khoa', display(lookup.departments, record.departmentId)],
        ['Ngành', display(lookup.majors, record.majorId)],
        ['Chương trình đào tạo', display(lookup.programs, record.trainingProgramId)],
        ['Niên khóa', display(lookup.academicYears, record.academicYearId)],
        ['Cố vấn học tập', display(lookup.lecturers, record.advisorId)],
        ['Sĩ số hiện tại', studentCount],
        ['Trạng thái', record.isActive === false ? 'Ngừng hoạt động' : 'Đang hoạt động'],
        ['Ngày tạo', record.createdAt],
        ['Cập nhật lần cuối', record.updatedAt]
    ];
    const dialog = createClassDialogShell(record.code, 'CHI TIẾT LỚP SINH VIÊN', false);
    dialog.querySelector('.dialog-fields').innerHTML = details.map(([label, value]) =>
        `<div class="dialog-field"><label>${escapeHtml(label)}</label><div>${escapeHtml(value || '—')}</div></div>`).join('');
    dialog.querySelector('.dialog-actions').innerHTML = '<button type="button" class="outline-button class-dialog-close">Đóng</button>';
    dialog.querySelectorAll('.class-dialog-close').forEach((button) => button.addEventListener('click', () => dialog.close()));
    dialog.showModal();
}

function createClassDialogShell(title, eyebrow, withForm = true) {
    const dialog = document.createElement('dialog');
    dialog.className = 'unified-dialog';
    dialog.innerHTML = `
        <form>
            <div class="dialog-heading"><div><small>${escapeHtml(eyebrow)}</small><h2>${escapeHtml(title || 'Lớp sinh viên')}</h2></div><button type="button" class="dialog-close class-dialog-close"><i class="bi bi-x-lg"></i></button></div>
            <div class="dialog-fields"></div>
            <p class="dialog-status" role="alert"></p>
            <div class="dialog-actions"></div>
        </form>`;
    document.body.append(dialog);
    dialog.addEventListener('close', () => dialog.remove());
    dialog.querySelectorAll('.class-dialog-close').forEach((button) => button.addEventListener('click', () => dialog.close()));
    if (withForm) dialog.querySelector('form').addEventListener('submit', (event) => event.preventDefault());
    return dialog;
}

function openStudentClassDialog(record, options, onSave) {
    const selected = (value, current) => normalizeIdentifier(value) === normalizeIdentifier(current);
    const available = (item, current) => item.isActive !== false || selected(item.id, current);
    const labels = {
        department: (item) => [item.code, item.name, item.isActive === false ? '(Ngừng hoạt động)' : ''].filter(Boolean).join(' - '),
        major: (item) => [item.code, item.name, item.isActive === false ? '(Ngừng hoạt động)' : ''].filter(Boolean).join(' - '),
        program: (item) => [item.code, item.name, item.isActive === false ? '(Ngừng hoạt động)' : ''].filter(Boolean).join(' - '),
        year: (item) => [item.code, item.name, item.year].filter(Boolean).join(' - '),
        lecturer: (item) => [item.lecturerCode, item.fullName, item.isActive === false ? '(Ngừng hoạt động)' : ''].filter(Boolean).join(' - ')
    };
    const optionHtml = (items, current, label) => items.filter((item) => available(item, current))
        .map((item) => `<option value="${escapeHtml(item.id)}"${selected(item.id, current) ? ' selected' : ''}>${escapeHtml(label(item))}</option>`)
        .join('');
    const dialog = createClassDialogShell(record ? `Cập nhật lớp ${record.code}` : 'Thêm lớp sinh viên', 'QUẢN LÝ LỚP SINH VIÊN');
    const fields = dialog.querySelector('.dialog-fields');
    fields.innerHTML = `
        <div class="dialog-field"><label for="studentClassCode">Mã lớp</label><input id="studentClassCode" name="code" required maxlength="100" value="${escapeHtml(record?.code || '')}" placeholder="Ví dụ: IT24A" /></div>
        <div class="dialog-field"><label for="studentClassName">Tên lớp</label><input id="studentClassName" name="name" required maxlength="255" value="${escapeHtml(record?.name || '')}" placeholder="Ví dụ: Công nghệ thông tin 24A" /></div>
        <div class="dialog-field"><label for="studentClassFormDepartment">Khoa</label><select id="studentClassFormDepartment" name="departmentId" required><option value="">-- Chọn khoa --</option>${optionHtml(options.departments, record?.departmentId, labels.department)}</select></div>
        <div class="dialog-field"><label for="studentClassFormMajor">Ngành</label><select id="studentClassFormMajor" name="majorId" required><option value="">-- Chọn ngành --</option></select></div>
        <div class="dialog-field"><label for="studentClassFormProgram">Chương trình đào tạo</label><select id="studentClassFormProgram" name="trainingProgramId" required><option value="">-- Chọn chương trình --</option></select></div>
        <div class="dialog-field"><label for="studentClassFormYear">Niên khóa</label><select id="studentClassFormYear" name="academicYearId" required><option value="">-- Chọn niên khóa --</option>${optionHtml(options.academicYears, record?.academicYearId, labels.year)}</select></div>
        <div class="dialog-field"><label for="studentClassFormAdvisor">Cố vấn học tập (không bắt buộc)</label><select id="studentClassFormAdvisor" name="advisorId"><option value="">-- Chưa phân công --</option>${optionHtml(options.lecturers, record?.advisorId, labels.lecturer)}</select></div>
        <div class="dialog-field"><label for="studentClassFormActive">Trạng thái</label><select id="studentClassFormActive" name="isActive"><option value="true"${record?.isActive === false ? '' : ' selected'}>Hoạt động</option><option value="false"${record?.isActive === false ? ' selected' : ''}>Không hoạt động</option></select></div>`;
    const status = dialog.querySelector('.dialog-status');
    const departmentSelect = fields.querySelector('[name="departmentId"]');
    const majorSelect = fields.querySelector('[name="majorId"]');
    const programSelect = fields.querySelector('[name="trainingProgramId"]');
    const refreshMajors = (selectedMajor = '') => {
        const departmentId = departmentSelect.value;
        const rows = options.majors.filter((item) => normalizeIdentifier(item.departmentId) === normalizeIdentifier(departmentId));
        majorSelect.innerHTML = `<option value="">-- Chọn ngành --</option>${optionHtml(rows, selectedMajor || record?.majorId, labels.major)}`;
        if (!Array.from(majorSelect.options).some((item) => selected(item.value, selectedMajor || record?.majorId))) majorSelect.value = '';
        refreshPrograms(selectedMajor || majorSelect.value, record?.trainingProgramId);
    };
    const refreshPrograms = (majorId = '', selectedProgram = '') => {
        const departmentId = departmentSelect.value;
        const rows = options.programs.filter((item) =>
            normalizeIdentifier(item.departmentId) === normalizeIdentifier(departmentId)
            && normalizeIdentifier(item.majorId) === normalizeIdentifier(majorId));
        programSelect.innerHTML = `<option value="">-- Chọn chương trình --</option>${optionHtml(rows, selectedProgram, labels.program)}`;
    };
    departmentSelect.addEventListener('change', () => refreshMajors());
    majorSelect.addEventListener('change', () => refreshPrograms(majorSelect.value));
    refreshMajors(record?.majorId || '');
    dialog.querySelector('.dialog-actions').innerHTML = '<button type="button" class="outline-button class-dialog-close">Hủy</button><button type="submit" class="primary-button">Lưu lớp</button>';
    dialog.querySelectorAll('.class-dialog-close').forEach((button) => button.addEventListener('click', () => dialog.close()));
    dialog.querySelector('form').addEventListener('submit', async (event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        const payload = {
            code: String(formData.get('code') || '').trim(),
            name: String(formData.get('name') || '').trim(),
            departmentId: formData.get('departmentId'),
            majorId: formData.get('majorId'),
            trainingProgramId: formData.get('trainingProgramId'),
            academicYearId: formData.get('academicYearId'),
            advisorId: formData.get('advisorId') || null,
            isActive: formData.get('isActive') === 'true'
        };
        const major = options.majors.find((item) => selected(item.id, payload.majorId));
        const program = options.programs.find((item) => selected(item.id, payload.trainingProgramId));
        if (!major || !program
                || !selected(major.departmentId, payload.departmentId)
                || !selected(program.departmentId, payload.departmentId)
                || !selected(program.majorId, payload.majorId)) {
            status.textContent = 'Khoa, ngành và chương trình đào tạo phải thuộc đúng quan hệ.';
            return;
        }
        try {
            await onSave(record, payload);
            dialog.close();
        } catch (error) {
            status.textContent = error.message;
        }
    });
    dialog.showModal();
}

function showClassPageError(message) {
    const status = document.getElementById('studentClassMessage');
    if (status) {
        status.textContent = message;
        status.hidden = false;
    }
}

async function renderSimpleResource(endpoint, kind, currentNavigation = navigationVersion) {
    const resourceTitles = {
        employee: 'Quản lý nhân viên',
        lecturer: 'Quản lý giảng viên',
        course: 'Quản lý học phần',
        'course-section': 'Quản lý lớp học phần',
        'academic-year': 'Quản lý niên khóa'
    };
    let rows;
    try {
        rows = requireArrayPayload(await springRequest(endpoint), resourceTitles[kind] || 'danh sách');
    } catch (error) {
        if (currentNavigation === navigationVersion) {
            renderResourceLoadError(resourceTitles[kind] || 'Dữ liệu', error, () =>
                renderSimpleResource(endpoint, kind, currentNavigation));
        }
        return;
    }
    if (currentNavigation !== navigationVersion) return;
    let lookupDefinitions = {};
    let formSelects = {};
    let courseTypeOptions = [
        ['required', 'Bắt buộc'],
        ['elective', 'Tự chọn'],
        ['practical', 'Thực hành'],
        ['GENERAL', 'Đại cương'],
        ['MAJOR', 'Chuyên ngành']
    ];
    if (kind === 'employee') {
        let departments;
        try {
            departments = requireArrayPayload(await springRequest('/departments'), 'khoa');
        } catch (error) {
            if (currentNavigation === navigationVersion) {
                renderResourceLoadError('Danh sách khoa', error, () =>
                    renderSimpleResource(endpoint, kind, currentNavigation));
            }
            return;
        }
        if (currentNavigation !== navigationVersion) return;
        lookupDefinitions = {
            departmentId: { rows: departments, codeKey: 'code', nameKey: 'name' }
        };
        formSelects = {
            departmentId: {
                rows: departments,
                visibleWhen: (item, record) => item.isActive !== false
                    || normalizeIdentifier(item.id) === normalizeIdentifier(record?.departmentId),
                label: (item) => [item.code, item.name].filter(Boolean).join(' - ')
            }
        };
    } else if (kind === 'lecturer') {
        let departments;
        let employees;
        try {
            [departments, employees] = await Promise.all([
                springRequest('/departments').then((rows) => requireArrayPayload(rows, 'khoa')),
                springRequest('/lecturers/available-employees').then((rows) =>
                    requireArrayPayload(rows, 'nhân viên chưa có hồ sơ giảng viên'))
            ]);
        } catch (error) {
            if (currentNavigation === navigationVersion) {
                renderResourceLoadError('Danh sách khoa', error, () =>
                    renderSimpleResource(endpoint, kind, currentNavigation));
            }
            return;
        }
        if (currentNavigation !== navigationVersion) return;
        lookupDefinitions = {
            departmentId: { rows: departments, codeKey: 'code', nameKey: 'name' }
        };
        formSelects = {
            employeeId: {
                rows: employees,
                label: (item) => [
                    item.employeeCode,
                    item.fullName,
                    item.departmentCode,
                    item.hasUserAccount ? 'Đã có tài khoản' : 'Chưa có tài khoản'
                ].filter(Boolean).join(' - ')
            },
            departmentId: {
                rows: departments,
                label: (item) => [item.code, item.name].filter(Boolean).join(' - ')
            }
        };
    } else if (kind === 'course') {
        let departments;
        try {
            const [departmentRows, storedCourseTypes] = await Promise.all([
                springRequest('/departments'),
                springRequest('/academic-form-options/course-types')
            ]);
            departments = requireArrayPayload(departmentRows, 'khoa');
            const knownTypes = new Map(courseTypeOptions);
            requireArrayPayload(storedCourseTypes, 'danh mục học phần').forEach((value) => {
                if (!knownTypes.has(value)) knownTypes.set(value, value);
            });
            courseTypeOptions = [...knownTypes.entries()];
        } catch (error) {
            if (currentNavigation === navigationVersion) {
                renderResourceLoadError('Danh mục học phần và khoa', error, () =>
                    renderSimpleResource(endpoint, kind, currentNavigation));
            }
            return;
        }
        if (currentNavigation !== navigationVersion) return;
        lookupDefinitions = {
            departmentId: { rows: departments, codeKey: 'code', nameKey: 'name' }
        };
        formSelects = {
            departmentId: {
                rows: departments,
                label: (item) => [item.code, item.name].filter(Boolean).join(' - ')
            }
        };
    } else if (kind === 'course-section') {
        let courses;
        let semesters;
        let gradingScales;
        try {
            const lookups = await Promise.all([
                springRequest('/courses'),
                springRequest('/semesters'),
                springRequest('/academic-form-options/grading-scales')
            ]);
            courses = requireArrayPayload(lookups[0], 'học phần');
            semesters = requireArrayPayload(lookups[1], 'học kỳ');
            gradingScales = requireArrayPayload(lookups[2], 'thang điểm');
        } catch (error) {
            if (currentNavigation === navigationVersion) {
                renderResourceLoadError('Dữ liệu lớp học phần', error, () =>
                    renderSimpleResource(endpoint, kind, currentNavigation));
            }
            return;
        }
        if (currentNavigation !== navigationVersion) return;
        lookupDefinitions = {
            courseId: { rows: courses, codeKey: 'code', nameKey: 'name' },
            semesterId: { rows: semesters, codeKey: 'code', nameKey: 'name' },
            gradingScaleId: { rows: gradingScales, codeKey: 'code', nameKey: 'name' }
        };
        formSelects = {
            courseId: {
                rows: courses,
                label: (item) => [item.code, item.name].filter(Boolean).join(' - ')
            },
            semesterId: {
                rows: semesters,
                label: (item) => [item.code, item.name].filter(Boolean).join(' - ')
            },
            gradingScaleId: {
                rows: gradingScales,
                label: (item) => [item.code, item.name, item.status].filter(Boolean).join(' - ')
            }
        };
    }
    const config = {
        employee: {
            title: 'Quản lý nhân viên',
            description: 'Quản lý hồ sơ nhân sự gốc. Tạo nhân viên ở đây trước khi lập hồ sơ giảng viên.',
            fields: [['employeeCode', 'Mã nhân viên'], ['fullName', 'Họ và tên'], ['gender', 'Giới tính'], ['dateOfBirth', 'Ngày sinh'], ['email', 'Email'], ['phone', 'Số điện thoại'], ['departmentId', 'Khoa'], ['hireDate', 'Ngày vào làm'], ['isActive', 'Trạng thái']],
            formFields: [['employeeCode', 'Mã nhân viên'], ['fullName', 'Họ và tên'], ['gender', 'Giới tính'], ['dateOfBirth', 'Ngày sinh'], ['email', 'Email'], ['phone', 'Số điện thoại'], ['departmentId', 'Khoa'], ['hireDate', 'Ngày vào làm']],
            requiredFields: ['employeeCode', 'fullName', 'departmentId'],
            inputTypes: { dateOfBirth: 'date', email: 'email', phone: 'tel', hireDate: 'date' },
            inputAttributes: { employeeCode: { maxlength: '50' }, fullName: { maxlength: '255' }, gender: { maxlength: '30' }, email: { maxlength: '254' }, phone: { maxlength: '20' } },
            statusAction: true,
            hideDelete: true,
            formNotice: 'Nhân viên không tự động tạo tài khoản hoặc hồ sơ giảng viên. Mã nhân viên phải duy nhất.',
            addLabel: 'Thêm nhân viên'
        },
        lecturer: {
            title: 'Quản lý giảng viên',
            description: 'Tạo hồ sơ giảng viên từ nhân viên đã có trong hệ thống. Dùng nút “Phân công lớp” tại từng giảng viên để gán lớp học phần và xem lịch dạy.',
            fields: [['lecturerCode', 'Mã giảng viên'], ['fullName', 'Họ và tên'], ['email', 'Email'], ['phone', 'Số điện thoại'], ['departmentId', 'Khoa']],
            createFormFields: [['employeeId', 'Nhân viên có sẵn'], ['lecturerCode', 'Mã giảng viên'], ['initialPassword', 'Mật khẩu ban đầu (nếu nhân viên chưa có tài khoản)']],
            formFields: [['lecturerCode', 'Mã giảng viên'], ['fullName', 'Họ và tên'], ['email', 'Email'], ['phone', 'Số điện thoại'], ['departmentId', 'Khoa']],
            createOnlyFields: ['employeeId', 'initialPassword'],
            inputTypes: { initialPassword: 'password', email: 'email', phone: 'tel' },
            requiredFields: ['employeeId', 'lecturerCode'],
            inputAttributes: { initialPassword: { minlength: '5', maxlength: '72', autocomplete: 'new-password' }, lecturerCode: { maxlength: '50' } },
            formNotice: 'Chỉ nhân viên chưa có hồ sơ giảng viên mới xuất hiện. Nếu nhân viên chưa liên kết tài khoản, nhập mật khẩu ban đầu.',
            detailLabel: 'Phân công lớp',
            addLabel: 'Thêm giảng viên'
        },
        course: {
            title: 'Quản lý học phần',
            description: 'Quản lý thông tin học phần và danh mục theo schema hiện tại.',
            fields: [['code', 'Mã học phần'], ['name', 'Tên học phần'], ['nameEn', 'Tên tiếng Anh'], ['departmentId', 'Khoa'], ['credits', 'Số tín chỉ'], ['courseType', 'Danh mục'], ['isActive', 'Trạng thái']],
            formFields: [['code', 'Mã học phần'], ['name', 'Tên học phần'], ['nameEn', 'Tên tiếng Anh'], ['departmentId', 'Khoa'], ['credits', 'Số tín chỉ'], ['courseType', 'Danh mục'], ['description', 'Mô tả'], ['isActive', 'Đang hoạt động']],
            requiredFields: ['code', 'name', 'departmentId', 'credits', 'courseType'],
            inputTypes: { credits: 'number' },
            inputAttributes: { code: { maxlength: '50' }, name: { maxlength: '255' }, credits: { min: '0', step: '0.01' } },
            selectOptions: {
                courseType: courseTypeOptions
            },
            addLabel: 'Thêm học phần'
        },
        'academic-year': {
            title: 'Quản lý niên khóa',
            description: 'Thiết lập niên khóa và thời gian đào tạo.',
            fields: [['code', 'Mã niên khóa'], ['name', 'Tên niên khóa'], ['year', 'Niên khóa'], ['startDate', 'Ngày bắt đầu'], ['endDate', 'Ngày kết thúc'], ['isActive', 'Trạng thái']],
            addLabel: 'Thêm niên khóa'
        },
        'course-section': {
            title: 'Quản lý lớp học phần',
            description: 'Học phần, học kỳ, thang điểm, sĩ số và trạng thái lớp.',
            fields: [['code', 'Mã lớp'], ['name', 'Tên lớp'], ['courseId', 'Học phần'], ['semesterId', 'Học kỳ'], ['gradingScaleId', 'Thang điểm'], ['maxStudents', 'Sĩ số tối đa'], ['status', 'Trạng thái']],
            selectOptions: {
                status: (record) => record
                    ? [['DRAFT', 'Nháp'], ['OPEN', 'Đang mở đăng ký'], ['CLOSED', 'Đã đóng đăng ký'], ['COMPLETED', 'Đã hoàn thành'], ['CANCELLED', 'Đã hủy']]
                    : [['DRAFT', 'Nháp']]
            },
            requiredFields: ['code', 'name', 'courseId', 'semesterId', 'gradingScaleId'],
            scheduleLabel: 'Lịch học',
            formNotice: kind === 'course-section' && !(lookupDefinitions?.gradingScaleId?.rows?.length)
                ? 'Chưa có thang điểm trong cơ sở dữ liệu. Cần tạo thang điểm trước khi thêm lớp học phần.'
                : '',
            addLabel: 'Thêm lớp học phần'
        }
    }[kind];
    if (currentNavigation !== navigationVersion) return;
    renderResourceShell({
        ...config,
        endpoint,
        rows,
        lookupDefinitions,
        formSelects
    });
}

function renderResourceLoadError(title, error, retry) {
    portalContent.innerHTML = `
        <section class="page-heading"><div><h2>${escapeHtml(title)}</h2><p>Không tải được dữ liệu từ máy chủ.</p></div></section>
        <section class="panel-card resource-card">
            <div class="catalog-error" role="alert">${escapeHtml(error.message)}</div>
            <button type="button" class="outline-button" id="resourceLoadRetry"><i class="bi bi-arrow-clockwise"></i>Thử lại</button>
        </section>`;
    document.getElementById('resourceLoadRetry').addEventListener('click', retry);
}

async function renderSchoolYearPage(currentNavigation = navigationVersion) {
    const [schoolYears, semesters] = await Promise.all([
        springRequest('/school-years').catch(() => []),
        springRequest('/semesters').catch(() => [])
    ]);
    if (currentNavigation !== navigationVersion) return;
    const semesterLookup = {
        schoolYearId: { rows: schoolYears, codeKey: 'code', nameKey: 'name' }
    };
    const tabs = [
        { id: 'school-years', title: 'Năm học', rows: schoolYears, fields: [['code', 'Mã năm học'], ['name', 'Tên năm học'], ['startDate', 'Ngày bắt đầu'], ['endDate', 'Ngày kết thúc'], ['isActive', 'Trạng thái']], lookupDefinitions: null },
        { id: 'semesters', title: 'Học kỳ', rows: semesters, fields: [['code', 'Mã học kỳ'], ['name', 'Tên học kỳ'], ['schoolYearId', 'Năm học'], ['startDate', 'Ngày bắt đầu'], ['endDate', 'Ngày kết thúc'], ['isActive', 'Trạng thái']], lookupDefinitions: semesterLookup }
    ];
    renderTabbedResource('Năm học & học kỳ', 'Thiết lập năm học và học kỳ.', tabs);
}

const academicCatalogDefinitions = {
    departments: {
        title: 'Khoa',
        endpoint: '/departments',
        columns: [['code', 'Mã khoa'], ['name', 'Tên khoa'], ['establishedYear', 'Năm thành lập'], ['isActive', 'Trạng thái']],
        fields: [
            { name: 'code', label: 'Mã khoa', required: true, maxLength: 100 },
            { name: 'name', label: 'Tên khoa', required: true, maxLength: 255 },
            { name: 'establishedYear', label: 'Năm thành lập', type: 'number', min: 1, max: 32767, step: 1 },
            { name: 'description', label: 'Mô tả', type: 'textarea', maxLength: 500 },
            { name: 'isActive', label: 'Trạng thái hoạt động', type: 'active-state' }
        ]
    },
    buildings: {
        title: 'Tòa nhà',
        endpoint: '/buildings',
        columns: [['code', 'Mã tòa nhà'], ['name', 'Tên tòa nhà'], ['isActive', 'Trạng thái']],
        fields: [
            { name: 'code', label: 'Mã tòa nhà', required: true, maxLength: 50 },
            { name: 'name', label: 'Tên tòa nhà', required: true, maxLength: 255 },
            { name: 'isActive', label: 'Trạng thái hoạt động', type: 'active-state' }
        ]
    },
    rooms: {
        title: 'Phòng học',
        endpoint: '/rooms',
        columns: [['roomCode', 'Mã phòng'], ['roomName', 'Tên phòng'], ['buildingId', 'Tòa nhà'], ['isActive', 'Trạng thái']],
        fields: [
            { name: 'roomCode', label: 'Mã phòng', required: true, maxLength: 50 },
            { name: 'roomName', label: 'Tên phòng', required: true, maxLength: 255 },
            { name: 'buildingId', label: 'Tòa nhà', type: 'lookup', lookup: 'buildings', required: true },
            { name: 'isActive', label: 'Trạng thái hoạt động', type: 'active-state' }
        ]
    },
    majors: {
        title: 'Ngành',
        endpoint: '/majors',
        filters: [{ name: 'departmentId', label: 'Tất cả khoa', lookup: 'departments' }],
        columns: [['code', 'Mã ngành'], ['name', 'Tên ngành'], ['departmentId', 'Khoa'], ['effectiveDate', 'Ngày hiệu lực'], ['expiryDate', 'Ngày hết hiệu lực'], ['isActive', 'Trạng thái']],
        fields: [
            { name: 'departmentId', label: 'Khoa', type: 'lookup', lookup: 'departments', required: true },
            { name: 'code', label: 'Mã ngành', required: true, maxLength: 50 },
            { name: 'name', label: 'Tên ngành', required: true, maxLength: 255 },
            { name: 'effectiveDate', label: 'Ngày hiệu lực', type: 'date' },
            { name: 'expiryDate', label: 'Ngày hết hiệu lực', type: 'date' },
            { name: 'description', label: 'Mô tả', type: 'textarea', maxLength: 500 },
            { name: 'isActive', label: 'Trạng thái hoạt động', type: 'active-state' }
        ]
    },
    'training-programs': {
        title: 'Chương trình đào tạo',
        endpoint: '/training-programs',
        filters: [
            { name: 'departmentId', label: 'Tất cả khoa', lookup: 'departments' },
            { name: 'majorId', label: 'Tất cả ngành', lookup: 'majors', dependsOn: 'departmentId' }
        ],
        columns: [['code', 'Mã chương trình'], ['name', 'Tên chương trình'], ['departmentId', 'Khoa'], ['majorId', 'Ngành'], ['admissionYear', 'Năm tuyển sinh'], ['isActive', 'Trạng thái']],
        fields: [
            { name: 'departmentId', label: 'Khoa', type: 'lookup', lookup: 'departments', required: true },
            { name: 'majorId', label: 'Ngành', type: 'lookup', lookup: 'majors', dependsOn: 'departmentId', required: true },
            { name: 'code', label: 'Mã chương trình', required: true, maxLength: 50 },
            { name: 'name', label: 'Tên chương trình', required: true, maxLength: 255 },
            { name: 'admissionYear', label: 'Năm tuyển sinh', type: 'number', min: 1, max: 32767, step: 1 },
            { name: 'durationYears', label: 'Thời gian đào tạo (năm)', type: 'number', min: 0.1, max: 999.9, step: 0.1 },
            { name: 'totalCredits', label: 'Tổng số tín chỉ', type: 'number', min: 0, max: 9999.99, step: 0.01 },
            { name: 'effectiveDate', label: 'Ngày hiệu lực', type: 'date' },
            { name: 'expiryDate', label: 'Ngày hết hiệu lực', type: 'date' },
            { name: 'status', label: 'Trạng thái', type: 'status' },
            { name: 'description', label: 'Mô tả', type: 'textarea', maxLength: 500 },
            { name: 'isActive', label: 'Trạng thái hoạt động', type: 'active-state' }
        ]
    },
    'academic-years': {
        title: 'Niên khóa',
        endpoint: '/academic-years',
        columns: [['code', 'Mã niên khóa'], ['name', 'Tên niên khóa'], ['year', 'Niên khóa'], ['startDate', 'Ngày bắt đầu'], ['endDate', 'Ngày kết thúc'], ['isActive', 'Trạng thái']],
        fields: [
            { name: 'code', label: 'Mã niên khóa', required: true, maxLength: 100 },
            { name: 'name', label: 'Tên niên khóa', required: true, maxLength: 100 },
            { name: 'year', label: 'Khoảng niên khóa', placeholder: 'Ví dụ: 2024-2028', maxLength: 20 },
            { name: 'description', label: 'Mô tả', type: 'textarea', maxLength: 255 },
            { name: 'startDate', label: 'Ngày bắt đầu', type: 'date' },
            { name: 'endDate', label: 'Ngày kết thúc', type: 'date' },
            { name: 'isActive', label: 'Trạng thái hoạt động', type: 'active-state' }
        ]
    },
    'school-years': {
        title: 'Năm học',
        endpoint: '/school-years',
        columns: [['code', 'Mã năm học'], ['name', 'Tên năm học'], ['startDate', 'Ngày bắt đầu'], ['endDate', 'Ngày kết thúc'], ['isActive', 'Trạng thái']],
        fields: [
            { name: 'code', label: 'Mã năm học', required: true, maxLength: 100 },
            { name: 'name', label: 'Tên năm học', required: true, maxLength: 255 },
            { name: 'description', label: 'Mô tả', type: 'textarea', maxLength: 255 },
            { name: 'note', label: 'Ghi chú', type: 'textarea', maxLength: 255 },
            { name: 'startDate', label: 'Ngày bắt đầu', type: 'date' },
            { name: 'endDate', label: 'Ngày kết thúc', type: 'date' },
            { name: 'isActive', label: 'Trạng thái hoạt động', type: 'active-state' }
        ]
    },
    semesters: {
        title: 'Học kỳ',
        endpoint: '/semesters',
        filters: [{ name: 'schoolYearId', label: 'Tất cả năm học', lookup: 'school-years' }],
        columns: [['code', 'Mã học kỳ'], ['name', 'Tên học kỳ'], ['schoolYearId', 'Năm học'], ['startDate', 'Ngày bắt đầu'], ['endDate', 'Ngày kết thúc'], ['isActive', 'Trạng thái']],
        fields: [
            { name: 'schoolYearId', label: 'Năm học', type: 'lookup', lookup: 'school-years', required: true },
            { name: 'code', label: 'Mã học kỳ', required: true, maxLength: 100 },
            { name: 'name', label: 'Tên học kỳ', required: true, maxLength: 255 },
            { name: 'startDate', label: 'Ngày bắt đầu', type: 'date' },
            { name: 'endDate', label: 'Ngày kết thúc', type: 'date' },
            { name: 'isActive', label: 'Trạng thái hoạt động', type: 'active-state' }
        ]
    }
};

async function renderAcademicCatalogs(activeKey = 'departments', currentNavigation = navigationVersion) {
    portalContent.innerHTML = '<section class="panel-card"><div class="empty-state"><strong>Đang tải danh mục đào tạo...</strong></div></section>';
    const entries = Object.entries(academicCatalogDefinitions);
    let data;
    try {
        const values = await Promise.all(entries.map(([, definition]) => springRequest(definition.endpoint)));
        data = Object.fromEntries(entries.map(([key], index) => [key, values[index]]));
    } catch (error) {
        if (currentNavigation !== navigationVersion) return;
        portalContent.innerHTML = `
            <section class="page-heading"><div><h2>Danh mục đào tạo</h2><p>Không tải được dữ liệu từ Spring Boot.</p></div></section>
            <div class="catalog-error" role="alert">${escapeHtml(catalogErrorMessage(error))}</div>
            <button type="button" class="outline-button" id="catalogRetry"><i class="bi bi-arrow-clockwise"></i>Thử lại</button>`;
        document.getElementById('catalogRetry').addEventListener('click', () => renderAcademicCatalogs(activeKey));
        return;
    }
    if (currentNavigation !== navigationVersion) return;
    renderAcademicCatalogPage(data, activeKey);
}

function catalogErrorMessage(error) {
    const descriptions = {
        400: 'Dữ liệu gửi lên không hợp lệ',
        401: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Hãy đăng nhập lại',
        403: 'Tài khoản hiện tại không có quyền quản lý danh mục',
        409: 'Dữ liệu bị trùng hoặc xung đột với dữ liệu hiện có',
        500: 'Máy chủ gặp lỗi khi xử lý yêu cầu'
    };
    const description = descriptions[error.status];
    return description
        ? `${description} (HTTP ${error.status}): ${error.message}`
        : error.message || 'Không thể kết nối máy chủ.';
}

function renderAcademicCatalogPage(data, activeKey) {
    const definition = academicCatalogDefinitions[activeKey];
    const tabs = Object.entries(academicCatalogDefinitions).map(([key, item]) =>
        `<button type="button" class="resource-tab${key === activeKey ? ' active' : ''}" data-catalog-tab="${key}">${escapeHtml(item.title)}</button>`
    ).join('');
    const filters = (definition.filters || []).map((filter) => `
        <select class="catalog-filter" aria-label="${escapeHtml(filter.label)}" data-catalog-filter="${filter.name}">
            ${renderCatalogFilterOptions(filter, data, '')}
        </select>`).join('');
    portalContent.innerHTML = `
        <section class="page-heading"><div><h2>Danh mục đào tạo</h2><p>Quản lý các danh mục và quan hệ dữ liệu dùng chung trong hệ thống.</p></div>
            <button type="button" class="primary-button" id="catalogAdd"><i class="bi bi-plus-lg"></i>Thêm ${escapeHtml(definition.title.toLocaleLowerCase('vi'))}</button></section>
        <section class="panel-card resource-card">
            <div class="resource-toolbar catalog-tabs">${tabs}</div>
            <div class="resource-toolbar catalog-toolbar">
                <div class="search-box"><i class="bi bi-search"></i><input id="catalogSearch" type="search" placeholder="Tìm kiếm ${escapeHtml(definition.title.toLocaleLowerCase('vi'))}..." /></div>
                <select class="catalog-filter" aria-label="Lọc trạng thái" data-catalog-filter="isActive">
                    <option value="">Mọi trạng thái</option><option value="true">Đang hoạt động</option><option value="false">Ngừng hoạt động</option>
                </select>
                ${filters}
                <button type="button" class="outline-button" id="catalogRefresh"><i class="bi bi-arrow-clockwise"></i>Làm mới</button>
            </div>
            <div id="catalogPageStatus" class="catalog-error" role="alert" hidden></div>
            <div id="catalogTable"></div>
        </section>
        <dialog id="catalogDialog" class="unified-dialog"></dialog>`;

    const drawTable = () => {
        const search = document.getElementById('catalogSearch').value.trim().toLocaleLowerCase('vi');
        const activeFilter = portalContent.querySelector('[data-catalog-filter="isActive"]').value;
        const relatedFilters = [...portalContent.querySelectorAll('[data-catalog-filter]')]
            .filter((select) => select.dataset.catalogFilter !== 'isActive')
            .map((select) => [select.dataset.catalogFilter, select.value]);
        const rows = (data[activeKey] || []).filter((row) => {
            if (activeFilter !== '' && String(Boolean(row.isActive)) !== activeFilter) return false;
            if (relatedFilters.some(([key, value]) => value && normalizeIdentifier(row[key]) !== normalizeIdentifier(value))) return false;
            return !search || catalogSearchText(activeKey, row, data).includes(search);
        });
        document.getElementById('catalogTable').innerHTML = renderCatalogTable(activeKey, rows, data);
        bindCatalogActions(activeKey, data);
    };

    portalContent.querySelectorAll('[data-catalog-tab]').forEach((button) =>
        button.addEventListener('click', () => renderAcademicCatalogPage(data, button.dataset.catalogTab)));
    portalContent.querySelectorAll('[data-catalog-filter]').forEach((select) => {
        select.addEventListener('change', () => {
            if (select.dataset.catalogFilter === 'departmentId') {
                const majorFilter = portalContent.querySelector('[data-catalog-filter="majorId"]');
                if (majorFilter) {
                    majorFilter.innerHTML = renderCatalogFilterOptions(
                        academicCatalogDefinitions[activeKey].filters.find((filter) => filter.name === 'majorId'),
                        data, select.value);
                }
            }
            drawTable();
        });
    });
    document.getElementById('catalogSearch').addEventListener('input', drawTable);
    document.getElementById('catalogRefresh').addEventListener('click', () => renderAcademicCatalogs(activeKey));
    document.getElementById('catalogAdd').addEventListener('click', () => openCatalogForm(activeKey, null, data));
    drawTable();
}

function renderCatalogFilterOptions(filter, data, parentValue) {
    const options = (data[filter.lookup] || []).filter((item) =>
        (!parentValue || filter.name !== 'majorId'
            || normalizeIdentifier(item.departmentId) === normalizeIdentifier(parentValue))
        && Boolean(item.isActive)
    );
    return `<option value="">${escapeHtml(filter.label)}</option>${options.map((item) =>
        `<option value="${escapeHtml(item.id)}">${escapeHtml(catalogReferenceLabel(item))}</option>`
    ).join('')}`;
}

function catalogSearchText(key, row, data) {
    const values = Object.values(row).filter((value) => value != null).map(String);
    for (const [field, lookup] of Object.entries({
        departmentId: 'departments',
        majorId: 'majors',
        schoolYearId: 'school-years',
        buildingId: 'buildings'
    })) {
        if (row[field]) {
            const related = (data[lookup] || []).find((item) => normalizeIdentifier(item.id) === normalizeIdentifier(row[field]));
            if (related) values.push(catalogReferenceLabel(related));
        }
    }
    return values.join(' ').toLocaleLowerCase('vi');
}

function catalogReferenceLabel(item) {
    return [item.code, item.name].filter(Boolean).join(' - ') || item.fullName || 'Không có tên';
}

function catalogDisplayValue(key, value, data) {
    if (value == null || value === '') return '<span class="muted-value">Chưa cập nhật</span>';
    if (key === 'isActive') {
        return value
            ? '<span class="status-badge active">Đang hoạt động</span>'
            : '<span class="status-badge muted">Ngừng hoạt động</span>';
    }
    const relatedResources = {
        departmentId: 'departments',
        majorId: 'majors',
        schoolYearId: 'school-years',
        buildingId: 'buildings'
    };
    const lookup = relatedResources[key];
    if (lookup) {
        const related = (data[lookup] || []).find((item) => normalizeIdentifier(item.id) === normalizeIdentifier(value));
        return escapeHtml(related ? catalogReferenceLabel(related) : 'Danh mục liên quan không còn hoạt động');
    }
    if (key === 'startDate' || key === 'endDate' || key === 'effectiveDate' || key === 'expiryDate') {
        return escapeHtml(String(value).slice(0, 10));
    }
    return escapeHtml(String(value));
}

function renderCatalogTable(key, rows, data) {
    const definition = academicCatalogDefinitions[key];
    if (!rows.length) {
        return `<div class="empty-state"><i class="bi bi-inbox"></i><strong>Không có bản ghi phù hợp</strong><span>Thử thay đổi từ khóa hoặc bộ lọc.</span></div>`;
    }
    const body = rows.map((row) => `
        <tr>${definition.columns.map(([field]) =>
            `<td>${catalogDisplayValue(field, row[field], data)}</td>`
        ).join('')}
            <td class="table-actions">
                <button type="button" class="icon-button" title="Xem chi tiết" aria-label="Xem chi tiết" data-catalog-action="detail" data-id="${escapeHtml(row.id)}"><i class="bi bi-eye"></i></button>
                <button type="button" class="icon-button edit" title="Sửa" aria-label="Sửa" data-catalog-action="edit" data-id="${escapeHtml(row.id)}"><i class="bi bi-pencil-square"></i></button>
                <button type="button" class="icon-button delete" title="Xóa mềm" aria-label="Xóa mềm" data-catalog-action="delete" data-id="${escapeHtml(row.id)}"><i class="bi bi-trash"></i></button>
            </td>
        </tr>`).join('');
    return `<div class="table-scroll"><table class="unified-table"><thead><tr>${definition.columns.map(([, label]) =>
        `<th>${escapeHtml(label)}</th>`
    ).join('')}<th class="text-end">Thao tác</th></tr></thead><tbody>${body}</tbody></table></div>
        <div class="table-footer"><span>${rows.length} bản ghi</span></div>`;
}

function bindCatalogActions(key, data) {
    document.querySelectorAll('[data-catalog-action]').forEach((button) => {
        button.addEventListener('click', async () => {
            const action = button.dataset.catalogAction;
            const definition = academicCatalogDefinitions[key];
            try {
                if (action === 'delete') {
                    if (!confirm('Xóa mềm bản ghi này? Dữ liệu vẫn được giữ trong cơ sở dữ liệu.')) return;
                    await springRequest(`${definition.endpoint}/${encodeURIComponent(button.dataset.id)}`, { method: 'DELETE' });
                    await renderAcademicCatalogs(key);
                    return;
                }
                const record = await springRequest(`${definition.endpoint}/${encodeURIComponent(button.dataset.id)}`);
                if (action === 'edit') openCatalogForm(key, record, data);
                else showCatalogDetails(key, record, data);
            } catch (error) {
                const status = document.getElementById('catalogPageStatus');
                status.textContent = catalogErrorMessage(error);
                status.hidden = false;
            }
        });
    });
}

function showCatalogDetails(key, record, data) {
    const definition = academicCatalogDefinitions[key];
    const dialog = document.getElementById('catalogDialog');
    const details = definition.fields.map((field) => `
        <div><dt>${escapeHtml(field.label)}</dt><dd>${catalogDisplayValue(field.name, record[field.name], data)}</dd></div>`
    ).join('');
    dialog.innerHTML = `
        <div class="dialog-heading"><div><small>CHI TIẾT DANH MỤC</small><h2>${escapeHtml(definition.title)}</h2></div>
            <button type="button" class="dialog-close" data-catalog-close aria-label="Đóng"><i class="bi bi-x-lg"></i></button></div>
        <dl class="catalog-details">${details}</dl>
        <div class="dialog-actions"><button type="button" class="outline-button" data-catalog-close>Đóng</button></div>`;
    dialog.querySelectorAll('[data-catalog-close]').forEach((button) => button.addEventListener('click', () => dialog.close()));
    dialog.showModal();
}

function openCatalogForm(key, record, data) {
    const definition = academicCatalogDefinitions[key];
    const dialog = document.getElementById('catalogDialog');
    const inputs = definition.fields.map((field) => renderCatalogField(field, record, data)).join('');
    dialog.innerHTML = `
        <form id="catalogForm">
            <div class="dialog-heading"><div><small>QUẢN LÝ ĐÀO TẠO</small><h2>${record ? 'Cập nhật' : 'Thêm'} ${escapeHtml(definition.title.toLocaleLowerCase('vi'))}</h2></div>
                <button type="button" class="dialog-close" data-catalog-close aria-label="Đóng"><i class="bi bi-x-lg"></i></button></div>
            <p id="catalogFormStatus" class="dialog-status" role="alert"></p>
            <div class="dialog-fields">${inputs}</div>
            <div class="dialog-actions"><button type="button" class="outline-button" data-catalog-close>Hủy</button><button type="submit" class="primary-button">Lưu dữ liệu</button></div>
        </form>`;
    dialog.querySelectorAll('[data-catalog-close]').forEach((button) => button.addEventListener('click', () => dialog.close()));
    const form = dialog.querySelector('#catalogForm');
    const majorSelect = form.elements.namedItem('majorId');
    const departmentSelect = form.elements.namedItem('departmentId');
    if (majorSelect && departmentSelect) {
        departmentSelect.addEventListener('change', () => {
            const currentMajorId = majorSelect.value;
            populateCatalogMajorOptions(majorSelect, data, departmentSelect.value, currentMajorId);
        });
    }
    dialog.showModal();
    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const status = dialog.querySelector('#catalogFormStatus');
        const submit = form.querySelector('[type="submit"]');
        const payload = {};
        for (const field of definition.fields) {
            const input = form.elements.namedItem(field.name);
            if (field.type === 'active-state') payload[field.name] = input.value === 'true';
            else if (!input.value.trim()) payload[field.name] = null;
            else payload[field.name] = field.type === 'number' ? Number(input.value) : input.value.trim();
        }
        submit.disabled = true;
        try {
            await springRequest(`${definition.endpoint}${record ? `/${encodeURIComponent(record.id)}` : ''}`, {
                method: record ? 'PUT' : 'POST',
                body: JSON.stringify(payload)
            });
            dialog.close();
            await renderAcademicCatalogs(key);
        } catch (error) {
            status.textContent = catalogErrorMessage(error);
        } finally {
            submit.disabled = false;
        }
    });
}

function renderCatalogField(field, record, data) {
    const value = record?.[field.name];
    const required = field.required ? ' required' : '';
    const maxLength = field.maxLength ? ` maxlength="${field.maxLength}"` : '';
    if (field.type === 'active-state') {
        const selected = value === false ? 'false' : 'true';
        return `<div class="dialog-field"><label>${escapeHtml(field.label)}</label><select name="${field.name}"><option value="true"${selected === 'true' ? ' selected' : ''}>Hoạt động</option><option value="false"${selected === 'false' ? ' selected' : ''}>Không hoạt động</option></select></div>`;
    }
    if (field.type === 'status') {
        const existing = (data['training-programs'] || [])
            .map((item) => item.status)
            .filter((status) => status != null && String(status).trim() !== '');
        const selectedStatus = value == null ? 'ACTIVE' : String(value);
        const statuses = [...new Set([...existing, selectedStatus, 'ACTIVE', 'INACTIVE']
            .filter((status) => status != null && String(status).trim() !== '')
            .map(String))];
        const options = statuses.map((status) => {
            const selected = selectedStatus.toLocaleUpperCase('vi') === status.toLocaleUpperCase('vi');
            return `<option value="${escapeHtml(status)}"${selected ? ' selected' : ''}>${escapeHtml(statusDisplayName(status))}</option>`;
        }).join('');
        return `<div class="dialog-field"><label>${escapeHtml(field.label)}</label><select name="${field.name}"${required}><option value="">-- Chọn trạng thái --</option>${options}</select></div>`;
    }
    if (field.type === 'lookup') {
        const selectOptions = catalogLookupItems(field, record, data);
        const options = selectOptions.map((item) =>
            `<option value="${escapeHtml(item.id)}"${normalizeIdentifier(item.id) === normalizeIdentifier(value) ? ' selected' : ''}>${escapeHtml(catalogReferenceLabel(item))}</option>`
        ).join('');
        const emptyHint = selectOptions.length ? '' : field.lookup === 'buildings'
            ? '<small>Chưa có tòa nhà đang hoạt động. Hãy tạo/kích hoạt tòa nhà trước.</small>'
            : '';
        return `<div class="dialog-field"><label>${escapeHtml(field.label)}</label><select name="${field.name}"${required}><option value="">-- Chọn ${escapeHtml(field.label.toLocaleLowerCase('vi'))} --</option>${options}</select>${emptyHint}</div>`;
    }
    const type = field.type || 'text';
    const safeValue = value == null ? '' : type === 'date' ? String(value).slice(0, 10) : String(value);
    const limits = ['min', 'max', 'step'].filter((key) => field[key] != null)
        .map((key) => `${key}="${field[key]}"`).join(' ');
    if (type === 'textarea') {
        return `<div class="dialog-field"><label>${escapeHtml(field.label)}</label><textarea name="${field.name}" rows="3"${maxLength}>${escapeHtml(safeValue)}</textarea></div>`;
    }
    return `<div class="dialog-field"><label>${escapeHtml(field.label)}</label><input name="${field.name}" type="${type}" value="${escapeHtml(safeValue)}"${required}${maxLength}${limits ? ` ${limits}` : ''} placeholder="${escapeHtml(field.placeholder || '')}"></div>`;
}

function statusDisplayName(status) {
    const known = {
        ACTIVE: 'Hoạt động',
        INACTIVE: 'Không hoạt động',
        DRAFT: 'Nháp',
        OPEN: 'Đang mở đăng ký',
        CLOSED: 'Đã đóng đăng ký',
        COMPLETED: 'Đã hoàn thành',
        CANCELLED: 'Đã hủy'
    };
    return known[String(status).toUpperCase()] || String(status);
}

function catalogLookupItems(field, record, data) {
    const parentValue = field.dependsOn
        ? document.querySelector(`#catalogForm [name="${field.dependsOn}"]`)?.value || record?.[field.dependsOn]
        : '';
    return (data[field.lookup] || []).filter((item) => {
        const active = Boolean(item.isActive) || normalizeIdentifier(item.id) === normalizeIdentifier(record?.[field.name]);
        const parentMatches = !field.dependsOn || (parentValue
            && normalizeIdentifier(item.departmentId) === normalizeIdentifier(parentValue));
        return active && parentMatches;
    });
}

function populateCatalogMajorOptions(select, data, departmentId, selectedMajorId) {
    const majors = (data.majors || []).filter((item) =>
        Boolean(item.isActive)
        && normalizeIdentifier(item.departmentId) === normalizeIdentifier(departmentId));
    select.innerHTML = '<option value="">-- Chọn ngành --</option>' + majors.map((item) =>
        `<option value="${escapeHtml(item.id)}">${escapeHtml(catalogReferenceLabel(item))}</option>`
    ).join('');
    if (majors.some((item) => normalizeIdentifier(item.id) === normalizeIdentifier(selectedMajorId))) {
        select.value = selectedMajorId;
    }
}

function renderTabbedResource(title, description, tabs) {
    portalContent.innerHTML = `
        <section class="page-heading"><div><h2>${escapeHtml(title)}</h2><p>${escapeHtml(description)}</p></div></section>
        <section class="panel-card resource-card">
            <div class="resource-toolbar">
                <div class="resource-tabs">${tabs.map((tab, index) => `<button type="button" class="resource-tab${index === 0 ? ' active' : ''}" data-tab-index="${index}">${escapeHtml(tab.title)}</button>`).join('')}</div>
            </div>
            <div id="tabbedResourceTable"></div>
        </section>`;
    const tableContainer = document.getElementById('tabbedResourceTable');
    const showTab = (index) => {
        document.querySelectorAll('.resource-tab').forEach((tab, tabIndex) =>
            tab.classList.toggle('active', tabIndex === index));
        tableContainer.innerHTML = renderTable(tabs[index].rows, tabs[index].fields, tabs[index].lookupDefinitions);
    };
    portalContent.querySelectorAll('.resource-tab').forEach((tab) =>
        tab.addEventListener('click', () => showTab(Number(tab.dataset.tabIndex))));
    showTab(0);
}

function renderResourceShell(config) {
    portalContent.innerHTML = `
        <section class="page-heading">
            <div><h2>${escapeHtml(config.title)}</h2><p>${escapeHtml(config.description)}</p></div>
            <button type="button" class="primary-button" id="resourceAdd"><i class="bi bi-plus-lg"></i>${escapeHtml(config.addLabel || 'Thêm mới')}</button>
        </section>
        <section class="panel-card resource-card">
            <div class="resource-toolbar">
                <div class="search-box"><i class="bi bi-search"></i><input id="resourceSearch" type="search" placeholder="Tìm kiếm..." /></div>
                <button type="button" class="outline-button" id="resourceRefresh"><i class="bi bi-arrow-clockwise"></i>Làm mới</button>
            </div>
            <p id="resourceRefreshStatus" class="dialog-status" role="status"></p>
            <div id="resourceTable">${renderTable(config.rows, config.fields, config.lookupDefinitions, config)}</div>
        </section>
        <dialog id="resourceDialog" class="unified-dialog">
            <form id="resourceForm">
                <div class="dialog-heading"><div><small>QUẢN LÝ ĐÀO TẠO</small><h2 id="resourceDialogTitle">${escapeHtml(config.addLabel || 'Thêm mới')}</h2></div><button type="button" class="dialog-close" id="resourceDialogClose"><i class="bi bi-x-lg"></i></button></div>
                <p id="resourceDialogStatus" class="dialog-status"></p>
                <div class="dialog-actions"><button type="button" class="outline-button" id="resourceDialogCancel">Hủy</button><button type="submit" class="primary-button">Lưu dữ liệu</button></div>
            </form>
        </dialog>`;

    const search = document.getElementById('resourceSearch');
    search.addEventListener('input', () => {
        const keyword = search.value.trim().toLocaleLowerCase('vi');
        const filtered = config.rows.filter((row) =>
            Object.values(row).some((value) => value != null && String(value).toLocaleLowerCase('vi').includes(keyword)));
        document.getElementById('resourceTable').innerHTML = renderTable(filtered, config.fields, config.lookupDefinitions, config);
        bindResourceTableActions(config);
    });
    bindResourceTableActions(config);

    document.getElementById('resourceAdd').addEventListener('click', () => openResourceDialog(config));
    document.getElementById('resourceRefresh').addEventListener('click', async () => {
        const status = document.getElementById('resourceRefreshStatus');
        status.textContent = 'Đang làm mới...';
        try {
            const rows = requireArrayPayload(await springRequest(config.endpoint), config.title);
            config.rows = rows;
            document.getElementById('resourceTable').innerHTML = renderTable(rows, config.fields, config.lookupDefinitions, config);
            bindResourceTableActions(config);
            status.textContent = '';
        } catch (error) {
            status.textContent = `Không thể làm mới dữ liệu: ${error.message}`;
        }
    });
}

function renderTable(rows, fields, lookupDefinitions = null, config = {}) {
    if (!Array.isArray(rows) || !rows.length) {
        return `<div class="empty-state"><i class="bi bi-inbox"></i><strong>Chưa có dữ liệu</strong><span>Chưa có bản ghi nào. Dùng nút Thêm ở phía trên để tạo dữ liệu.</span></div>`;
    }
    const body = rows.map((row) => `
        <tr>
            ${fields.map(([key, label]) => `<td><span class="mobile-label">${escapeHtml(label)}</span>${renderValue(key, row[key], lookupDefinitions)}</td>`).join('')}
            <td class="table-actions">${config.detailLabel ? `<button type="button" class="outline-button" data-lecturer-details-id="${escapeHtml(row.id)}" aria-label="${escapeHtml(config.detailLabel)}"><i class="bi bi-person-lines-fill"></i>${escapeHtml(config.detailLabel)}</button>` : ''}${config.scheduleLabel ? `<button type="button" class="icon-button" data-course-section-schedules-id="${escapeHtml(row.id)}" title="${escapeHtml(config.scheduleLabel)}"><i class="bi bi-calendar-week"></i></button>` : ''}${config.statusAction ? `<button type="button" class="status-action ${row.isActive ? 'reject' : 'approve'}" data-toggle-active-id="${escapeHtml(row.id)}" data-next-active="${row.isActive ? 'false' : 'true'}">${row.isActive ? 'Vô hiệu hóa' : 'Kích hoạt'}</button>` : ''}<button type="button" class="icon-button edit" data-edit-id="${escapeHtml(row.id)}" title="Sửa"><i class="bi bi-pencil-square"></i></button>${config.hideDelete ? '' : '<button type="button" class="icon-button delete" data-delete-id="' + escapeHtml(row.id) + '" title="Xóa"><i class="bi bi-trash"></i></button>'}</td>
        </tr>`).join('');
    return `<div class="table-scroll"><table class="unified-table"><thead><tr>${fields.map(([, label]) => `<th>${escapeHtml(label)}</th>`).join('')}<th class="text-end">Thao tác</th></tr></thead><tbody>${body}</tbody></table></div><div class="table-footer"><span>${rows.length} bản ghi</span></div>`;
}

function renderValue(key, value, lookupDefinitions = null) {
    if (value == null || value === '') return '<span class="muted-value">Chưa cập nhật</span>';
    if (key === 'isActive') return value ? '<span class="status-badge active">Đang hiệu lực</span>' : '<span class="status-badge muted">Ngừng hiệu lực</span>';
    if (key === 'status') {
        const statusLabels = {
            DRAFT: 'Mới tạo, đang chuẩn bị',
            OPEN: 'Đang mở đăng ký',
            CLOSED: 'Đã đóng đăng ký',
            COMPLETED: 'Đã kết thúc và hoàn thành',
            CANCELLED: 'Lớp bị hủy',
            REGISTERED: 'Chờ duyệt',
            CONFIRMED: 'Đã duyệt',
            REJECTED: 'Đã từ chối',
            STUDYING: 'Đang học',
            DROPPED: 'Đã rút'
        };
        const normalizedStatus = String(value).toUpperCase();
        const label = statusLabels[normalizedStatus] || String(value);
        const kind = ['OPEN', 'CONFIRMED', 'COMPLETED'].includes(normalizedStatus) ? 'active'
            : ['CLOSED', 'CANCELLED', 'DROPPED', 'REJECTED'].includes(normalizedStatus) ? 'muted'
            : 'waiting';
        return `<span class="status-badge ${kind}">${escapeHtml(label)}</span>`;
    }
    if (key === 'courseType') {
        const courseLabels = { required: 'Bắt buộc', elective: 'Tự chọn', practical: 'Thực hành', GENERAL: 'Đại cương', MAJOR: 'Chuyên ngành' };
        return escapeHtml(courseLabels[String(value)] || courseLabels[String(value).toUpperCase()] || String(value));
    }
    const lookup = lookupDefinitions?.[key];
    if (lookup && Array.isArray(lookup.rows)) {
        const found = lookup.rows.find((item) => normalizeIdentifier(item.id) === normalizeIdentifier(value));
        if (found) {
            const code = found.code || found.lecturerCode || found.studentCode;
            const name = found.name || found.fullName || found.roomName;
            return escapeHtml([code, name].filter(Boolean).join(' — ') || String(value));
        }
    }
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) return escapeHtml(value.slice(0, 16).replace('T', ' '));
    return escapeHtml(String(value));
}

function bindResourceTableActions(config) {
    document.querySelectorAll('[data-lecturer-details-id]').forEach((button) =>
        button.addEventListener('click', () => openLecturerDetails(button.dataset.lecturerDetailsId, config)));
    document.querySelectorAll('[data-course-section-schedules-id]').forEach((button) =>
        button.addEventListener('click', () => openCourseSectionSchedules(button.dataset.courseSectionSchedulesId, config)));
    document.querySelectorAll('[data-delete-id]').forEach((button) => {
        button.addEventListener('click', async () => {
            if (!confirm('Xóa mềm bản ghi này?')) return;
            await springRequest(`/${config.endpoint.split('/').filter(Boolean).pop()}/${encodeURIComponent(button.dataset.deleteId)}`, { method: 'DELETE' }).catch((error) => alert(error.message));
            const rows = await springRequest(config.endpoint).catch(() => []);
            config.rows = rows;
            document.getElementById('resourceTable').innerHTML = renderTable(rows, config.fields, config.lookupDefinitions, config);
            bindResourceTableActions(config);
        });
    });
    document.querySelectorAll('[data-edit-id]').forEach((button) =>
        button.addEventListener('click', () => openResourceDialog(config, config.rows.find((row) => row.id === button.dataset.editId))));
    document.querySelectorAll('[data-toggle-active-id]').forEach((button) => {
        button.addEventListener('click', async () => {
            button.disabled = true;
            try {
                await springRequest(`${config.endpoint}/${encodeURIComponent(button.dataset.toggleActiveId)}/status`, {
                    method: 'PATCH',
                    body: JSON.stringify({ isActive: button.dataset.nextActive === 'true' })
                });
                const rows = requireArrayPayload(await springRequest(config.endpoint), 'nhân viên');
                config.rows = rows;
                document.getElementById('resourceTable').innerHTML =
                    renderTable(rows, config.fields, config.lookupDefinitions, config);
                bindResourceTableActions(config);
            } catch (error) {
                alert(error.message);
                button.disabled = false;
            }
        });
    });
}

async function openLecturerDetails(lecturerId, config) {
    const lecturer = config.rows.find((row) => normalizeIdentifier(row.id) === normalizeIdentifier(lecturerId));
    if (!lecturer) return;

    const dialog = document.createElement('dialog');
    dialog.className = 'unified-dialog lecturer-details-dialog';
    dialog.innerHTML = `
        <div class="dialog-heading"><div><small>HỒ SƠ GIẢNG VIÊN</small><h2>${escapeHtml(lecturer.fullName || lecturer.lecturerCode)}</h2></div><button type="button" class="dialog-close" aria-label="Đóng"><i class="bi bi-x-lg"></i></button></div>
        <div class="lecturer-details-content"><div class="empty-state"><strong>Đang tải thông tin giảng dạy...</strong></div></div>
        <p class="dialog-status" role="alert"></p>
        <div class="dialog-actions"><button type="button" class="outline-button lecturer-details-close">Đóng</button></div>`;
    document.body.append(dialog);
    dialog.addEventListener('close', () => dialog.remove());
    dialog.querySelectorAll('.dialog-close, .lecturer-details-close').forEach((button) =>
        button.addEventListener('click', () => dialog.close()));
    dialog.showModal();

    const content = dialog.querySelector('.lecturer-details-content');
    const status = dialog.querySelector('.dialog-status');
    const weekdayLabels = ['', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];
    const formatTime = (value) => value == null ? '' : String(value).slice(0, 5);

    const renderDetails = async () => {
        status.textContent = '';
        content.innerHTML = '<div class="empty-state"><strong>Đang tải thông tin giảng dạy...</strong></div>';
        try {
            const [teachingRows, majors, sections, courses, assignments] = await Promise.all([
                springRequest(`/lecturers/${encodeURIComponent(lecturer.id)}/teaching`),
                springRequest('/majors'),
                springRequest('/course-sections'),
                springRequest('/courses'),
                springRequest('/lecturer-course-classes')
            ]);
            const lecturerInfo = teachingRows.find((row) => row.departmentId) || teachingRows[0] || {};
            const lecturerMajors = majors.filter((major) =>
                normalizeIdentifier(major.departmentId) === normalizeIdentifier(lecturerInfo.departmentId)
                && major.isActive !== false);
            const assignmentGroups = new Map();
            teachingRows.filter((row) => row.assignmentId).forEach((row) => {
                if (!assignmentGroups.has(row.assignmentId)) {
                    assignmentGroups.set(row.assignmentId, { ...row, schedules: [] });
                }
                if (row.scheduleId) assignmentGroups.get(row.assignmentId).schedules.push(row);
            });
            const assignedSectionIds = new Set(assignments
                .filter((assignment) => assignment.isActive !== false)
                .map((assignment) => normalizeIdentifier(assignment.courseSectionId || assignment.courseClassId)));
            const availableSections = sections.filter((section) =>
                section.isActive !== false
                && !['COMPLETED', 'CANCELLED'].includes(String(section.status || '').toUpperCase())
                && !assignedSectionIds.has(normalizeIdentifier(section.id)));
            const courseById = new Map(courses.map((course) => [normalizeIdentifier(course.id), course]));
            const groupsHtml = [...assignmentGroups.values()].map((assignment) => {
                const course = courseById.get(normalizeIdentifier(assignment.courseId));
                const scheduleHtml = assignment.schedules.length
                    ? assignment.schedules.map((schedule) => `
                        <div class="lecturer-schedule-row">
                            <span>${escapeHtml(weekdayLabels[Number(schedule.weekday)] || 'Chưa rõ thứ')}</span>
                            <strong>${escapeHtml(formatTime(schedule.startTime))} – ${escapeHtml(formatTime(schedule.endTime))}</strong>
                            <small>${escapeHtml(schedule.scheduleType || '')}</small>
                            <small>${escapeHtml([schedule.effectiveFrom, schedule.effectiveTo].filter(Boolean).join(' – ') || 'Không giới hạn')}</small>
                        </div>`).join('')
                    : '<p class="muted-value">Chưa có lịch học cho lớp này.</p>';
                return `
                    <article class="lecturer-assignment-card">
                        <div class="lecturer-assignment-heading">
                            <div><strong>${escapeHtml([assignment.courseSectionCode, assignment.courseSectionName].filter(Boolean).join(' — ') || 'Lớp học phần')}</strong>
                            <span>${escapeHtml([course?.code || assignment.courseCode, course?.name || assignment.courseName].filter(Boolean).join(' — ') || 'Chưa gắn học phần')}</span>
                            <small>Khoa học phần: ${escapeHtml(assignment.courseDepartmentName || 'Chưa cập nhật')}</small></div>
                            <button type="button" class="outline-button lecturer-assignment-delete" data-assignment-id="${escapeHtml(assignment.assignmentId)}">Gỡ phân công</button>
                        </div>
                        <div class="lecturer-schedule-list">${scheduleHtml}</div>
                    </article>`;
            }).join('');

            content.innerHTML = `
                <section class="lecturer-profile-summary">
                    <div><small>ID giảng viên</small><code>${escapeHtml(lecturer.id)}</code></div>
                    <div><small>Mã giảng viên</small><strong>${escapeHtml(lecturer.lecturerCode || '—')}</strong></div>
                    <div><small>Họ và tên</small><strong>${escapeHtml(lecturer.fullName || '—')}</strong></div>
                    <div><small>Khoa công tác</small><strong>${escapeHtml(lecturerInfo.departmentName || 'Chưa cập nhật')}</strong></div>
                    <div class="lecturer-profile-wide"><small>Ngành thuộc khoa</small><strong>${escapeHtml(lecturerMajors.map((major) => [major.code, major.name].filter(Boolean).join(' — ')).join(', ') || 'Chưa có ngành đào tạo')}</strong></div>
                </section>
                <section class="lecturer-assignment-section">
                    <div class="lecturer-assignment-toolbar"><h3>Học phần và lịch dạy</h3><button type="button" class="primary-button lecturer-assignment-add"><i class="bi bi-plus-lg"></i>Phân công lớp</button></div>
                    ${groupsHtml || '<div class="empty-state"><strong>Chưa có lớp học phần được phân công</strong></div>'}
                </section>`;

            content.querySelector('.lecturer-assignment-add').addEventListener('click', () => {
                if (!availableSections.length) {
                    status.textContent = 'Không còn lớp học phần phù hợp để phân công.';
                    return;
                }
                const options = availableSections.map((section) => {
                    const course = courseById.get(normalizeIdentifier(section.courseId));
                    const label = [section.code, section.name, course?.name].filter(Boolean).join(' — ');
                    return `<option value="${escapeHtml(section.id)}">${escapeHtml(label)}</option>`;
                }).join('');
                const form = document.createElement('form');
                form.className = 'lecturer-assignment-form';
                form.innerHTML = `<label for="lecturerSectionSelect">Lớp học phần</label><select id="lecturerSectionSelect" name="courseSectionId" required><option value="">-- Chọn lớp học phần --</option>${options}</select><button type="submit" class="primary-button">Lưu phân công</button>`;
                content.querySelector('.lecturer-assignment-section').insertBefore(form, content.querySelector('.lecturer-assignment-section').children[1]);
                form.addEventListener('submit', async (event) => {
                    event.preventDefault();
                    const saveButton = form.querySelector('[type="submit"]');
                    saveButton.disabled = true;
                    try {
                        await springRequest('/lecturer-course-classes', {
                            method: 'POST',
                            body: JSON.stringify({
                                lecturerId: lecturer.id,
                                courseSectionId: form.elements.courseSectionId.value,
                                role: 'PRIMARY'
                            })
                        });
                        await renderDetails();
                    } catch (error) {
                        status.textContent = error.message;
                    } finally {
                        saveButton.disabled = false;
                    }
                });
            });
            content.querySelectorAll('.lecturer-assignment-delete').forEach((button) => {
                button.addEventListener('click', async () => {
                    if (!confirm('Gỡ phân công giảng viên khỏi lớp học phần này?')) return;
                    button.disabled = true;
                    try {
                        await springRequest(`/lecturer-course-classes/${encodeURIComponent(button.dataset.assignmentId)}`, { method: 'DELETE' });
                        await renderDetails();
                    } catch (error) {
                        status.textContent = error.message;
                        button.disabled = false;
                    }
                });
            });
        } catch (error) {
            content.innerHTML = '<div class="empty-state"><strong>Không tải được thông tin giảng dạy.</strong></div>';
            status.textContent = error.message;
        }
    };

    await renderDetails();
}

async function openCourseSectionSchedules(sectionId, config) {
    const section = config.rows.find((row) => normalizeIdentifier(row.id) === normalizeIdentifier(sectionId));
    if (!section) return;

    const dialog = document.createElement('dialog');
    dialog.className = 'unified-dialog lecturer-details-dialog';
    dialog.innerHTML = `
        <div class="dialog-heading"><div><small>LỊCH GIẢNG DẠY</small><h2>${escapeHtml(section.code)} — ${escapeHtml(section.name)}</h2></div><button type="button" class="dialog-close" aria-label="Đóng"><i class="bi bi-x-lg"></i></button></div>
        <div class="lecturer-details-content"><div class="empty-state"><strong>Đang tải lịch học...</strong></div></div>
        <p class="dialog-status" role="alert"></p>
        <div class="dialog-actions"><button type="button" class="outline-button schedule-dialog-close">Đóng</button></div>`;
    document.body.append(dialog);
    dialog.addEventListener('close', () => dialog.remove());
    dialog.querySelectorAll('.dialog-close, .schedule-dialog-close').forEach((button) =>
        button.addEventListener('click', () => dialog.close()));
    dialog.showModal();

    const content = dialog.querySelector('.lecturer-details-content');
    const status = dialog.querySelector('.dialog-status');
    const weekdays = ['', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];
    const formatDate = (value) => value ? String(value).slice(0, 10) : 'Không giới hạn';

    const renderSchedules = async () => {
        status.textContent = '';
        content.innerHTML = '<div class="empty-state"><strong>Đang tải lịch học...</strong></div>';
        try {
            const [schedules, rooms] = await Promise.all([
                springRequest(`/course-sections/${encodeURIComponent(section.id)}/schedules`),
                springRequest('/academic-form-options/rooms')
            ]);
            const roomById = new Map(rooms.map((room) => [normalizeIdentifier(room.id), room]));
            const rows = schedules.length ? schedules.map((schedule) => {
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
                    <td>${escapeHtml(formatDate(schedule.effectiveFrom))} – ${escapeHtml(formatDate(schedule.effectiveTo))}</td>
                    <td class="table-actions"><button type="button" class="icon-button edit schedule-edit" data-schedule-id="${escapeHtml(schedule.id)}" title="Sửa"><i class="bi bi-pencil-square"></i></button><button type="button" class="icon-button delete schedule-delete" data-schedule-id="${escapeHtml(schedule.id)}" title="Xóa"><i class="bi bi-trash"></i></button></td>
                </tr>`;
            }).join('') : '<tr><td colspan="7" class="muted-value">Lớp học phần chưa có lịch. Thêm lịch để hiển thị giờ dạy trong hồ sơ giảng viên.</td></tr>';

            content.innerHTML = `
                <div class="lecturer-assignment-toolbar"><h3>Lịch học lớp ${escapeHtml(section.code)}</h3><button type="button" class="primary-button schedule-add"><i class="bi bi-plus-lg"></i>Thêm lịch</button></div>
                <div class="table-scroll"><table class="unified-table"><thead><tr><th>Thứ</th><th>Bắt đầu</th><th>Kết thúc</th><th>Hình thức</th><th>Phòng</th><th>Thời gian hiệu lực</th><th>Thao tác</th></tr></thead><tbody>${rows}</tbody></table></div>
                <div class="lecturer-assignment-form-host"></div>`;
            const formHost = content.querySelector('.lecturer-assignment-form-host');
            const openForm = (record = null) => {
                const roomOptions = rooms.length
                    ? `<option value="">-- Chọn phòng --</option>${rooms.map((room) => `<option value="${escapeHtml(room.id)}"${normalizeIdentifier(room.id) === normalizeIdentifier(record?.roomId) ? ' selected' : ''}>${escapeHtml([room.code, room.name].filter(Boolean).join(' — '))}</option>`).join('')}`
                    : '<option value="" selected disabled>Không có phòng đang hoạt động</option>';
                formHost.innerHTML = `
                    <form class="lecturer-schedule-form">
                        <h3>${record ? 'Sửa lịch học' : 'Thêm lịch học'}</h3>
                        <p class="muted-value">Chọn thứ và nhập giờ bắt đầu/kết thúc. Lịch áp dụng theo khoảng hiệu lực bên dưới.</p>
                        <div class="lecturer-schedule-fields">
                            <div class="dialog-field"><label>Thứ</label><select name="weekday" required>${weekdays.slice(1).map((label, index) => `<option value="${index + 1}"${Number(record?.weekday) === index + 1 ? ' selected' : ''}>${label}</option>`).join('')}</select></div>
                            <div class="dialog-field"><label>Giờ bắt đầu</label><input name="startTime" type="time" required value="${escapeHtml(String(record?.startTime || '').slice(0, 5))}" /></div>
                            <div class="dialog-field"><label>Giờ kết thúc</label><input name="endTime" type="time" required value="${escapeHtml(String(record?.endTime || '').slice(0, 5))}" /></div>
                            <div class="dialog-field"><label>Hình thức</label><select name="scheduleType" required><option value="ONSITE"${record?.scheduleType === 'ONSITE' ? ' selected' : ''}>Tại lớp</option><option value="ONLINE"${record?.scheduleType === 'ONLINE' ? ' selected' : ''}>Trực tuyến</option><option value="UNASSIGNED"${record?.scheduleType === 'UNASSIGNED' ? ' selected' : ''}>Chưa xác định</option></select></div>
                            <div class="dialog-field schedule-room-field"><label>Phòng học</label><select name="roomId">${roomOptions}</select>${rooms.length ? '' : '<small>Chưa có phòng đang hoạt động trong danh sách. Lịch trực tuyến không cần chọn phòng.</small>'}</div>
                            <div class="dialog-field"><label>Hiệu lực từ</label><input name="effectiveFrom" type="date" value="${escapeHtml(record?.effectiveFrom || '')}" /></div>
                            <div class="dialog-field"><label>Hiệu lực đến</label><input name="effectiveTo" type="date" value="${escapeHtml(record?.effectiveTo || '')}" /></div>
                        </div>
                        <div class="dialog-actions"><button type="button" class="outline-button schedule-cancel">Hủy</button><button type="submit" class="primary-button">Lưu lịch</button></div>
                    </form>`;
                const form = formHost.querySelector('form');
                const typeSelect = form.elements.scheduleType;
                const roomSelect = form.elements.roomId;
                const updateRoomRequirement = () => {
                    const onsite = typeSelect.value === 'ONSITE';
                    form.querySelector('.schedule-room-field').hidden = !onsite;
                    roomSelect.required = onsite;
                    if (!onsite) roomSelect.value = '';
                };
                typeSelect.addEventListener('change', updateRoomRequirement);
                updateRoomRequirement();
                form.querySelector('.schedule-cancel').addEventListener('click', () => { formHost.replaceChildren(); });
                form.addEventListener('submit', async (event) => {
                    event.preventDefault();
                    const save = form.querySelector('[type="submit"]');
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
                    save.disabled = true;
                    try {
                        await springRequest(`/course-sections/${encodeURIComponent(section.id)}/schedules${record ? `/${encodeURIComponent(record.id)}` : ''}`, {
                            method: record ? 'PUT' : 'POST',
                            body: JSON.stringify(payload)
                        });
                        await renderSchedules();
                    } catch (error) {
                        status.textContent = error.message;
                        save.disabled = false;
                    }
                });
            };
            content.querySelector('.schedule-add').addEventListener('click', () => openForm());
            content.querySelectorAll('.schedule-edit').forEach((button) =>
                button.addEventListener('click', () => openForm(schedules.find((schedule) => schedule.id === button.dataset.scheduleId))));
            content.querySelectorAll('.schedule-delete').forEach((button) => {
                button.addEventListener('click', async () => {
                    if (!confirm('Xóa lịch học này?')) return;
                    button.disabled = true;
                    try {
                        await springRequest(`/course-sections/${encodeURIComponent(section.id)}/schedules/${encodeURIComponent(button.dataset.scheduleId)}`, { method: 'DELETE' });
                        await renderSchedules();
                    } catch (error) {
                        status.textContent = error.message;
                        button.disabled = false;
                    }
                });
            });
        } catch (error) {
            content.innerHTML = '<div class="empty-state"><strong>Không tải được lịch học.</strong></div>';
            status.textContent = error.message;
        }
    };

    await renderSchedules();
}

function openResourceDialog(config, record = null) {
    const dialog = document.getElementById('resourceDialog');
    const status = document.getElementById('resourceDialogStatus');
    document.getElementById('resourceDialogTitle').textContent = record ? `Cập nhật ${config.title.toLocaleLowerCase('vi')}` : (config.addLabel || 'Thêm mới');
    const form = document.getElementById('resourceForm');
    const existingFields = form.querySelectorAll('.dialog-fields');
    existingFields.forEach((element) => element.remove());
    const formFields = !record && config.createFormFields
        ? config.createFormFields
        : config.formFields || config.fields;
    const fields = formFields
        .filter(([key]) => !record || !config.createOnlyFields?.includes(key))
        .map(([key, label]) => {
            const required = config.requiredFields?.includes(key)
                && (!record || !config.createOnlyFields?.includes(key));
            const select = config.formSelects?.[key];
            if (select) {
                const selectedValue = record?.[key] == null ? '' : String(record[key]);
                const options = (select.rows || []).filter((item) =>
                    !select.visibleWhen || select.visibleWhen(item, record)).map((item) => {
                    const value = String(item.id);
                    const selected = normalizeIdentifier(value) === normalizeIdentifier(selectedValue) ? ' selected' : '';
                    return `<option value="${escapeHtml(value)}"${selected}>${escapeHtml(select.label(item))}</option>`;
                }).join('');
                return `<div class="dialog-field"><label>${escapeHtml(label)}</label><select name="${escapeHtml(key)}"${required ? ' required' : ''}><option value="">-- Chọn --</option>${options}</select></div>`;
            }
            const configuredOptions = config.selectOptions?.[key];
            const options = typeof configuredOptions === 'function'
                ? configuredOptions(record)
                : configuredOptions;
            if (options) {
                const defaultValue = key === 'status' && config.endpoint === '/course-sections' && !record
                    ? 'DRAFT'
                    : '';
                const selectedValue = record?.[key] == null ? defaultValue : String(record[key]);
                const optionHtml = options.map(([value, optionLabel]) =>
                    `<option value="${escapeHtml(value)}"${normalizeIdentifier(value) === normalizeIdentifier(selectedValue) ? ' selected' : ''}>${escapeHtml(optionLabel)}</option>`
                ).join('');
                return `<div class="dialog-field"><label>${escapeHtml(label)}</label><select name="${escapeHtml(key)}"${required ? ' required' : ''}><option value="">-- Chọn ${escapeHtml(label.toLocaleLowerCase('vi'))} --</option>${optionHtml}</select></div>`;
            }
            if (key === 'isActive') {
                const selectedValue = record?.isActive === false ? 'false' : 'true';
                return `<div class="dialog-field"><label>${escapeHtml(label)}</label><select name="${escapeHtml(key)}"${required ? ' required' : ''}><option value="true"${selectedValue === 'true' ? ' selected' : ''}>Hoạt động</option><option value="false"${selectedValue === 'false' ? ' selected' : ''}>Không hoạt động</option></select></div>`;
            }
            if (key === 'status') {
                return escapeHtml(statusDisplayName(value));
            }
            const type = config.inputTypes?.[key] || 'text';
            const attributes = Object.entries(config.inputAttributes?.[key] || {})
                .map(([name, value]) => `${escapeHtml(name)}="${escapeHtml(value)}"`).join(' ');
            return `<div class="dialog-field"><label>${escapeHtml(label)}</label><input name="${escapeHtml(key)}" type="${escapeHtml(type)}" value="${type === 'password' ? '' : escapeHtml(record?.[key] == null ? '' : String(record[key]))}"${required ? ' required' : ''}${attributes ? ` ${attributes}` : ''} /></div>`;
        }).join('');
    const actions = form.querySelector('.dialog-actions');
    const fieldContainer = document.createElement('div');
    fieldContainer.className = 'dialog-fields';
    fieldContainer.innerHTML = fields;
    form.insertBefore(fieldContainer, actions);
    if (!record && config.endpoint === '/lecturers') {
        const employeeSelect = form.elements.namedItem('employeeId');
        const passwordInput = form.elements.namedItem('initialPassword');
        const passwordField = passwordInput?.closest('.dialog-field');
        const updatePasswordRequirement = () => {
            const employee = config.formSelects?.employeeId?.rows?.find((item) =>
                normalizeIdentifier(item.id) === normalizeIdentifier(employeeSelect.value));
            const required = Boolean(employee && !employee.hasUserAccount);
            passwordInput.required = required;
            if (passwordField) {
                passwordField.querySelector('label').textContent = required
                    ? 'Mật khẩu ban đầu (bắt buộc, nhân viên chưa có tài khoản)'
                    : 'Mật khẩu ban đầu (chỉ dùng khi nhân viên chưa có tài khoản)';
            }
        };
        employeeSelect.addEventListener('change', updatePasswordRequirement);
        updatePasswordRequirement();
    }
    status.textContent = config.formNotice || '';
    dialog.showModal();
    form.onsubmit = async (event) => {
        event.preventDefault();
        const payload = Object.fromEntries(new FormData(form).entries());
        for (const [key, value] of Object.entries(payload)) {
            if (value === '') payload[key] = null;
            else if (key === 'isActive') payload[key] = value === 'true';
            else if (/^[-+]?\d+(\.\d+)?$/.test(value)) payload[key] = Number(value);
        }
        if (!record && config.endpoint === '/students') {
            const duplicateCode = config.rows.find((row) =>
                String(row.code || '').trim().toLocaleUpperCase('vi') === String(payload.code || '').trim().toLocaleUpperCase('vi'));
            if (duplicateCode) {
                status.textContent = `Mã sinh viên ${payload.code} đã tồn tại. Hãy chọn mã khác.`;
                return;
            }
        }
        if (!record && config.endpoint === '/lecturers') {
            const duplicateCode = config.rows.find((row) =>
                String(row.lecturerCode || '').trim().toLocaleUpperCase('vi') === String(payload.lecturerCode || '').trim().toLocaleUpperCase('vi'));
            if (duplicateCode) {
                status.textContent = `Mã giảng viên ${payload.lecturerCode} đã tồn tại. Hãy chọn mã khác.`;
                return;
            }
        }
        try {
            await springRequest(`${config.endpoint}${record ? `/${encodeURIComponent(record.id)}` : ''}`, {
                method: record ? 'PUT' : 'POST',
                body: JSON.stringify(payload)
            });
            dialog.close();
            const rows = requireArrayPayload(await springRequest(config.endpoint), 'danh sách');
            config.rows = rows;
            document.getElementById('resourceTable').innerHTML =
                renderTable(rows, config.fields, config.lookupDefinitions, config);
            bindResourceTableActions(config);
        } catch (error) {
            status.textContent = error.message;
        }
    };
    document.getElementById('resourceDialogClose').onclick = () => dialog.close();
    document.getElementById('resourceDialogCancel').onclick = () => dialog.close();
}

async function renderRegistrationAdmin(currentNavigation = navigationVersion) {
    portalContent.innerHTML = `
        <section class="page-heading"><div><h2>Quản lý đăng ký</h2><p>Theo dõi danh sách đăng ký và xử lý yêu cầu của sinh viên.</p></div><button type="button" class="outline-button" id="registrationRefresh"><i class="bi bi-arrow-clockwise"></i>Làm mới</button></section>
        <section class="panel-card resource-card"><div class="resource-toolbar"><div class="search-box"><i class="bi bi-search"></i><input id="registrationSearch" type="search" placeholder="Tìm sinh viên, mã lớp, trạng thái..." /></div></div><div id="registrationTable"></div></section>`;
    await loadRegistrationTable(currentNavigation);
    if (currentNavigation !== navigationVersion) return;
    const refresh = portalContent.querySelector('#registrationRefresh');
    if (!refresh) return;
    refresh.addEventListener('click', () =>
        loadRegistrationTable(currentNavigation));
}

async function loadRegistrationTable(currentNavigation = navigationVersion) {
    let rows;
    try {
        rows = requireArrayPayload(await nestRequest('/course-registrations/admin/all'), 'danh sách đăng ký');
    } catch (error) {
        if (currentNavigation === navigationVersion) {
            renderResourceLoadError('Quản lý đăng ký', error, () => renderRegistrationAdmin());
        }
        return;
    }
    if (currentNavigation !== navigationVersion) return;
    const search = portalContent.querySelector('#registrationSearch');
    if (!search) return;
    const render = () => {
        if (currentNavigation !== navigationVersion) return;
        const keyword = search.value.trim().toLocaleLowerCase('vi');
        const filtered = rows.filter((row) => Object.values(row).some((value) =>
            value != null && String(value).toLocaleLowerCase('vi').includes(keyword)));
        const table = portalContent.querySelector('#registrationTable');
        if (!table) return;
        table.innerHTML = `
            <div class="table-scroll"><table class="unified-table"><thead><tr><th>Sinh viên</th><th>Lớp học phần</th><th>Ngày đăng ký</th><th>Trạng thái</th><th class="text-end">Thao tác</th></tr></thead><tbody>
            ${filtered.map((row) => `<tr>
                <td><strong>${escapeHtml(row.studentCode || 'Không rõ mã SV')}</strong><small class="table-subtext">${escapeHtml(row.studentName || '')}</small></td>
                <td><strong>${escapeHtml(row.sectionCode || '')}</strong><small class="table-subtext">${escapeHtml(row.courseName || row.sectionName || '')}</small></td>
                <td>${renderValue('registrationDate', row.registrationDate)}</td>
                <td>${statusBadge(row.status)}</td>
                <td class="table-actions"><button type="button" class="status-action approve" data-status-id="${escapeHtml(row.id)}" data-status="CONFIRMED"><i class="bi bi-check2"></i>Duyệt</button><button type="button" class="status-action reject" data-status-id="${escapeHtml(row.id)}" data-status="REJECTED"><i class="bi bi-x"></i>Từ chối</button></td>
            </tr>`).join('')}
            </tbody></table></div>${filtered.length ? `<div class="table-footer"><span>${filtered.length} đăng ký</span></div>` : '<div class="empty-state"><i class="bi bi-inbox"></i><strong>Chưa có đăng ký</strong></div>'}`;
        portalContent.querySelectorAll('[data-status-id]').forEach((button) =>
            button.addEventListener('click', async () => {
                button.disabled = true;
                try {
                    await nestRequest(`/course-registrations/admin/${encodeURIComponent(button.dataset.statusId)}/status`, {
                        method: 'PATCH',
                        body: JSON.stringify({ status: button.dataset.status })
                    });
                    if (currentNavigation === navigationVersion) await loadRegistrationTable(currentNavigation);
                } catch (error) {
                    if (currentNavigation !== navigationVersion) return;
                    alert(error.message);
                    button.disabled = false;
                }
            }));
    };
    search.addEventListener('input', render);
    render();
}

function statusBadge(status) {
    const label = {
        REGISTERED: 'Chờ duyệt',
        CONFIRMED: 'Đã duyệt',
        REJECTED: 'Đã từ chối',
        STUDYING: 'Đang học',
        COMPLETED: 'Hoàn thành',
        CANCELLED: 'Đã hủy',
        DROPPED: 'Đã rút'
    }[String(status)] || status || 'Chờ duyệt';
    const kind = String(status).toUpperCase() === 'CONFIRMED' || String(status).toUpperCase() === 'COMPLETED'
        ? 'active'
        : ['CANCELLED', 'DROPPED', 'REJECTED'].includes(String(status).toUpperCase())
            ? 'muted'
            : 'waiting';
    return `<span class="status-badge ${kind}">${escapeHtml(label)}</span>`;
}

async function renderReports(currentNavigation = navigationVersion) {
    portalContent.innerHTML = `
        <section class="page-heading"><div><h2>Thống kê đào tạo</h2><p>Báo cáo đăng ký theo học kỳ, học phần và sĩ số lớp.</p></div><button type="button" class="outline-button" id="reportRefresh"><i class="bi bi-arrow-clockwise"></i>Làm mới</button></section>
        <p id="reportStatus" class="dialog-status" role="status"></p>
        <section class="metric-grid" id="reportMetrics"></section>
        <section class="panel-card resource-card"><div class="panel-heading"><h2>Đăng ký theo lớp học phần</h2></div><div id="reportTable"></div></section>`;
    await loadReports(currentNavigation);
    if (currentNavigation !== navigationVersion) return;
    portalContent.querySelector('#reportRefresh').addEventListener('click', () =>
        loadReports(currentNavigation));
}

async function loadReports(currentNavigation = navigationVersion) {
    const reportStatus = portalContent.querySelector('#reportStatus');
    if (reportStatus) reportStatus.textContent = 'Đang tải dữ liệu thống kê...';
    const reportNames = [
        'Tổng hợp đăng ký',
        'Sĩ số lớp đang mở',
        'Đăng ký theo lớp',
        'Đăng ký theo học kỳ'
    ];
    const results = await Promise.allSettled([
        nestRequest('/reports/registrations'),
        nestRequest('/reports/course-sections'),
        nestRequest('/reports/registrations-by-section'),
        nestRequest('/reports/registrations-by-semester')
    ]);
    if (currentNavigation !== navigationVersion) return;
    const errors = results.filter((result) => result.status === 'rejected');
    if (errors.length) {
        if (reportStatus) {
            reportStatus.textContent = errors.map((result) => {
                const index = results.indexOf(result);
                return `${reportNames[index]}: ${result.reason?.message || 'Không thể tải dữ liệu.'}`;
            }).join(' ');
        }
    } else if (reportStatus) {
        reportStatus.textContent = 'Dữ liệu thống kê đã được làm mới.';
    }
    const summary = results[0].status === 'fulfilled' ? results[0].value : [{}];
    const capacity = results[1].status === 'fulfilled' ? results[1].value : [{}];
    const sections = results[2].status === 'fulfilled' ? results[2].value : [];
    const semesters = results[3].status === 'fulfilled' ? results[3].value : [];
    const reportNumber = (result, key) =>
        result.status === 'fulfilled' && Array.isArray(result.value)
            ? String(result.value[0]?.[key] ?? 0)
            : '—';
    const reportMetrics = portalContent.querySelector('#reportMetrics');
    const reportTable = portalContent.querySelector('#reportTable');
    if (!reportMetrics || !reportTable) return;
    reportMetrics.innerHTML = `
        ${metricCard('bi-person-vcard', 'Sinh viên đã đăng ký', 'report-students', reportNumber(results[0], 'registeredStudents'))}
        ${metricCard('bi-card-checklist', 'Tổng lượt đăng ký', 'report-total', reportNumber(results[0], 'totalRegistrations'))}
        ${metricCard('bi-door-open', 'Lớp đang mở', 'report-open', reportNumber(results[1], 'openSections'))}
        ${metricCard('bi-building-x', 'Lớp đã đầy', 'report-full', reportNumber(results[1], 'fullSections'))}
        ${metricCard('bi-person-plus', 'Chỗ còn lại', 'report-seats', reportNumber(results[1], 'remainingSeats'))}
    `;
    reportTable.innerHTML = `
        <div class="table-scroll"><table class="unified-table"><thead><tr><th>Mã lớp</th><th>Tên lớp</th><th>Sĩ số tối đa</th><th>Đã đăng ký</th><th>Chỗ còn lại</th><th>Trạng thái</th></tr></thead><tbody>
        ${sections.map((row) => `<tr><td><strong>${escapeHtml(row.code)}</strong></td><td>${escapeHtml(row.name)}</td><td>${row.maxStudents ?? 'Không giới hạn'}</td><td>${row.enrolled ?? 0}</td><td>${row.remainingSeats == null ? 'Không giới hạn' : row.remainingSeats}</td><td>${row.isFull ? '<span class="status-badge muted">Đã đầy</span>' : '<span class="status-badge active">Còn chỗ</span>'}</td></tr>`).join('')}
        </tbody></table></div>${results[2].status === 'rejected'
            ? `<div class="catalog-error" role="alert">${escapeHtml(results[2].reason?.message || 'Không tải được báo cáo theo lớp.')}</div>`
            : sections.length ? `<div class="table-footer"><span>${sections.length} lớp học phần</span></div>` : '<div class="empty-state"><i class="bi bi-bar-chart"></i><strong>Chưa có dữ liệu thống kê</strong></div>'}`;
    const semesterPanel = document.createElement('section');
    semesterPanel.className = 'panel-card resource-card';
    semesterPanel.id = 'semesterReportPanel';
    semesterPanel.innerHTML = `
        <div class="panel-heading"><h2>Đăng ký theo học kỳ</h2></div>
        ${results[3].status === 'rejected'
            ? `<div class="catalog-error" role="alert">${escapeHtml(results[3].reason?.message || 'Không tải được báo cáo theo học kỳ.')}</div>`
            : semesters.length
                ? `<div class="table-scroll"><table class="unified-table"><thead><tr><th>Năm học</th><th>Học kỳ</th><th>Sinh viên</th><th>Lượt đăng ký</th></tr></thead><tbody>${semesters.map((row) => `<tr><td>${escapeHtml([row.schoolYearCode, row.schoolYearName].filter(Boolean).join(' — ') || 'Chưa xác định')}</td><td>${escapeHtml([row.semesterCode, row.semesterName].filter(Boolean).join(' — ') || 'Chưa xác định')}</td><td>${escapeHtml(String(row.registeredStudents ?? 0))}</td><td>${escapeHtml(String(row.totalRegistrations ?? 0))}</td></tr>`).join('')}</tbody></table></div>`
                : '<div class="empty-state"><strong>Chưa có dữ liệu đăng ký theo học kỳ</strong></div>'}`;
    portalContent.querySelector('#semesterReportPanel')?.remove();
    reportTable.after(semesterPanel);
}

async function renderOpenSections(registrationMode = false, currentNavigation = navigationVersion) {
    portalContent.innerHTML = '<section class="panel-card"><div class="empty-state"><strong>Đang tải lớp học phần...</strong></div></section>';
    let sections;
    try {
        sections = requireArrayPayload(await nestRequest('/course-registrations/open-sections'), 'lớp mở đăng ký');
    } catch (error) {
        if (currentNavigation !== navigationVersion) return;
        renderResourceLoadError('Lớp học phần mở đăng ký', error, () => renderOpenSections(registrationMode));
        return;
    }
    if (currentNavigation !== navigationVersion) return;
    const semesterOptions = [...new Set(sections.map((item) => item.semesterCode).filter(Boolean))];
    const schoolYearOptions = [...new Set(sections.map((item) => item.schoolYearCode).filter(Boolean))];
    portalContent.innerHTML = `
        <section class="page-heading"><div><h2>${registrationMode ? 'Đăng ký học phần' : 'Lớp học phần mở đăng ký'}</h2><p>Tìm kiếm lớp đang mở, xem lịch và điều kiện chỗ trước khi gửi yêu cầu.</p></div><button type="button" class="outline-button" id="openRefresh"><i class="bi bi-arrow-clockwise"></i>Làm mới</button></section>
        <section class="panel-card resource-card">
            <div class="resource-toolbar">
                <div class="search-box"><i class="bi bi-search"></i><input id="openSectionSearch" type="search" placeholder="Mã/tên học phần hoặc mã lớp..." /></div>
                <select id="openSemesterFilter" aria-label="Lọc học kỳ"><option value="">Tất cả học kỳ</option>${semesterOptions.map((value) => `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`).join('')}</select>
                <select id="openSchoolYearFilter" aria-label="Lọc năm học"><option value="">Tất cả năm học</option>${schoolYearOptions.map((value) => `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`).join('')}</select>
            </div>
            <p id="openSectionStatus" class="dialog-status" role="status"></p>
            <section class="section-card-grid" id="openSectionsGrid"></section>
        </section>`;
    const renderFiltered = () => {
        const keyword = document.getElementById('openSectionSearch').value.trim().toLocaleLowerCase('vi');
        const semester = document.getElementById('openSemesterFilter').value;
        const schoolYear = document.getElementById('openSchoolYearFilter').value;
        const filtered = sections.filter((item) => {
            const searchable = [item.code, item.name, item.courseCode, item.courseName].filter(Boolean).join(' ').toLocaleLowerCase('vi');
            return searchable.includes(keyword)
                && (!semester || item.semesterCode === semester)
                && (!schoolYear || item.schoolYearCode === schoolYear);
        });
        renderOpenSectionCards(filtered, async (sectionId, button) => {
            button.disabled = true;
            const status = portalContent.querySelector('#openSectionStatus');
            if (!status) return;
            try {
                await nestRequest('/course-registrations', {
                    method: 'POST',
                    body: JSON.stringify({ courseSectionId: sectionId })
                });
                if (currentNavigation !== navigationVersion) return;
                status.textContent = 'Đã gửi yêu cầu đăng ký.';
                sections.splice(sections.findIndex((item) => item.id === sectionId), 1);
                renderFiltered();
            } catch (error) {
                if (currentNavigation !== navigationVersion) return;
                status.textContent = error.message;
                button.disabled = false;
            }
        });
    };
    ['openSectionSearch', 'openSemesterFilter', 'openSchoolYearFilter'].forEach((id) =>
        document.getElementById(id).addEventListener('input', renderFiltered));
    document.getElementById('openRefresh').addEventListener('click', () => renderOpenSections(registrationMode));
    renderFiltered();
}

function renderOpenSectionCards(sections, onEnroll) {
    const container = document.getElementById('openSectionsGrid');
    container.innerHTML = sections.length ? sections.map((section) => {
        const remaining = section.maxStudents == null ? null : Math.max(Number(section.maxStudents) - Number(section.enrolled), 0);
        const lecturers = (section.lecturers || []).map((item) => [item.code, item.name].filter(Boolean).join(' — ')).filter(Boolean);
        const schedules = (section.schedules || []).map((item) => {
            const weekdays = ['', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];
            const room = [item.roomCode, item.roomName].filter(Boolean).join(' — ');
            return `<div class="section-meta"><span><i class="bi bi-calendar-week"></i>${escapeHtml(weekdays[Number(item.weekday)] || 'Thứ chưa xác định')} ${escapeHtml(String(item.startTime || '').slice(0, 5))}–${escapeHtml(String(item.endTime || '').slice(0, 5))}</span><span><i class="bi bi-geo-alt"></i>${escapeHtml(item.scheduleType === 'ONLINE' ? 'Trực tuyến' : room || 'Chưa xếp phòng')}</span></div>`;
        }).join('');
        return `<article class="section-card"><div class="section-card-heading"><span class="section-code">${escapeHtml(section.code)}</span><span class="status-badge active">Đang mở</span></div><h3>${escapeHtml(section.name)}</h3><p>${escapeHtml([section.courseCode, section.courseName].filter(Boolean).join(' — ') || 'Học phần')}</p><p>${escapeHtml([section.schoolYearName, section.semesterName].filter(Boolean).join(' · ') || 'Chưa xác định học kỳ')}</p><p><strong>Giảng viên:</strong> ${escapeHtml(lecturers.join(', ') || 'Chưa phân công')}</p>${schedules || '<p class="muted-value">Chưa có lịch học</p>'}<div class="section-meta"><span><i class="bi bi-mortarboard"></i>${escapeHtml(String(section.credits ?? '—'))} tín chỉ</span><span><i class="bi bi-people"></i>${escapeHtml(String(section.enrolled ?? 0))}/${escapeHtml(String(section.maxStudents ?? '∞'))} · ${remaining == null ? 'Không giới hạn chỗ' : `${remaining} chỗ còn lại`}</span></div><button type="button" class="primary-button section-enroll" data-section-id="${escapeHtml(section.id)}">Đăng ký học phần</button></article>`;
    }).join('') : '<div class="empty-state wide"><i class="bi bi-journal-x"></i><strong>Hiện không có lớp phù hợp</strong><span>Thử đổi từ khóa hoặc bộ lọc học kỳ/năm học.</span></div>';
    container.querySelectorAll('.section-enroll').forEach((button) =>
        button.addEventListener('click', () => onEnroll(button.dataset.sectionId, button)));
}

async function renderMyRegistrations() {
    portalContent.innerHTML = '<section class="panel-card"><div class="empty-state"><strong>Đang tải đăng ký...</strong></div></section>';
    try {
        const [rows, timetable] = await Promise.all([
            nestRequest('/course-registrations/mine').then((items) => requireArrayPayload(items, 'đăng ký của tôi')),
            nestRequest('/student/timetable').then((items) => requireArrayPayload(items, 'thời khóa biểu'))
        ]);
        const schedulesBySection = new Map();
        timetable.forEach((item) => {
            if (!schedulesBySection.has(item.courseSectionId)) schedulesBySection.set(item.courseSectionId, []);
            schedulesBySection.get(item.courseSectionId).push(item);
        });
        portalContent.innerHTML = `
            <section class="page-heading"><div><h2>Đăng ký của tôi</h2><p>Theo dõi trạng thái và hủy đăng ký học phần.</p></div><button type="button" class="outline-button" id="myRegistrationRefresh"><i class="bi bi-arrow-clockwise"></i>Làm mới</button></section>
            <section class="panel-card resource-card"><div class="resource-toolbar"><div class="search-box"><i class="bi bi-search"></i><input id="myRegistrationSearch" type="search" placeholder="Tìm mã lớp, học phần, trạng thái..." /></div></div><div id="myRegistrationTable"></div></section>`;
        const render = () => {
            const keyword = document.getElementById('myRegistrationSearch').value.trim().toLocaleLowerCase('vi');
            const filtered = rows.filter((item) => [item.sectionCode, item.sectionName, item.courseCode, item.courseName, item.status]
                .filter(Boolean).join(' ').toLocaleLowerCase('vi').includes(keyword));
            document.getElementById('myRegistrationTable').innerHTML = renderMyRegistrationTable(filtered, schedulesBySection);
            portalContent.querySelectorAll('[data-cancel-id]').forEach((button) => {
                button.addEventListener('click', async () => {
                    button.disabled = true;
                    try {
                        await nestRequest(`/course-registrations/${encodeURIComponent(button.dataset.cancelId)}`, { method: 'DELETE' });
                        await renderMyRegistrations();
                    } catch (error) {
                        alert(error.message);
                        button.disabled = false;
                    }
                });
            });
        };
        document.getElementById('myRegistrationSearch').addEventListener('input', render);
        document.getElementById('myRegistrationRefresh').addEventListener('click', renderMyRegistrations);
        render();
    } catch (error) {
        renderResourceLoadError('Đăng ký của tôi', error, renderMyRegistrations);
    }
}

function renderMyRegistrationTable(rows, schedulesBySection) {
    if (!rows.length) return '<div class="empty-state"><i class="bi bi-card-checklist"></i><strong>Bạn chưa đăng ký học phần phù hợp</strong></div>';
    const weekdays = ['', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
    return `<div class="table-scroll"><table class="unified-table"><thead><tr><th>Mã lớp</th><th>Học phần</th><th>Tín chỉ</th><th>Học kỳ</th><th>Giảng viên / lịch / phòng</th><th>Ngày đăng ký</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>${rows.map((row) => {
        const scheduleRows = schedulesBySection.get(row.courseSectionId) || [];
        const scheduleLabel = scheduleRows.map((item) =>
            `${item.lecturerCode || ''} ${item.lecturerName || ''} · ${weekdays[Number(item.weekday)] || '?'} ${String(item.startTime || '').slice(0, 5)}-${String(item.endTime || '').slice(0, 5)} · ${item.scheduleType === 'ONLINE' ? 'Trực tuyến' : [item.roomCode, item.roomName].filter(Boolean).join(' ') || 'Chưa xếp phòng'}`).join('<br>');
        const cancellable = !['CANCELLED', 'DROPPED', 'REJECTED', 'COMPLETED'].includes(String(row.status).toUpperCase());
        return `<tr><td><strong>${escapeHtml(row.sectionCode)}</strong><small class="table-subtext">${escapeHtml(row.sectionName)}</small></td><td>${escapeHtml([row.courseCode, row.courseName].filter(Boolean).join(' — '))}</td><td>${escapeHtml(String(row.credits ?? '—'))}</td><td>${escapeHtml([row.schoolYearName, row.semesterName].filter(Boolean).join(' · ') || 'Chưa rõ')}</td><td>${scheduleLabel || 'Chưa có lịch / giảng viên'}</td><td>${renderValue('registrationDate', row.registrationDate)}</td><td>${statusBadge(row.status)}</td><td class="table-actions">${cancellable ? `<button type="button" class="status-action reject" data-cancel-id="${escapeHtml(row.id)}"><i class="bi bi-x"></i>Hủy</button>` : '—'}</td></tr>`;
    }).join('')}</tbody></table></div>`;
}

function renderScheduleRows(rows) {
    if (!rows.length) return '<div class="empty-state"><strong>Chưa có lịch học sắp tới</strong></div>';
    const weekdays = ['', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];
    return rows.map((item) => `<div class="activity-item"><span class="activity-icon blue"><i class="bi bi-calendar-event"></i></span><div><strong>${escapeHtml(item.courseCode || '')} · ${escapeHtml(item.courseName || '')} (${escapeHtml(item.sectionCode || '')})</strong><small>${escapeHtml(`${weekdays[Number(item.weekday)] || '?'} ${String(item.startTime || '').slice(0, 5)}-${String(item.endTime || '').slice(0, 5)} · ${item.scheduleType === 'ONLINE' ? 'Trực tuyến' : [item.roomCode, item.roomName].filter(Boolean).join(' ') || 'Chưa xếp phòng'} · ${(item.lecturers || []).join(', ')}`)}</small></div></div>`).join('');
}

async function renderStudentTimetable(currentNavigation = navigationVersion) {
    portalContent.innerHTML = '<section class="panel-card"><div class="empty-state"><strong>Đang tải thời khóa biểu...</strong></div></section>';
    try {
        const rows = requireArrayPayload(await nestRequest('/student/timetable'), 'thời khóa biểu');
        if (currentNavigation !== navigationVersion) return;
        portalContent.innerHTML = `<section class="page-heading"><div><h2>Thời khóa biểu</h2><p>Lịch học tuần của các lớp bạn đã đăng ký.</p></div><button type="button" class="outline-button" id="studentTimetableRefresh"><i class="bi bi-arrow-clockwise"></i>Làm mới</button></section><section class="panel-card resource-card">${renderScheduleRows(rows)}</section>`;
        portalContent.querySelector('#studentTimetableRefresh').addEventListener('click', () =>
            renderStudentTimetable(currentNavigation));
    } catch (error) {
        if (currentNavigation !== navigationVersion) return;
        renderResourceLoadError('Thời khóa biểu', error, renderStudentTimetable);
    }
}

function renderStudentResults() {
    portalContent.innerHTML = `<section class="page-heading"><div><h2>Kết quả học tập</h2><p>Điểm thành phần, điểm thi và điểm tổng kết.</p></div></section><section class="panel-card resource-card"><div class="empty-state"><i class="bi bi-info-circle"></i><strong>Chưa có API kết quả học tập khả dụng</strong><span>Source hiện tại chưa cung cấp endpoint hoặc mapping hoàn chỉnh để đọc điểm. Chưa thể hiển thị dữ liệu điểm đáng tin cậy; không tạo dữ liệu thay thế.</span></div></section>`;
}

async function renderStudentProfile() {
    portalContent.innerHTML = '<section class="panel-card"><div class="empty-state"><strong>Đang tải hồ sơ...</strong></div></section>';
    let profile;
    try {
        profile = await springRequest('/students/me');
    } catch (error) {
        renderResourceLoadError('Thông tin cá nhân', error, renderStudentProfile);
        return;
    }
    const fields = [
        ['email', 'Email', 'email'], ['phone', 'Số điện thoại', 'tel'],
        ['dateOfBirth', 'Ngày sinh', 'date'], ['gender', 'Giới tính', 'text'],
        ['personalIdentificationNumber', 'Số định danh cá nhân', 'text'],
        ['dateOfIssue', 'Ngày cấp', 'date'], ['cardPlace', 'Nơi cấp', 'text'],
        ['address', 'Địa chỉ thường trú', 'text'], ['currentAddress', 'Địa chỉ hiện tại', 'text']
    ];
    portalContent.innerHTML = `<section class="page-heading"><div><h2>Thông tin cá nhân</h2><p>Mã sinh viên, lớp và trạng thái tài khoản chỉ xem; bạn có thể cập nhật thông tin liên hệ cá nhân.</p></div></section><section class="panel-card resource-card"><p class="dialog-status" id="studentProfileStatus" role="status"></p><form id="studentProfileForm"><div class="dialog-fields"><div class="dialog-field"><label>Mã sinh viên</label><input disabled value="${escapeHtml(profile.code || '')}" /></div><div class="dialog-field"><label>Họ và tên</label><input disabled value="${escapeHtml(profile.fullName || '')}" /></div>${fields.map(([name, label, type]) => `<div class="dialog-field"><label>${escapeHtml(label)}</label><input name="${escapeHtml(name)}" type="${type}" value="${escapeHtml(profile[name] == null ? '' : String(profile[name]).slice(0, type === 'date' ? 10 : undefined))}" /></div>`).join('')}</div><div class="dialog-actions"><button class="primary-button" type="submit" id="saveStudentProfile">Lưu thông tin</button></div></form></section>`;
    document.getElementById('studentProfileForm').addEventListener('submit', async (event) => {
        event.preventDefault();
        const button = event.currentTarget;
        button.disabled = true;
        const payload = Object.fromEntries(new FormData(document.getElementById('studentProfileForm')).entries());
        try {
            await springRequest('/students/me', { method: 'PUT', body: JSON.stringify(payload) });
            document.getElementById('studentProfileStatus').textContent = 'Đã cập nhật thông tin cá nhân.';
        } catch (error) {
            document.getElementById('studentProfileStatus').textContent = error.message;
        } finally {
            button.disabled = false;
        }
    });
}

async function renderLecturerDashboard() {
    portalContent.innerHTML = '<section class="panel-card"><div class="empty-state"><strong>Đang tải Dashboard giảng viên...</strong></div></section>';
    try {
        const [summary, sections, timetable] = await Promise.all([
            springRequest('/lecturer-portal/dashboard'),
            springRequest('/lecturer-portal/sections').then((rows) => requireArrayPayload(rows, 'lớp giảng dạy')),
            springRequest('/lecturer-portal/timetable').then((rows) => requireArrayPayload(rows, 'thời khóa biểu giảng viên'))
        ]);
        portalContent.innerHTML = `
            <section class="page-heading"><div><h2>Dashboard giảng viên</h2><p>Tổng quan các lớp được phân công và lịch giảng dạy của bạn.</p></div><button type="button" class="outline-button" id="lecturerDashboardRefresh"><i class="bi bi-arrow-clockwise"></i>Làm mới</button></section>
            <section class="metric-grid">
                ${metricCard('bi-journal-text', 'Lớp được phân công', 'lecturer-assigned', summary.assignedSections ?? '—')}
                ${metricCard('bi-people', 'Sinh viên đang dạy', 'lecturer-students-count', summary.teachingStudents ?? '—')}
                ${metricCard('bi-play-circle', 'Lớp đang diễn ra', 'lecturer-ongoing', summary.ongoingSections ?? '—')}
                ${metricCard('bi-check2-circle', 'Lớp đã kết thúc', 'lecturer-completed', summary.completedSections ?? '—')}
            </section>
            <section class="dashboard-grid">
                <article class="panel-card"><div class="panel-heading"><h2>Lớp học phần phụ trách</h2><button class="text-button" type="button" data-navigate="lecturer-sections">Xem tất cả</button></div><div id="lecturerDashboardSections"></div></article>
                <article class="panel-card"><div class="panel-heading"><h2>Lịch giảng dạy trong tuần</h2><button class="text-button" type="button" data-navigate="lecturer-timetable">Thời khóa biểu</button></div><div id="lecturerDashboardSchedule"></div></article>
            </section>`;
        document.getElementById('lecturerDashboardSections').innerHTML = sections.length
            ? sections.slice(0, 5).map((section) => `<div class="activity-item"><span class="activity-icon blue"><i class="bi bi-journal-check"></i></span><div><strong>${escapeHtml(section.sectionCode)} · ${escapeHtml(section.courseName)}</strong><small>${escapeHtml(`${section.semesterName || ''} · ${section.enrolled} SV · ${section.status}`)}</small></div></div>`).join('')
            : '<div class="empty-state"><strong>Chưa có lớp được phân công</strong></div>';
        document.getElementById('lecturerDashboardSchedule').innerHTML = renderLecturerScheduleRows(timetable.slice(0, 5));
        document.getElementById('lecturerDashboardRefresh').addEventListener('click', renderLecturerDashboard);
        portalContent.querySelectorAll('[data-navigate]').forEach((button) =>
            button.addEventListener('click', () => navigate(button.dataset.navigate)));
    } catch (error) {
        renderResourceLoadError('Dashboard giảng viên', error, renderLecturerDashboard);
    }
}

async function renderLecturerSections() {
    portalContent.innerHTML = '<section class="panel-card"><div class="empty-state"><strong>Đang tải lớp được phân công...</strong></div></section>';
    try {
        const [rows, timetable] = await Promise.all([
            springRequest('/lecturer-portal/sections').then((result) => requireArrayPayload(result, 'lớp giảng dạy')),
            springRequest('/lecturer-portal/timetable').then((result) => requireArrayPayload(result, 'thời khóa biểu'))
        ]);
        const weekdayLabels = ['', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];
        portalContent.innerHTML = `<section class="page-heading"><div><h2>Lớp học phần phụ trách</h2><p>Chỉ hiển thị lớp được phân công cho tài khoản giảng viên hiện tại.</p></div><button type="button" class="outline-button" id="lecturerSectionsRefresh"><i class="bi bi-arrow-clockwise"></i>Làm mới</button></section><section class="panel-card resource-card"><div class="resource-toolbar"><div class="search-box"><i class="bi bi-search"></i><input id="lecturerSectionSearch" type="search" placeholder="Tìm mã lớp hoặc học phần..." /></div></div><div id="lecturerSectionTable"></div></section>`;
        const render = () => {
            const keyword = document.getElementById('lecturerSectionSearch').value.trim().toLocaleLowerCase('vi');
            const filtered = rows.filter((item) => [item.sectionCode, item.sectionName, item.courseCode, item.courseName, item.semesterName]
                .filter(Boolean).join(' ').toLocaleLowerCase('vi').includes(keyword));
            document.getElementById('lecturerSectionTable').innerHTML = filtered.length
                ? `<div class="table-scroll"><table class="unified-table"><thead><tr><th>Mã lớp</th><th>Học phần</th><th>Học kỳ/năm học</th><th>Lịch / phòng</th><th>Sĩ số</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>${filtered.map((item) => {
                    const scheduleRows = timetable.filter((schedule) => schedule.courseSectionId === item.courseSectionId);
                    const scheduleText = scheduleRows.map((schedule) => `${weekdayLabels[Number(schedule.weekday)] || '?'} ${String(schedule.startTime || '').slice(0, 5)}-${String(schedule.endTime || '').slice(0, 5)} · ${schedule.scheduleType === 'ONLINE' ? 'Trực tuyến' : [schedule.roomCode, schedule.roomName].filter(Boolean).join(' ') || 'Chưa xếp phòng'}`).join('; ');
                    return `<tr><td><strong>${escapeHtml(item.sectionCode)}</strong><small class="table-subtext">${escapeHtml(item.sectionName)}</small></td><td>${escapeHtml([item.courseCode, item.courseName].filter(Boolean).join(' — '))}</td><td>${escapeHtml([item.schoolYearName, item.semesterName].filter(Boolean).join(' · ') || 'Chưa rõ')}</td><td>${escapeHtml(scheduleText || 'Chưa có lịch')}</td><td>${escapeHtml(String(item.enrolled))}${item.maxStudents == null ? '' : `/${escapeHtml(String(item.maxStudents))}`}</td><td>${statusBadge(item.status)}</td><td><button type="button" class="outline-button" data-lecturer-section-id="${escapeHtml(item.courseSectionId)}">Danh sách sinh viên</button></td></tr>`;
                }).join('')}</tbody></table></div>`
                : '<div class="empty-state"><strong>Không có lớp phù hợp</strong></div>';
            document.querySelectorAll('[data-lecturer-section-id]').forEach((button) =>
                button.addEventListener('click', () => {
                    selectedLecturerSectionId = button.dataset.lecturerSectionId;
                    navigate('lecturer-students');
                }));
        };
        document.getElementById('lecturerSectionSearch').addEventListener('input', render);
        document.getElementById('lecturerSectionsRefresh').addEventListener('click', renderLecturerSections);
        render();
    } catch (error) {
        renderResourceLoadError('Lớp học phần phụ trách', error, renderLecturerSections);
    }
}

async function renderLecturerStudents() {
    portalContent.innerHTML = '<section class="panel-card"><div class="empty-state"><strong>Đang tải danh sách sinh viên...</strong></div></section>';
    try {
        const [sections, students] = await Promise.all([
            springRequest('/lecturer-portal/sections').then((rows) => requireArrayPayload(rows, 'lớp được phân công')),
            springRequest(`/lecturer-portal/students${selectedLecturerSectionId ? `?courseSectionId=${encodeURIComponent(selectedLecturerSectionId)}` : ''}`).then((rows) => requireArrayPayload(rows, 'sinh viên của lớp'))
        ]);
        portalContent.innerHTML = `<section class="page-heading"><div><h2>Danh sách sinh viên</h2><p>Danh sách chỉ gồm sinh viên đã đăng ký lớp được phân công.</p></div></section><section class="panel-card resource-card"><div class="resource-toolbar"><select id="lecturerStudentSectionFilter" aria-label="Lọc lớp học phần"><option value="">Tất cả lớp được phân công</option>${sections.map((item) => `<option value="${escapeHtml(item.courseSectionId)}"${item.courseSectionId === selectedLecturerSectionId ? ' selected' : ''}>${escapeHtml(`${item.sectionCode} · ${item.courseName}`)}</option>`).join('')}</select><div class="search-box"><i class="bi bi-search"></i><input id="lecturerStudentSearch" type="search" placeholder="Tìm mã sinh viên, họ tên, email..." /></div></div><div id="lecturerStudentTable"></div></section>`;
        const render = () => {
            const keyword = document.getElementById('lecturerStudentSearch').value.trim().toLocaleLowerCase('vi');
            const rows = students.filter((item) => [item.studentCode, item.fullName, item.email, item.studentClassName, item.sectionCode]
                .filter(Boolean).join(' ').toLocaleLowerCase('vi').includes(keyword));
            document.getElementById('lecturerStudentTable').innerHTML = rows.length
                ? `<div class="table-scroll"><table class="unified-table"><thead><tr><th>Mã SV</th><th>Họ tên</th><th>Lớp sinh viên</th><th>Email</th><th>Lớp học phần</th><th>Trạng thái đăng ký</th></tr></thead><tbody>${rows.map((item) => `<tr><td>${escapeHtml(item.studentCode)}</td><td>${escapeHtml(item.fullName)}</td><td>${escapeHtml([item.studentClassCode, item.studentClassName].filter(Boolean).join(' — ') || 'Chưa cập nhật')}</td><td>${escapeHtml(item.email || 'Chưa cập nhật')}</td><td>${escapeHtml(item.sectionCode)}</td><td>${statusBadge(item.registrationStatus)}</td></tr>`).join('')}</tbody></table></div>`
                : '<div class="empty-state"><strong>Không tìm thấy sinh viên phù hợp</strong></div>';
        };
        document.getElementById('lecturerStudentSectionFilter').addEventListener('change', (event) => {
            selectedLecturerSectionId = event.target.value;
            renderLecturerStudents();
        });
        document.getElementById('lecturerStudentSearch').addEventListener('input', render);
        render();
    } catch (error) {
        renderResourceLoadError('Danh sách sinh viên', error, renderLecturerStudents);
    }
}

function renderLecturerScheduleRows(rows) {
    if (!rows.length) return '<div class="empty-state"><strong>Chưa có lịch giảng dạy</strong></div>';
    const weekdays = ['', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];
    return rows.map((item) => `<div class="activity-item"><span class="activity-icon blue"><i class="bi bi-calendar-event"></i></span><div><strong>${escapeHtml(item.courseCode)} · ${escapeHtml(item.courseName)} (${escapeHtml(item.sectionCode)})</strong><small>${escapeHtml(`${weekdays[Number(item.weekday)] || '?'} ${String(item.startTime || '').slice(0, 5)}-${String(item.endTime || '').slice(0, 5)} · ${item.scheduleType === 'ONLINE' ? 'Trực tuyến' : [item.roomCode, item.roomName].filter(Boolean).join(' ') || 'Chưa xếp phòng'}`)}</small></div></div>`).join('');
}

async function renderLecturerTimetable() {
    portalContent.innerHTML = '<section class="panel-card"><div class="empty-state"><strong>Đang tải thời khóa biểu...</strong></div></section>';
    try {
        const rows = requireArrayPayload(await springRequest('/lecturer-portal/timetable'), 'thời khóa biểu');
        portalContent.innerHTML = `<section class="page-heading"><div><h2>Thời khóa biểu giảng dạy</h2><p>Lịch theo các lớp học phần được phân công.</p></div><button type="button" class="outline-button" id="lecturerTimetableRefresh"><i class="bi bi-arrow-clockwise"></i>Làm mới</button></section><section class="panel-card resource-card">${renderLecturerScheduleRows(rows)}</section>`;
        document.getElementById('lecturerTimetableRefresh').addEventListener('click', renderLecturerTimetable);
    } catch (error) {
        renderResourceLoadError('Thời khóa biểu giảng dạy', error, renderLecturerTimetable);
    }
}

function renderLecturerGrades() {
    portalContent.innerHTML = `<section class="page-heading"><div><h2>Quản lý điểm</h2><p>Điểm thành phần, điểm thi và điểm tổng kết theo thang điểm lớp.</p></div></section><section class="panel-card resource-card"><div class="empty-state"><i class="bi bi-info-circle"></i><strong>Chưa có API quản lý điểm</strong><span>Schema scripts xác nhận một số bảng điểm V2 nhưng source không có mapping/cấu trúc cột đầy đủ hoặc API ghi điểm. Chưa thể nhập/cập nhật điểm an toàn nếu chưa xác minh schema SQL Server và quy tắc tính điểm.</span></div></section>`;
}

function renderLecturerResults() {
    portalContent.innerHTML = `<section class="page-heading"><div><h2>Kết quả học tập</h2><p>Kết quả sinh viên thuộc các lớp được phân công.</p></div></section><section class="panel-card resource-card"><div class="empty-state"><strong>Chưa có API kết quả học tập</strong><span>Backend hiện chưa cung cấp endpoint đọc kết quả với quyền giới hạn theo phân công giảng dạy.</span></div></section>`;
}

async function renderLecturerProfile() {
    portalContent.innerHTML = '<section class="panel-card"><div class="empty-state"><strong>Đang tải hồ sơ giảng viên...</strong></div></section>';
    let profile;
    try {
        profile = await springRequest('/lecturer-portal/profile');
    } catch (error) {
        renderResourceLoadError('Thông tin giảng viên', error, renderLecturerProfile);
        return;
    }
    const fields = [['email', 'Email', 'email'], ['phone', 'Số điện thoại', 'tel'], ['gender', 'Giới tính', 'text'], ['dateOfBirth', 'Ngày sinh', 'date']];
    portalContent.innerHTML = `<section class="page-heading"><div><h2>Thông tin cá nhân</h2><p>Mã nhân viên, mã giảng viên và khoa chỉ xem; cập nhật thông tin liên hệ của bạn.</p></div></section><section class="panel-card resource-card"><p id="lecturerProfileStatus" class="dialog-status" role="status"></p><form id="lecturerProfileForm"><div class="dialog-fields"><div class="dialog-field"><label>Mã giảng viên</label><input disabled value="${escapeHtml(profile.lecturerCode || '')}" /></div><div class="dialog-field"><label>Họ và tên</label><input disabled value="${escapeHtml(profile.fullName || '')}" /></div><div class="dialog-field"><label>Khoa</label><input disabled value="${escapeHtml(profile.departmentName || '')}" /></div>${fields.map(([name, label, type]) => `<div class="dialog-field"><label>${escapeHtml(label)}</label><input name="${name}" type="${type}" value="${escapeHtml(profile[name] == null ? '' : String(profile[name]).slice(0, type === 'date' ? 10 : undefined))}" /></div>`).join('')}</div><div class="dialog-actions"><button type="submit" class="primary-button">Lưu thông tin</button></div></form></section>`;
    document.getElementById('lecturerProfileForm').addEventListener('submit', async (event) => {
        event.preventDefault();
        const button = event.currentTarget.querySelector('[type="submit"]');
        button.disabled = true;
        const payload = Object.fromEntries(new FormData(event.currentTarget).entries());
        try {
            await springRequest('/lecturer-portal/profile', { method: 'PUT', body: JSON.stringify(payload) });
            document.getElementById('lecturerProfileStatus').textContent = 'Đã cập nhật thông tin cá nhân.';
        } catch (error) {
            document.getElementById('lecturerProfileStatus').textContent = error.message;
        } finally {
            button.disabled = false;
        }
    });
}

async function renderNotifications() {
    let rows;
    try {
        rows = requireArrayPayload(await nestRequest('/notifications'), 'thông báo');
    } catch (error) {
        renderResourceLoadError('Thông báo', error, renderNotifications);
        return;
    }
    portalContent.innerHTML = `
        <section class="page-heading"><div><h2>Thông báo</h2><p>Cập nhật đăng ký, lịch học và thông báo từ quản trị.</p></div><button type="button" class="outline-button" id="notificationRefresh"><i class="bi bi-arrow-clockwise"></i>Làm mới</button></section>
        <section class="panel-card resource-card"><div class="notification-list">${rows.length ? rows.map((row) => `<article class="notification-item ${row.readAt ? '' : 'unread'}"><span class="notification-icon"><i class="bi ${row.type === 'SCHEDULE' ? 'bi-calendar-event' : row.type === 'ANNOUNCEMENT' ? 'bi-megaphone' : 'bi-info-circle'}"></i></span><div><strong>${escapeHtml(row.title)}</strong><p>${escapeHtml(row.content)}</p><small>${renderValue('createdAt', row.createdAt)}</small></div>${row.readAt ? '' : `<button type="button" class="outline-button" data-read-id="${escapeHtml(row.id)}">Đánh dấu đã đọc</button>`}</article>`).join('') : '<div class="empty-state"><i class="bi bi-bell-slash"></i><strong>Chưa có thông báo</strong></div>'}</div></section>`;
    document.getElementById('notificationRefresh').addEventListener('click', renderNotifications);
    portalContent.querySelectorAll('[data-read-id]').forEach((button) =>
        button.addEventListener('click', async () => {
            await nestRequest(`/notifications/${encodeURIComponent(button.dataset.readId)}/read`, { method: 'PATCH' });
            await renderNotifications();
        }));
}

async function renderAccountManager(currentNavigation = navigationVersion) {
    portalContent.innerHTML = `
        <section class="page-heading">
            <div><h2>Quản lý tài khoản</h2><p>Xem tài khoản, khóa/mở khóa, đặt lại mật khẩu và phân quyền. Tài khoản STUDENT/LECTURER được tạo từ hồ sơ tương ứng.</p></div>
            <button type="button" class="primary-button" id="createAccountButton"><i class="bi bi-person-plus"></i>Tạo tài khoản đặc biệt</button>
        </section>
        <section class="panel-card resource-card">
            <div class="resource-toolbar">
                <div class="search-box"><i class="bi bi-search"></i><input id="accountSearch" type="search" placeholder="Tìm tài khoản, email, vai trò..." /></div>
                <button type="button" class="outline-button" id="accountRefresh"><i class="bi bi-arrow-clockwise"></i>Làm mới</button>
            </div>
            <div id="accountTable"></div>
        </section>`;

    await loadAccountTable(currentNavigation);
    if (currentNavigation !== navigationVersion) return;
    portalContent.querySelector('#accountRefresh').addEventListener('click', () =>
        loadAccountTable(currentNavigation));
    portalContent.querySelector('#createAccountButton').addEventListener('click', openCreateAccountDialog);
}

async function loadAccountTable(currentNavigation = navigationVersion) {
    let accounts;
    try {
        accounts = requireArrayPayload(await springRequest('/auth/accounts'), 'tài khoản');
    } catch (error) {
        if (currentNavigation !== navigationVersion) return;
        const table = portalContent.querySelector('#accountTable');
        if (!table) return;
        table.innerHTML =
            `<div class="empty-state"><strong>Không tải được danh sách tài khoản</strong><span>${escapeHtml(error.message)}</span></div>`;
        return;
    }
    if (currentNavigation !== navigationVersion) return;
    const search = portalContent.querySelector('#accountSearch');
    if (!search) return;
    const render = () => {
        if (currentNavigation !== navigationVersion) return;
        const keyword = search.value.trim().toLocaleLowerCase('vi');
        const filtered = accounts.filter((account) =>
            Object.values(account).some((value) => value != null && String(value).toLocaleLowerCase('vi').includes(keyword)));
        const table = portalContent.querySelector('#accountTable');
        if (!table) return;
        table.innerHTML = `
            <div class="table-scroll"><table class="unified-table"><thead><tr><th>Tên đăng nhập</th><th>Họ và tên</th><th>Email</th><th>Vai trò</th><th>Liên kết hồ sơ</th><th>Trạng thái</th><th class="text-end">Thao tác</th></tr></thead><tbody>
            ${filtered.map((account) => `
                <tr>
                    <td><strong>${escapeHtml(account.username)}</strong></td>
                    <td>${escapeHtml(account.fullName)}</td>
                    <td>${escapeHtml(account.email || 'Chưa cập nhật')}</td>
                    <td>${translateRoles(String(account.roles || '').split(',').filter(Boolean))}</td>
                    <td>${account.studentId ? 'Sinh viên đã liên kết' : account.lecturerId ? 'Giảng viên đã liên kết' : '<span class="muted-value">Chưa liên kết</span>'}</td>
                    <td>${account.isActive ? '<span class="status-badge active">Đang hoạt động</span>' : '<span class="status-badge muted">Đã khóa</span>'}</td>
                    <td class="table-actions">
                        <button type="button" class="status-action approve" data-account-action="toggle" data-account-id="${escapeHtml(account.id)}" data-account-active="${account.isActive ? '1' : '0'}">${account.isActive ? 'Khóa' : 'Mở khóa'}</button>
                        <button type="button" class="status-action" data-account-action="roles" data-account-id="${escapeHtml(account.id)}">Phân quyền</button>
                        <button type="button" class="status-action reject" data-account-action="reset" data-account-id="${escapeHtml(account.id)}">Đặt lại mật khẩu</button>
                    </td>
                </tr>`).join('')}
            </tbody></table></div>${filtered.length ? `<div class="table-footer"><span>${filtered.length} tài khoản</span></div>` : '<div class="empty-state"><i class="bi bi-person-lock"></i><strong>Không có tài khoản phù hợp</strong></div>'}`;

        portalContent.querySelectorAll('[data-account-action]').forEach((button) =>
            button.addEventListener('click', async () => {
                if (button.dataset.accountAction === 'toggle') {
                    const active = button.dataset.accountActive !== '1';
                    try {
                        await springRequest(`/auth/accounts/${encodeURIComponent(button.dataset.accountId)}/status`, {
                            method: 'PATCH',
                            body: JSON.stringify({ active })
                        });
                        if (currentNavigation === navigationVersion) await loadAccountTable(currentNavigation);
                    } catch (error) {
                        if (currentNavigation === navigationVersion) alert(error.message);
                    }
                    return;
                }
                if (button.dataset.accountAction === 'roles') {
                    const account = accounts.find((item) => item.id === button.dataset.accountId);
                    if (account) openAccountRolesDialog(account);
                } else {
                    openResetPasswordDialog(button.dataset.accountId);
                }
            }));
    };
    search.addEventListener('input', render);
    render();
}

async function openCreateAccountDialog() {
    let roles;
    try {
        roles = await springRequest('/auth/independent-roles');
    } catch (error) {
        alert(error.message);
        return;
    }
    const dialog = document.createElement('dialog');
    dialog.className = 'unified-dialog';
    dialog.innerHTML = `
        <form id="createManagedAccountForm">
            <div class="dialog-heading"><div><small>QUẢN LÝ TÀI KHOẢN</small><h2>Tạo tài khoản đặc biệt</h2></div><button type="button" class="dialog-close account-close"><i class="bi bi-x-lg"></i></button></div>
            <div class="dialog-fields">
                <div class="dialog-field"><label>Role</label><select name="roleCode" required>${roles.map((role) => `<option value="${escapeHtml(role)}">${escapeHtml(translateRoles([role]))}</option>`).join('')}</select></div>
                <div class="dialog-field"><label>Tên đăng nhập</label><input name="username" required minlength="3" maxlength="100" /></div>
                <div class="dialog-field"><label>Họ và tên hiển thị</label><input name="displayName" required maxlength="255" /></div>
                <div class="dialog-field"><label>Email</label><input name="email" type="email" maxlength="254" /></div>
                <div class="dialog-field"><label>Mật khẩu</label><input name="password" type="password" required minlength="5" maxlength="72" /></div>
            </div>
            <p id="createManagedStatus" class="dialog-status">${roles.length ? '' : 'Không có role độc lập đang hoạt động.'}</p>
            <div class="dialog-actions"><button type="button" class="outline-button account-close">Hủy</button><button type="submit" class="primary-button" ${roles.length ? '' : 'disabled'}>Tạo tài khoản</button></div>
        </form>`;
    document.body.append(dialog);
    dialog.showModal();
    dialog.querySelectorAll('.account-close').forEach((button) => button.addEventListener('click', () => dialog.close()));
    dialog.addEventListener('close', () => dialog.remove());

    dialog.querySelector('#createManagedAccountForm').addEventListener('submit', async (event) => {
        event.preventDefault();
        const status = dialog.querySelector('#createManagedStatus');
        const payload = Object.fromEntries(new FormData(event.currentTarget).entries());
        payload.roles = [payload.roleCode];
        delete payload.roleCode;
        try {
            await springRequest('/auth/accounts', {
                method: 'POST',
                body: JSON.stringify(payload)
            });
            status.textContent = 'Tạo tài khoản thành công.';
            await loadAccountTable();
            setTimeout(() => dialog.close(), 650);
        } catch (error) {
            status.textContent = error.message;
        }
    });
}

async function openAccountRolesDialog(account) {
    let availableRoles;
    try {
        availableRoles = await springRequest('/auth/roles');
    } catch (error) {
        alert(error.message);
        return;
    }

    const assignedRoles = new Set(String(account.roles || '').split(',').filter(Boolean));
    const dialog = document.createElement('dialog');
    dialog.className = 'unified-dialog';
    dialog.innerHTML = `
        <form id="accountRolesForm">
            <div class="dialog-heading"><div><small>QUẢN LÝ TÀI KHOẢN</small><h2>Phân quyền: ${escapeHtml(account.username)}</h2></div><button type="button" class="dialog-close roles-close"><i class="bi bi-x-lg"></i></button></div>
            <div class="dialog-fields" style="grid-template-columns:1fr">
                ${availableRoles.map((role) => `<label class="dialog-field"><span><input type="checkbox" name="roles" value="${escapeHtml(role)}" ${assignedRoles.has(role) ? 'checked' : ''} /> ${escapeHtml(translateRoles([role]))}</span></label>`).join('')}
            </div>
            <p id="accountRolesStatus" class="dialog-status"></p>
            <div class="dialog-actions"><button type="button" class="outline-button roles-close">Hủy</button><button type="submit" class="primary-button">Lưu phân quyền</button></div>
        </form>`;
    document.body.append(dialog);
    dialog.showModal();
    dialog.querySelectorAll('.roles-close').forEach((button) => button.addEventListener('click', () => dialog.close()));
    dialog.addEventListener('close', () => dialog.remove());
    dialog.querySelector('#accountRolesForm').addEventListener('submit', async (event) => {
        event.preventDefault();
        const status = dialog.querySelector('#accountRolesStatus');
        const roles = Array.from(dialog.querySelectorAll('input[name="roles"]:checked'), (input) => input.value);
        try {
            await springRequest(`/auth/accounts/${encodeURIComponent(account.id)}/roles`, {
                method: 'PATCH',
                body: JSON.stringify({ roles })
            });
            status.textContent = 'Đã cập nhật phân quyền.';
            await loadAccountTable();
            setTimeout(() => dialog.close(), 650);
        } catch (error) {
            status.textContent = error.message;
        }
    });
}

function openResetPasswordDialog(userId) {
    const dialog = document.createElement('dialog');
    dialog.className = 'unified-dialog';
    dialog.innerHTML = `
        <form id="adminResetPasswordForm">
            <div class="dialog-heading"><div><small>HỖ TRỢ TÀI KHOẢN</small><h2>Đặt lại mật khẩu</h2></div><button type="button" class="dialog-close reset-close"><i class="bi bi-x-lg"></i></button></div>
            <div class="dialog-fields" style="grid-template-columns:1fr">
                <div class="dialog-field"><label>Mật khẩu mới</label><input name="password" type="password" required minlength="5" maxlength="72" /></div>
            </div>
            <p id="resetPasswordStatus" class="dialog-status"></p>
            <div class="dialog-actions"><button type="button" class="outline-button reset-close">Hủy</button><button type="submit" class="primary-button">Cập nhật mật khẩu</button></div>
        </form>`;
    document.body.append(dialog);
    dialog.showModal();
    dialog.querySelectorAll('.reset-close').forEach((button) => button.addEventListener('click', () => dialog.close()));
    dialog.addEventListener('close', () => dialog.remove());
    dialog.querySelector('#adminResetPasswordForm').addEventListener('submit', async (event) => {
        event.preventDefault();
        const status = dialog.querySelector('#resetPasswordStatus');
        const payload = Object.fromEntries(new FormData(event.currentTarget).entries());
        try {
            await springRequest(`/auth/accounts/${encodeURIComponent(userId)}/password`, {
                method: 'POST',
                body: JSON.stringify(payload)
            });
            status.textContent = 'Đặt lại mật khẩu thành công.';
            await loadAccountTable();
            setTimeout(() => dialog.close(), 650);
        } catch (error) {
            status.textContent = error.message;
        }
    });
}

function escapeHtml(value) {
    const element = document.createElement('span');
    element.textContent = value == null ? '' : String(value);
    return element.innerHTML;
}

function translateRoles(roles) {
    const labels = {
        ADMIN: 'Quản trị viên',
        LECTURER: 'Giảng viên',
        STUDENT: 'Sinh viên'
    };
    return (Array.isArray(roles) ? roles : []).map((role) => labels[String(role).toUpperCase()] || role).join(', ');
}

function normalizeIdentifier(value) {
    return value == null ? '' : String(value).trim().toLowerCase();
}

window.addEventListener('pageshow', () => {
    if (!localStorage.getItem('nestAccessToken')) clearAuthenticatedState();
});

window.addEventListener('storage', (event) => {
    if ((event.key === 'nestAccessToken' || event.key === 'nestRefreshToken')
            && !localStorage.getItem('nestAccessToken')) {
        clearAuthenticatedState();
    }
});

restoreSession();
