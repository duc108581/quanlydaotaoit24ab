package com.example.quanlydaotao;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import com.example.quanlydaotao.service.JwtTokenService;
import com.example.quanlydaotao.service.JwtTokenService.AuthenticatedUser;
import com.example.quanlydaotao.service.InitialAdminBootstrapService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class AuthJwtApiTests {
    @DynamicPropertySource
    static void configureTestDatabase(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> "jdbc:h2:mem:quanlydaotao_test;DB_CLOSE_DELAY=-1;MODE=MSSQLServer;DB_CLOSE_ON_EXIT=FALSE");
        registry.add("spring.datasource.username", () -> "sa");
        registry.add("spring.datasource.password", () -> "");
        registry.add("spring.datasource.driver-class-name", () -> "org.h2.Driver");
        registry.add("spring.jpa.hibernate.ddl-auto", () -> "create-drop");
        registry.add("spring.jpa.properties.hibernate.dialect", () -> "org.hibernate.dialect.H2Dialect");
    }

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private JwtTokenService jwtTokenService;

    @Autowired
    private InitialAdminBootstrapService adminBootstrapService;

    @Value("${local.server.port}")
    private int port;

    private final HttpClient httpClient = HttpClient.newHttpClient();
    private final ObjectMapper objectMapper = new ObjectMapper();

    @BeforeEach
    void createSupportTables() {
        jdbcTemplate.execute("""
                CREATE TABLE IF NOT EXISTS users (
                    id UUID PRIMARY KEY,
                    username VARCHAR(100) NOT NULL UNIQUE,
                    password_hash VARCHAR(255) NOT NULL,
                    display_name VARCHAR(255),
                    email VARCHAR(254),
                    is_active INTEGER NOT NULL,
                    created_at TIMESTAMP,
                    updated_at TIMESTAMP
                )
                """);
        jdbcTemplate.execute("""
                CREATE TABLE IF NOT EXISTS roles (
                    id UUID PRIMARY KEY,
                    code VARCHAR(50) NOT NULL UNIQUE,
                    is_active INTEGER NOT NULL
                )
                """);
        jdbcTemplate.execute("""
                CREATE TABLE IF NOT EXISTS user_roles (
                    id UUID PRIMARY KEY,
                    user_id UUID NOT NULL,
                    role_id UUID NOT NULL,
                    granted_at TIMESTAMP,
                    revoked_at TIMESTAMP
                )
                """);
        jdbcTemplate.execute("""
                CREATE TABLE IF NOT EXISTS refresh_tokens (
                    id UUID PRIMARY KEY,
                    user_id UUID NOT NULL,
                    token_hash CHAR(64) NOT NULL UNIQUE,
                    expires_at TIMESTAMP NOT NULL,
                    created_at TIMESTAMP NOT NULL,
                    revoked_at TIMESTAMP
                )
                """);
        jdbcTemplate.update("""
                MERGE INTO roles (id, code, is_active)
                KEY (code)
                VALUES (?, 'STUDENT', 1)
                """, UUID.nameUUIDFromBytes("STUDENT".getBytes(java.nio.charset.StandardCharsets.UTF_8)));
        jdbcTemplate.update("""
                MERGE INTO roles (id, code, is_active)
                KEY (code)
                VALUES (?, 'ADMIN', 1)
                """, UUID.nameUUIDFromBytes("ADMIN".getBytes(java.nio.charset.StandardCharsets.UTF_8)));
        jdbcTemplate.update("""
                MERGE INTO roles (id, code, is_active)
                KEY (code)
                VALUES (?, 'SUPPORT', 1)
                """, UUID.nameUUIDFromBytes("SUPPORT".getBytes(java.nio.charset.StandardCharsets.UTF_8)));
        jdbcTemplate.update("""
                MERGE INTO roles (id, code, is_active)
                KEY (code)
                VALUES (?, 'AUDITOR', 1)
                """, UUID.nameUUIDFromBytes("AUDITOR".getBytes(java.nio.charset.StandardCharsets.UTF_8)));
    }

    @Test
    void loginIssuesJwtAndRefreshRotatesAndRevokesRefreshTokens() throws Exception {
        String username = "jwt-" + UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        jdbcTemplate.update("""
                INSERT INTO users
                    (id, username, password_hash, display_name, is_active, created_at)
                VALUES (?, ?, ?, ?, 1, CURRENT_TIMESTAMP)
                """, userId, username, "test-password", "JWT Test Student");
        assignRole(userId, "STUDENT");

        HttpResponse<String> loginResponse = send("/api/auth/login", "POST", null, """
                {"username":"%s","password":"test-password"}
                """.formatted(username));
        assertEquals(200, loginResponse.statusCode(), loginResponse.body());
        JsonNode login = objectMapper.readTree(loginResponse.body());
        String accessToken = login.path("accessToken").asText();
        String refreshToken = login.path("refreshToken").asText();
        assertEquals(3, accessToken.split("\\.").length);

        HttpResponse<String> meResponse = send(
                "/api/auth/me", "GET", "Bearer " + accessToken, null);
        assertEquals(200, meResponse.statusCode(), meResponse.body());
        assertEquals(userId.toString(), objectMapper.readTree(meResponse.body()).path("id").asText());

        assertEquals(401, send("/api/students", "GET", null, null).statusCode());
        assertEquals(403, send("/api/students", "GET", "Bearer " + accessToken, null).statusCode());
        assertEquals(404, send("/api/students/me", "GET", "Bearer " + accessToken, null).statusCode());
        assertEquals(403, send(
                "/api/lecturer-portal/dashboard", "GET", "Bearer " + accessToken, null).statusCode());

        HttpResponse<String> refreshResponse = send("/api/auth/refresh", "POST", null, """
                {"refreshToken":"%s"}
                """.formatted(refreshToken));
        assertEquals(200, refreshResponse.statusCode(), refreshResponse.body());
        JsonNode refreshed = objectMapper.readTree(refreshResponse.body());
        String rotatedRefreshToken = refreshed.path("refreshToken").asText();
        assertNotEquals(refreshToken, rotatedRefreshToken);
        assertEquals(401, send("/api/auth/refresh", "POST", null, """
                {"refreshToken":"%s"}
                """.formatted(refreshToken)).statusCode());

        HttpResponse<String> adminLogin = loginAsAdmin();
        assertEquals(200, adminLogin.statusCode(), adminLogin.body());
        String adminAccessToken = objectMapper.readTree(adminLogin.body()).path("accessToken").asText();
        assertEquals(200, send("/api/students", "GET", "Bearer " + adminAccessToken, null).statusCode());

        assertEquals(200, send("/api/auth/logout", "POST", null, """
                {"refreshToken":"%s"}
                """.formatted(rotatedRefreshToken)).statusCode());
        assertEquals(401, send("/api/auth/refresh", "POST", null, """
                {"refreshToken":"%s"}
                """.formatted(rotatedRefreshToken)).statusCode());
        assertEquals(401, send("/api/students", "GET", null, null).statusCode());
        assertTrue(login.path("accessTokenExpiresIn").asLong() > 0);
    }

    @Test
    void onlyAdministratorCanProvisionIndependentAccounts() throws Exception {
        String username = "provisioned-" + UUID.randomUUID();
        String email = "support-" + UUID.randomUUID() + "@example.test";
        String requestBody = """
                {"username":"%s","displayName":"Provisioned Support","email":"%s","password":"test-password-123","roles":["SUPPORT"]}
                """.formatted(username, email.toUpperCase(java.util.Locale.ROOT));
        String adminToken = jwtTokenService.issueAccessToken(new AuthenticatedUser(
                UUID.randomUUID().toString(), "test-admin", "Test Admin", java.util.List.of("ADMIN"), null));
        String studentToken = jwtTokenService.issueAccessToken(new AuthenticatedUser(
                UUID.randomUUID().toString(), "test-student", "Test Student", java.util.List.of("STUDENT"), null));

        assertEquals(403, send("/api/auth/accounts", "POST", "Bearer " + studentToken, requestBody).statusCode());
        HttpResponse<String> response = send("/api/auth/accounts", "POST", "Bearer " + adminToken, requestBody);
        assertEquals(201, response.statusCode(), response.body());
        UUID userId = UUID.fromString(objectMapper.readTree(response.body()).path("id").asText());
        assertEquals(1, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM users WHERE id = ? AND display_name = 'Provisioned Support' AND email = ?",
                Integer.class, userId, email));
        assertEquals(200, send("/api/auth/login", "POST", null, """
                {"username":"%s","password":"test-password-123"}
                """.formatted(email.toUpperCase(java.util.Locale.ROOT))).statusCode());
        assertEquals(1, jdbcTemplate.queryForObject("""
                SELECT COUNT(*)
                FROM user_roles assigned
                JOIN roles role ON role.id = assigned.role_id
                WHERE assigned.user_id = ?
                  AND role.code = 'SUPPORT'
                """, Integer.class, userId));
        assertEquals(409, send("/api/auth/accounts", "POST", "Bearer " + adminToken, """
                {"username":"duplicate-%s","displayName":"Duplicate Email","email":"%s","password":"test-password-123","roles":["SUPPORT"]}
                """.formatted(UUID.randomUUID(), email)).statusCode());
        assertEquals(400, send("/api/auth/accounts", "POST", "Bearer " + adminToken, """
                {"username":"student-%s","displayName":"Independent Student","password":"test-password-123","roles":["STUDENT"]}
                """.formatted(UUID.randomUUID())).statusCode());
        HttpResponse<String> accountList = send("/api/auth/accounts", "GET", "Bearer " + adminToken, null);
        assertEquals(200, accountList.statusCode(), accountList.body());
        assertTrue(accountList.body().contains(username));
        assertEquals(200, send("/api/auth/accounts/" + userId + "/roles", "PATCH", "Bearer " + adminToken, """
                {"roles":["AUDITOR"]}
                """).statusCode());
        assertEquals(1, jdbcTemplate.queryForObject("""
                SELECT COUNT(*)
                FROM user_roles assigned
                JOIN roles role ON role.id = assigned.role_id
                WHERE assigned.user_id = ?
                  AND role.code = 'AUDITOR'
                """, Integer.class, userId));
        assertEquals(200, send("/api/auth/accounts/" + userId + "/status", "PATCH", "Bearer " + adminToken, """
                {"active":false}
                """).statusCode());
        assertEquals(0, jdbcTemplate.queryForObject(
                "SELECT is_active FROM users WHERE id = ?", Integer.class, userId));
        assertEquals(200, send("/api/auth/accounts/" + userId + "/status", "PATCH", "Bearer " + adminToken, """
                {"active":true}
                """).statusCode());
        assertEquals(200, send("/api/auth/accounts/" + userId + "/password", "POST", "Bearer " + adminToken, """
                {"password":"another-password-123"}
                """).statusCode());
        assertEquals(200, send("/api/auth/login", "POST", null, """
                {"username":"%s","password":"another-password-123"}
                """.formatted(username)).statusCode());
        assertEquals(1, jdbcTemplate.queryForObject("""
                SELECT COUNT(*)
                FROM user_roles
                WHERE user_id = ? AND revoked_at IS NOT NULL
                """, Integer.class, userId));
        assertEquals(1, jdbcTemplate.queryForObject("""
                SELECT COUNT(*)
                FROM user_roles assigned
                JOIN roles role ON role.id = assigned.role_id
                WHERE assigned.user_id = ? AND assigned.revoked_at IS NULL
                  AND role.code = 'AUDITOR'
                """, Integer.class, userId));
    }

    @Test
    void revokedRoleGrantsDoNotAuthenticate() throws Exception {
        String username = "revoked-" + UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        jdbcTemplate.update("""
                INSERT INTO users
                    (id, username, password_hash, display_name, is_active, created_at)
                VALUES (?, ?, 'test-password', 'Revoked Role', 1, CURRENT_TIMESTAMP)
                """, userId, username);
        assignRole(userId, "STUDENT");
        jdbcTemplate.update(
                "UPDATE user_roles SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = ?",
                userId);

        assertEquals(401, send("/api/auth/login", "POST", null, """
                {"username":"%s","password":"test-password"}
                """.formatted(username)).statusCode());
    }

    @Test
    void existingAccessTokenStopsWorkingAfterAccountOrRoleIsRevoked() throws Exception {
        String username = "live-role-" + UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        jdbcTemplate.update("""
                INSERT INTO users
                    (id, username, password_hash, display_name, is_active, created_at)
                VALUES (?, ?, 'test-password', 'Live Role', 1, CURRENT_TIMESTAMP)
                """, userId, username);
        assignRole(userId, "ADMIN");

        HttpResponse<String> loginResponse = send("/api/auth/login", "POST", null, """
                {"username":"%s","password":"test-password"}
                """.formatted(username));
        assertEquals(200, loginResponse.statusCode(), loginResponse.body());
        String accessToken = objectMapper.readTree(loginResponse.body()).path("accessToken").asText();

        jdbcTemplate.update("UPDATE user_roles SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = ?", userId);
        assertEquals(401, send("/api/auth/me", "GET", "Bearer " + accessToken, null).statusCode());

        jdbcTemplate.update("""
                INSERT INTO user_roles (id, user_id, role_id, granted_at)
                SELECT ?, ?, id, CURRENT_TIMESTAMP
                FROM roles
                WHERE code = 'ADMIN'
                """, UUID.randomUUID(), userId);
        jdbcTemplate.update("UPDATE users SET is_active = 0 WHERE id = ?", userId);
        assertEquals(401, send("/api/auth/me", "GET", "Bearer " + accessToken, null).statusCode());
    }

    @Test
    void loginRejectsAnIdentifierThatMatchesDifferentAccounts() throws Exception {
        String identifier = "shared-" + UUID.randomUUID();
        createLoginUser(identifier, null);
        UUID profileOwner = createLoginUser("profile-owner-" + UUID.randomUUID(), null);
        jdbcTemplate.update("""
                INSERT INTO students
                    (id, user_id, code, full_name, current_student_class_id, created_at, is_active)
                VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, TRUE)
                """, UUID.randomUUID(), profileOwner, identifier, "Collision Test Student", UUID.randomUUID());

        HttpResponse<String> response = send("/api/auth/login", "POST", null, """
                {"username":"%s","password":"test-password"}
                """.formatted(identifier));
        assertEquals(401, response.statusCode());
    }

    @Test
    void loginStillAcceptsUniqueStudentAndEmployeeCodes() throws Exception {
        String studentCode = "student-code-" + UUID.randomUUID();
        UUID studentOwner = createLoginUser("student-owner-" + UUID.randomUUID(), null);
        jdbcTemplate.update("""
                INSERT INTO students
                    (id, user_id, code, full_name, current_student_class_id, created_at, is_active)
                VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, TRUE)
                """, UUID.randomUUID(), studentOwner, studentCode, "Code Login Student", UUID.randomUUID());

        String employeeCode = "employee-code-" + UUID.randomUUID();
        UUID employeeOwner = createLoginUser("employee-owner-" + UUID.randomUUID(), null);
        jdbcTemplate.update("""
                INSERT INTO employees
                    (id, user_id, employee_code, full_name, department_id, created_at, is_active)
                VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, TRUE)
                """, UUID.randomUUID(), employeeOwner, employeeCode, "Code Login Employee", UUID.randomUUID());

        assertEquals(200, send("/api/auth/login", "POST", null, """
                {"username":"%s","password":"test-password"}
                """.formatted(studentCode)).statusCode());
        assertEquals(200, send("/api/auth/login", "POST", null, """
                {"username":"%s","password":"test-password"}
                """.formatted(employeeCode)).statusCode());
    }

    @Test
    void loginAcceptsAnIdentifierMatchingMultipleFieldsForOneAccount() throws Exception {
        String identifier = "same-account-" + UUID.randomUUID();
        createLoginUser(identifier, identifier);

        assertEquals(200, send("/api/auth/login", "POST", null, """
                {"username":"%s","password":"test-password"}
                """.formatted(identifier)).statusCode());
    }

    @Test
    void passwordResetReportsSuccessOnlyAfterUpdatingTheAccount() throws Exception {
        String username = "reset-" + UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        jdbcTemplate.update("""
                INSERT INTO users
                    (id, username, password_hash, display_name, is_active, created_at)
                VALUES (?, ?, 'old-password', 'Reset Test', 1, CURRENT_TIMESTAMP)
                """, userId, username);
        assignRole(userId, "STUDENT");

        HttpResponse<String> resetRequest = send("/api/auth/forgot-password", "POST", null, """
                {"identifier":"%s"}
                """.formatted(username));
        assertEquals(200, resetRequest.statusCode());
        String resetToken = objectMapper.readTree(resetRequest.body()).path("resetToken").asText();
        HttpResponse<String> resetResponse = send("/api/auth/reset-password", "POST", null, """
                {"token":"%s","password":"new-password-long-enough"}
                """.formatted(resetToken));
        assertEquals(200, resetResponse.statusCode(), resetResponse.body());

        assertEquals(200, send("/api/auth/login", "POST", null, """
                {"username":"%s","password":"new-password-long-enough"}
                """.formatted(username)).statusCode());
        assertEquals(401, send("/api/auth/login", "POST", null, """
                {"username":"%s","password":"old-password"}
                """.formatted(username)).statusCode());

        HttpResponse<String> unknownResetRequest = send("/api/auth/forgot-password", "POST", null, """
                {"identifier":"unknown-%s"}
                """.formatted(UUID.randomUUID()));
        String unknownResetToken = objectMapper.readTree(unknownResetRequest.body()).path("resetToken").asText();
        assertEquals(400, send("/api/auth/reset-password", "POST", null, """
                {"token":"%s","password":"another-new-password"}
                """.formatted(unknownResetToken)).statusCode());
    }

    @Test
    void firstAdminBootstrapPersistsAccountAndIsIdempotent() throws Exception {
        String username = "first-admin-" + UUID.randomUUID();
        assertTrue(adminBootstrapService.createFirstAdmin(
                username, "First Admin", "a-strong-password-123"));
        assertFalse(adminBootstrapService.createFirstAdmin(
                username, "Changed Name", "a-different-password-456"));

        assertEquals(1, jdbcTemplate.queryForObject("""
                SELECT COUNT(*)
                FROM users account
                JOIN user_roles assigned ON assigned.user_id = account.id
                JOIN roles role ON role.id = assigned.role_id
                WHERE account.username = ?
                  AND account.is_active = 1
                  AND role.code = 'ADMIN'
                  AND role.is_active = 1
                """, Integer.class, username));
        assertEquals(200, send("/api/auth/login", "POST", null, """
                {"username":"%s","password":"a-strong-password-123"}
                """.formatted(username)).statusCode());
    }

    private HttpResponse<String> loginAsAdmin() throws Exception {
        String username = "admin-" + UUID.randomUUID();
        jdbcTemplate.update("""
                INSERT INTO users
                    (id, username, password_hash, display_name, is_active, created_at)
                VALUES (?, ?, ?, ?, 1, CURRENT_TIMESTAMP)
                """, UUID.randomUUID(), username, "admin-password", "JWT Test Admin");
        UUID userId = jdbcTemplate.queryForObject("SELECT id FROM users WHERE username = ?", UUID.class, username);
        assignRole(userId, "ADMIN");
        return send("/api/auth/login", "POST", null, """
                {"username":"%s","password":"admin-password"}
                """.formatted(username));
    }

    private void assignRole(UUID userId, String roleCode) {
        UUID roleId = jdbcTemplate.queryForObject("SELECT id FROM roles WHERE code = ?", UUID.class, roleCode);
        jdbcTemplate.update(
                "INSERT INTO user_roles (id, user_id, role_id, granted_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP)",
                UUID.randomUUID(), userId, roleId);
    }

    private UUID createLoginUser(String username, String email) {
        UUID userId = UUID.randomUUID();
        jdbcTemplate.update("""
                INSERT INTO users
                    (id, username, password_hash, display_name, email, is_active, created_at)
                VALUES (?, ?, 'test-password', ?, ?, 1, CURRENT_TIMESTAMP)
                """, userId, username, username, email);
        assignRole(userId, "STUDENT");
        return userId;
    }

    private HttpResponse<String> send(String path, String method, String authorization, String body) throws Exception {
        HttpRequest.Builder request = HttpRequest.newBuilder()
                .uri(URI.create("http://localhost:" + port + path))
                .header("Accept", "application/json");
        if (authorization != null) {
            request.header("Authorization", authorization);
        }
        if (body != null) {
            request.header("Content-Type", "application/json");
        }
        request.method(method, body == null
                ? HttpRequest.BodyPublishers.noBody()
                : HttpRequest.BodyPublishers.ofString(body));
        return httpClient.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }
}
