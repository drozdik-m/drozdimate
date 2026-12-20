CREATE TABLE [users].[User]
(
    [Id]                     UNIQUEIDENTIFIER  NOT NULL PRIMARY KEY,

    -- Identity at the provider (issuer + subject); binary collation because providers treat subjects as case-sensitive
    [Issuer]                 NVARCHAR(300)     COLLATE Latin1_General_100_BIN2 NOT NULL CONSTRAINT [CK_User_Issuer] CHECK (LEN([Issuer]) > 0),
    [Subject]                NVARCHAR(255)     COLLATE Latin1_General_100_BIN2 NOT NULL CONSTRAINT [CK_User_Subject] CHECK (LEN([Subject]) > 0),

    -- Profile, as the provider reported it at the last sign-in
    [Email]                  NVARCHAR(254)     NOT NULL CONSTRAINT [CK_User_Email] CHECK (LEN([Email]) > 0),
    [DisplayName]            NVARCHAR(200)     NULL,

    -- Sign-ins
    [FirstSignInAt]          DATETIMEOFFSET(7) NOT NULL,
    [LastSignInAt]           DATETIMEOFFSET(7) NOT NULL,

    -- Audit
    [CreatedAt]              DATETIMEOFFSET(7) NOT NULL,
    [UpdatedAt]              DATETIMEOFFSET(7) NOT NULL,

    -- Concurrency token
    [ConcurrencyToken]       UNIQUEIDENTIFIER  NOT NULL,

    -- The last sign-in never moves before the first
    CONSTRAINT [CK_User_SignInOrder] CHECK ([LastSignInAt] >= [FirstSignInAt]),
);
GO

-- Sign-in finds the person by issuer + subject; also the guard against duplicate records from simultaneous first sign-ins
CREATE UNIQUE INDEX [UX_User_Issuer_Subject]
    ON [users].[User] ([Issuer], [Subject]);
GO

-- E-mail lookup, and the backstop for e-mail uniqueness (case-insensitive through the column's collation)
CREATE UNIQUE INDEX [UX_User_Email]
    ON [users].[User] ([Email]);
