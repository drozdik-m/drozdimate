CREATE TABLE [projects].[ProjectWorkItem]
(
    [Id]                     UNIQUEIDENTIFIER  NOT NULL PRIMARY KEY,

    -- Owner
    [WorkBreakdownId]        UNIQUEIDENTIFIER  NOT NULL,

    -- Place in the tree; items without a parent are at the top level of their area
    [AreaId]                 UNIQUEIDENTIFIER  NOT NULL,
    [ParentWorkItemId]       UNIQUEIDENTIFIER  NULL,
    [Position]               INT               NOT NULL CONSTRAINT [CK_ProjectWorkItem_Position] CHECK ([Position] >= 1),

    -- Business
    [Name]                   NVARCHAR(200)     NOT NULL CONSTRAINT [CK_ProjectWorkItem_Name] CHECK (LEN([Name]) > 0),

    -- Plain text, stored exactly as entered; the limit is 5,000 UTF-16 code units, which DATALENGTH counts as 2 bytes each
    [Description]            NVARCHAR(MAX)     NOT NULL CONSTRAINT [CK_ProjectWorkItem_Description] CHECK (DATALENGTH([Description]) <= 10000),

    -- Three-point estimate in man-hours; all NULL when the item is not estimated
    [EstimateOptimistic]     DECIMAL(6, 2)     NULL,
    [EstimatePessimistic]    DECIMAL(6, 2)     NULL,
    [EstimateMostLikely]     DECIMAL(6, 2)     NULL,

    -- The item's own module; an item that follows one above it has none here
    [ModuleId]               UNIQUEIDENTIFIER  NULL,

    -- Concurrency tokens
    [ConcurrencyToken]       UNIQUEIDENTIFIER  NOT NULL,
    [EstimateConcurrencyToken] UNIQUEIDENTIFIER NOT NULL,
    [ModuleConcurrencyToken] UNIQUEIDENTIFIER  NOT NULL,

    -- All three numbers or none. A check that is unknown passes, so each number is tested for NULL explicitly
    CONSTRAINT [CK_ProjectWorkItem_Estimate] CHECK (
        ([EstimateOptimistic] IS NULL AND [EstimatePessimistic] IS NULL AND [EstimateMostLikely] IS NULL)
        OR ([EstimateOptimistic] IS NOT NULL AND [EstimatePessimistic] IS NOT NULL AND [EstimateMostLikely] IS NOT NULL
            AND [EstimateOptimistic] >= 0 AND [EstimateOptimistic] <= [EstimateMostLikely]
            AND [EstimateMostLikely] <= [EstimatePessimistic] AND [EstimatePessimistic] <= 1000)),
    CONSTRAINT [CK_ProjectWorkItem_ParentWorkItemId] CHECK ([ParentWorkItemId] <> [Id]),
    CONSTRAINT [FK_ProjectWorkItem_WorkBreakdown_WorkBreakdownId] FOREIGN KEY ([WorkBreakdownId]) REFERENCES [projects].[WorkBreakdown] ([Id]) ON DELETE CASCADE,
    -- No cascade on the next three: SQL Server allows only one cascade path from a project to its items (error 1785)
    CONSTRAINT [FK_ProjectWorkItem_ProjectArea_AreaId] FOREIGN KEY ([AreaId]) REFERENCES [projects].[ProjectArea] ([Id]),
    CONSTRAINT [FK_ProjectWorkItem_ProjectWorkItem_ParentWorkItemId] FOREIGN KEY ([ParentWorkItemId]) REFERENCES [projects].[ProjectWorkItem] ([Id]),
    CONSTRAINT [FK_ProjectWorkItem_ProjectModule_ModuleId] FOREIGN KEY ([ModuleId]) REFERENCES [projects].[ProjectModule] ([Id]),
);
GO

-- Load of a project's work items; serves the FK to the breakdown
CREATE INDEX [IX_ProjectWorkItem_WorkBreakdownId]
    ON [projects].[ProjectWorkItem] ([WorkBreakdownId]);
GO

-- FK check when an area is deleted
CREATE INDEX [IX_ProjectWorkItem_AreaId]
    ON [projects].[ProjectWorkItem] ([AreaId]);
GO

-- FK check when a parent item is deleted
CREATE INDEX [IX_ProjectWorkItem_ParentWorkItemId]
    ON [projects].[ProjectWorkItem] ([ParentWorkItemId]);
GO

-- Serves the check of the FK when a module is deleted
CREATE INDEX [IX_ProjectWorkItem_ModuleId]
    ON [projects].[ProjectWorkItem] ([ModuleId]);
