-- The work breakdown structure of a project: one row per project, owning its work items
CREATE TABLE [projects].[WorkBreakdown]
(
    [Id]                     UNIQUEIDENTIFIER  NOT NULL PRIMARY KEY,

    -- Owner
    [ProjectId]              UNIQUEIDENTIFIER  NOT NULL,

    -- Concurrency token
    [ConcurrencyToken]       UNIQUEIDENTIFIER  NOT NULL,

    CONSTRAINT [FK_WorkBreakdown_Project_ProjectId] FOREIGN KEY ([ProjectId]) REFERENCES [projects].[Project] ([Id]) ON DELETE CASCADE,
);
GO

-- One breakdown per project; serves the FK and the load of a project with its breakdown
CREATE UNIQUE INDEX [UX_WorkBreakdown_ProjectId]
    ON [projects].[WorkBreakdown] ([ProjectId]);
