CREATE TABLE [projects].[ProjectRisk]
(
    [Id]                     UNIQUEIDENTIFIER  NOT NULL PRIMARY KEY,

    -- Owner
    [RiskListId]             UNIQUEIDENTIFIER  NOT NULL,

    -- Order within the list
    [Position]               INT               NOT NULL CONSTRAINT [CK_ProjectRisk_Position] CHECK ([Position] >= 1),

    -- Business; the limit of the description and the note is 5,000 UTF-16 code units, which DATALENGTH counts as 2 bytes each
    [Text]                   NVARCHAR(500)     NOT NULL CONSTRAINT [CK_ProjectRisk_Text] CHECK (LEN([Text]) > 0),
    [Description]            NVARCHAR(MAX)     NOT NULL CONSTRAINT [CK_ProjectRisk_Description] CHECK (DATALENGTH([Description]) <= 10000),

    -- The picked cell of the matrix; both NULL when the risk is not rated
    [Likelihood]             NVARCHAR(32)      NULL CONSTRAINT [CK_ProjectRisk_Likelihood] CHECK ([Likelihood] IN (N'rare', N'unlikely', N'possible', N'likely')),
    [Impact]                 NVARCHAR(32)      NULL CONSTRAINT [CK_ProjectRisk_Impact] CHECK ([Impact] IN (N'minor', N'moderate', N'major', N'severe')),

    -- Known impact in man-hours; replaces the share of the picked cell in calculations
    [ImpactMh]               DECIMAL(7, 2)     NULL CONSTRAINT [CK_ProjectRisk_ImpactMh] CHECK ([ImpactMh] >= 0 AND [ImpactMh] <= 10000),

    -- What the team does about it
    [Response]               NVARCHAR(32)      NULL CONSTRAINT [CK_ProjectRisk_Response] CHECK ([Response] IN (N'avoid', N'reduce', N'transfer', N'accept')),
    [ResponseNote]           NVARCHAR(MAX)     NOT NULL CONSTRAINT [CK_ProjectRisk_ResponseNote] CHECK (DATALENGTH([ResponseNote]) <= 10000),

    -- Links to entries of the same project
    [WorkItemId]             UNIQUEIDENTIFIER  NULL,
    [BoundaryId]             UNIQUEIDENTIFIER  NULL,

    -- The risk's own module; inactive while the linked work item has one
    [ModuleId]               UNIQUEIDENTIFIER  NULL,

    -- Concurrency tokens
    [ConcurrencyToken]       UNIQUEIDENTIFIER  NOT NULL,
    [ModuleConcurrencyToken] UNIQUEIDENTIFIER  NOT NULL,

    CONSTRAINT [CK_ProjectRisk_Rating] CHECK (
        ([Likelihood] IS NULL AND [Impact] IS NULL)
        OR ([Likelihood] IS NOT NULL AND [Impact] IS NOT NULL)),
    CONSTRAINT [FK_ProjectRisk_RiskList_RiskListId] FOREIGN KEY ([RiskListId]) REFERENCES [projects].[RiskList] ([Id]) ON DELETE CASCADE,
    -- No cascade on the next three: SQL Server refuses a second cascade path from Project (error 1785), so the domain clears the links of a deleted entry or module
    CONSTRAINT [FK_ProjectRisk_ProjectWorkItem_WorkItemId] FOREIGN KEY ([WorkItemId]) REFERENCES [projects].[ProjectWorkItem] ([Id]),
    CONSTRAINT [FK_ProjectRisk_ProjectBoundary_BoundaryId] FOREIGN KEY ([BoundaryId]) REFERENCES [projects].[ProjectBoundary] ([Id]),
    CONSTRAINT [FK_ProjectRisk_ProjectModule_ModuleId] FOREIGN KEY ([ModuleId]) REFERENCES [projects].[ProjectModule] ([Id]),
);
GO

-- Serves the FK and the load of a project's risks
CREATE INDEX [IX_ProjectRisk_RiskListId]
    ON [projects].[ProjectRisk] ([RiskListId]);
GO

-- Serves the check of the FK when a work item is deleted
CREATE INDEX [IX_ProjectRisk_WorkItemId]
    ON [projects].[ProjectRisk] ([WorkItemId]);
GO

-- Serves the check of the FK when a boundary is deleted
CREATE INDEX [IX_ProjectRisk_BoundaryId]
    ON [projects].[ProjectRisk] ([BoundaryId]);
GO

-- Serves the check of the FK when a module is deleted
CREATE INDEX [IX_ProjectRisk_ModuleId]
    ON [projects].[ProjectRisk] ([ModuleId]);
