-- The boundaries of a project: one row per project, owning its constraints, assumptions and exclusions
CREATE TABLE [projects].[BoundaryList]
(
    [Id]                     UNIQUEIDENTIFIER  NOT NULL PRIMARY KEY,

    -- Owner
    [ProjectId]              UNIQUEIDENTIFIER  NOT NULL,

    -- Concurrency token
    [ConcurrencyToken]       UNIQUEIDENTIFIER  NOT NULL,

    CONSTRAINT [FK_BoundaryList_Project_ProjectId] FOREIGN KEY ([ProjectId]) REFERENCES [projects].[Project] ([Id]) ON DELETE CASCADE,
);
GO

-- One list per project; serves the FK and the load of a project with its boundaries
CREATE UNIQUE INDEX [UX_BoundaryList_ProjectId]
    ON [projects].[BoundaryList] ([ProjectId]);
