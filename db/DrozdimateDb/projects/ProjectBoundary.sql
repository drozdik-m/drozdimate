CREATE TABLE [projects].[ProjectBoundary]
(
    [Id]                     UNIQUEIDENTIFIER  NOT NULL PRIMARY KEY,

    -- Owner
    [BoundaryListId]         UNIQUEIDENTIFIER  NOT NULL,

    -- Order within the type
    [Type]                   NVARCHAR(32)      NOT NULL CONSTRAINT [CK_ProjectBoundary_Type] CHECK ([Type] IN (N'constraint', N'assumption', N'exclusion')),
    [Position]               INT               NOT NULL CONSTRAINT [CK_ProjectBoundary_Position] CHECK ([Position] >= 1),

    -- Business; the limit of the description is 5,000 UTF-16 code units, which DATALENGTH counts as 2 bytes each
    [Text]                   NVARCHAR(500)     NOT NULL CONSTRAINT [CK_ProjectBoundary_Text] CHECK (LEN([Text]) > 0),
    [Description]            NVARCHAR(MAX)     NOT NULL CONSTRAINT [CK_ProjectBoundary_Description] CHECK (DATALENGTH([Description]) <= 10000),
    [SourceDocumentId]       UNIQUEIDENTIFIER  NULL,

    -- Concurrency token
    [ConcurrencyToken]       UNIQUEIDENTIFIER  NOT NULL,

    CONSTRAINT [FK_ProjectBoundary_BoundaryList_BoundaryListId] FOREIGN KEY ([BoundaryListId]) REFERENCES [projects].[BoundaryList] ([Id]) ON DELETE CASCADE,
    -- No cascade: SQL Server refuses a second cascade path from Project, so the domain clears the source of a deleted document
    CONSTRAINT [FK_ProjectBoundary_ProjectDocument_SourceDocumentId] FOREIGN KEY ([SourceDocumentId]) REFERENCES [projects].[ProjectDocument] ([Id]),
);
GO

-- Serves the FK and the load of a project's boundaries
CREATE INDEX [IX_ProjectBoundary_BoundaryListId]
    ON [projects].[ProjectBoundary] ([BoundaryListId]);
GO

-- Serves the check of the FK when a document is deleted
CREATE INDEX [IX_ProjectBoundary_SourceDocumentId]
    ON [projects].[ProjectBoundary] ([SourceDocumentId]);
