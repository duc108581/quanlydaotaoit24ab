IF OBJECT_ID(N'dbo.users', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.users (
        id UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_users PRIMARY KEY DEFAULT NEWID(),
        username NVARCHAR(100) NOT NULL CONSTRAINT UQ_users_username UNIQUE,
        password_hash NVARCHAR(255) NOT NULL,
        display_name NVARCHAR(255) NULL,
        email NVARCHAR(255) NULL,
        is_active BIT NOT NULL CONSTRAINT DF_users_active DEFAULT 1,
        created_at DATETIME2 NOT NULL CONSTRAINT DF_users_created DEFAULT SYSUTCDATETIME(),
        updated_at DATETIME2 NULL
    );
END;
GO

IF COL_LENGTH(N'dbo.users', N'display_name') IS NULL
BEGIN
    ALTER TABLE dbo.users ADD display_name NVARCHAR(255) NULL;
END;
GO

IF COL_LENGTH(N'dbo.users', N'email') IS NULL
BEGIN
    ALTER TABLE dbo.users ADD email NVARCHAR(254) NULL;
END;
GO

IF COL_LENGTH(N'dbo.users', N'full_name') IS NOT NULL
BEGIN
    EXEC(N'UPDATE dbo.users
        SET display_name = full_name
        WHERE display_name IS NULL AND full_name IS NOT NULL');
END;
GO

IF OBJECT_ID(N'dbo.roles', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.roles (
        id UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_roles PRIMARY KEY DEFAULT NEWID(),
        code NVARCHAR(50) NOT NULL CONSTRAINT UQ_roles_code UNIQUE,
        is_active BIT NOT NULL CONSTRAINT DF_roles_active DEFAULT 1
    );
END;
GO

IF OBJECT_ID(N'dbo.user_roles', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.user_roles (
        id UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_user_roles PRIMARY KEY DEFAULT NEWID(),
        user_id UNIQUEIDENTIFIER NOT NULL,
        role_id UNIQUEIDENTIFIER NOT NULL,
        granted_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        granted_by UNIQUEIDENTIFIER NULL,
        revoked_at DATETIME2 NULL,
        CONSTRAINT FK_user_roles_users FOREIGN KEY (user_id) REFERENCES dbo.users(id),
        CONSTRAINT FK_user_roles_roles FOREIGN KEY (role_id) REFERENCES dbo.roles(id)
    );
END;
GO

IF COL_LENGTH(N'dbo.user_roles', N'granted_at') IS NULL
BEGIN
    ALTER TABLE dbo.user_roles
        ADD granted_at DATETIME2 NOT NULL CONSTRAINT DF_user_roles_granted_at DEFAULT SYSUTCDATETIME();
END;
GO

IF COL_LENGTH(N'dbo.user_roles', N'granted_by') IS NULL
BEGIN
    ALTER TABLE dbo.user_roles ADD granted_by UNIQUEIDENTIFIER NULL;
END;
GO

MERGE dbo.roles AS target
USING (VALUES
    (N'ADMIN', N'Quản trị viên', N'Toàn quyền quản trị hệ thống'),
    (N'STUDENT', N'Sinh viên', N'Sinh viên'),
    (N'LECTURER', N'Giảng viên', N'Giảng viên'),
    (N'STAFF', N'Nhân viên', N'Nhân viên phòng đào tạo'),
    (N'SUPPORT', N'Hỗ trợ', N'Hỗ trợ vận hành'),
    (N'AUDITOR', N'Kiểm toán', N'Kiểm tra hệ thống')
) AS source(code, name, description)
ON target.code = source.code
WHEN NOT MATCHED THEN
    INSERT (id, code, name, description, is_active, created_at)
    VALUES (NEWID(), source.code, source.name, source.description, 1, SYSUTCDATETIME());
GO

IF COL_LENGTH(N'dbo.users', N'role_name') IS NOT NULL
BEGIN
    EXEC(N'INSERT dbo.user_roles (user_id, role_id, granted_at)
        SELECT account.id, role.id, SYSUTCDATETIME()
        FROM dbo.users account
        JOIN dbo.roles role
          ON role.code = UPPER(account.role_name)
         AND role.is_active = 1
        WHERE NOT EXISTS (
            SELECT 1
            FROM dbo.user_roles assigned
            WHERE assigned.user_id = account.id
              AND assigned.role_id = role.id
              AND assigned.revoked_at IS NULL
        )');
END;
GO

IF OBJECT_ID(N'dbo.refresh_tokens', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.refresh_tokens (
        id UNIQUEIDENTIFIER NOT NULL CONSTRAINT PK_refresh_tokens PRIMARY KEY,
        user_id UNIQUEIDENTIFIER NOT NULL,
        token_hash CHAR(64) NOT NULL,
        expires_at DATETIME2 NOT NULL,
        created_at DATETIME2 NOT NULL CONSTRAINT DF_refresh_tokens_created_at DEFAULT SYSUTCDATETIME(),
        revoked_at DATETIME2 NULL,
        CONSTRAINT FK_refresh_tokens_users FOREIGN KEY (user_id) REFERENCES dbo.users(id)
    );
END;
GO

IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = N'UX_refresh_tokens_token_hash'
      AND object_id = OBJECT_ID(N'dbo.refresh_tokens')
)
BEGIN
    CREATE UNIQUE INDEX UX_refresh_tokens_token_hash
        ON dbo.refresh_tokens (token_hash);
END;
GO

IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = N'IX_refresh_tokens_user_expiry'
      AND object_id = OBJECT_ID(N'dbo.refresh_tokens')
)
BEGIN
    CREATE INDEX IX_refresh_tokens_user_expiry
        ON dbo.refresh_tokens (user_id, expires_at);
END;
GO
