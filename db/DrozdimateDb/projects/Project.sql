CREATE TABLE [projects].[Project]
(
    [Id]                     UNIQUEIDENTIFIER  NOT NULL PRIMARY KEY,

    -- Business
    [Name]                   NVARCHAR(100)     NOT NULL CONSTRAINT [CK_Project_Name] CHECK (LEN([Name]) > 0),

    -- Markdown, stored exactly as entered; the limit is 50,000 UTF-16 code units, which DATALENGTH counts as 2 bytes each
    [Description]            NVARCHAR(MAX)     NOT NULL CONSTRAINT [CK_Project_Description] CHECK (DATALENGTH([Description]) <= 100000),

    -- Estimation settings
    [ItemCorrelation]        DECIMAL(3, 2)     NOT NULL CONSTRAINT [CK_Project_ItemCorrelation] CHECK ([ItemCorrelation] BETWEEN 0 AND 1),
    [SpreadDivisor]          DECIMAL(2, 1)     NOT NULL CONSTRAINT [CK_Project_SpreadDivisor] CHECK ([SpreadDivisor] BETWEEN 1 AND 6),
    [RangeConfidence]        DECIMAL(3, 0)     NOT NULL CONSTRAINT [CK_Project_RangeConfidence] CHECK ([RangeConfidence] IN (50, 80, 90, 95)),

    -- Audit
    [CreatedAt]              DATETIMEOFFSET(7) NOT NULL,
    [UpdatedAt]              DATETIMEOFFSET(7) NOT NULL,

    -- Concurrency tokens
    [ConcurrencyToken]       UNIQUEIDENTIFIER  NOT NULL,
    [AreasConcurrencyToken]  UNIQUEIDENTIFIER  NOT NULL,
    [EstimationConcurrencyToken] UNIQUEIDENTIFIER NOT NULL,
);
