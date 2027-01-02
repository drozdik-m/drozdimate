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

    -- The boundary's own module
    [ModuleId]               UNIQUEIDENTIFIER  NULL,

    -- Concurrency tokens
    [ConcurrencyToken]       UNIQUEIDENTIFIER  NOT NULL,
    [ModuleConcurrencyToken] UNIQUEIDENTIFIER  NOT NULL,

    CONSTRAINT [FK_ProjectBoundary_BoundaryList_BoundaryListId] FOREIGN KEY ([BoundaryListId]) REFERENCES [projects].[BoundaryList] ([Id]) ON DELETE CASCADE,
    -- No cascade on the next two: SQL Server refuses a second cascade path from Project (error 1785), so the domain clears the source of a deleted document and the module of a deleted one
    CONSTRAINT [FK_ProjectBoundary_ProjectDocument_SourceDocumentId] FOREIGN KEY ([SourceDocumentId]) REFERENCES [projects].[ProjectDocument] ([Id]),
    CONSTRAINT [FK_ProjectBoundary_ProjectModule_ModuleId] FOREIGN KEY ([ModuleId]) REFERENCES [projects].[ProjectModule] ([Id]),
);
GO

-- Serves the FK and the load of a project's boundaries
CREATE INDEX [IX_ProjectBoundary_BoundaryListId]
    ON [projects].[ProjectBoundary] ([BoundaryListId]);
GO

-- Serves the check of the FK when a document is deleted
CREATE INDEX [IX_ProjectBoundary_SourceDocumentId]
    ON [projects].[ProjectBoundary] ([SourceDocumentId]);
GO

-- Serves the check of the FK when a module is deleted
CREATE INDEX [IX_ProjectBoundary_ModuleId]
    ON [projects].[ProjectBoundary] ([ModuleId]);
