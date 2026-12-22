CREATE TABLE [projects].[Project]
(
    [Id]                     UNIQUEIDENTIFIER  NOT NULL PRIMARY KEY,

    -- Business
    [Name]                   NVARCHAR(100)     NOT NULL CONSTRAINT [CK_Project_Name] CHECK (LEN([Name]) > 0),

    -- Markdown, stored exactly as entered; the limit is 50,000 UTF-16 code units, which DATALENGTH counts as 2 bytes each
    [Description]            NVARCHAR(MAX)     NOT NULL CONSTRAINT [CK_Project_Description] CHECK (DATALENGTH([Description]) <= 100000),

    -- Audit
    [CreatedAt]              DATETIMEOFFSET(7) NOT NULL,
    [UpdatedAt]              DATETIMEOFFSET(7) NOT NULL,

    -- Concurrency tokens
    [ConcurrencyToken]       UNIQUEIDENTIFIER  NOT NULL,
    [AreasConcurrencyToken]  UNIQUEIDENTIFIER  NOT NULL,
);
