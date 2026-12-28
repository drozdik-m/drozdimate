-- The risks of a project: one row per project, owning everything that may happen and would cost extra effort
CREATE TABLE [projects].[RiskList]
(
    [Id]                     UNIQUEIDENTIFIER  NOT NULL PRIMARY KEY,

    -- Owner
    [ProjectId]              UNIQUEIDENTIFIER  NOT NULL,

    -- Concurrency token
    [ConcurrencyToken]       UNIQUEIDENTIFIER  NOT NULL,

    CONSTRAINT [FK_RiskList_Project_ProjectId] FOREIGN KEY ([ProjectId]) REFERENCES [projects].[Project] ([Id]) ON DELETE CASCADE,
);
GO

-- One list per project; serves the FK and the load of a project with its risks
CREATE UNIQUE INDEX [UX_RiskList_ProjectId]
    ON [projects].[RiskList] ([ProjectId]);
