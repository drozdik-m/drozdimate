-- The modules and variants of a project: one row per project, owning both lists
CREATE TABLE [projects].[VariantPlan]
(
    [Id]                     UNIQUEIDENTIFIER  NOT NULL PRIMARY KEY,

    -- Owner
    [ProjectId]              UNIQUEIDENTIFIER  NOT NULL,

    -- Concurrency token
    [ConcurrencyToken]       UNIQUEIDENTIFIER  NOT NULL,

    CONSTRAINT [FK_VariantPlan_Project_ProjectId] FOREIGN KEY ([ProjectId]) REFERENCES [projects].[Project] ([Id]) ON DELETE CASCADE,
);
GO

-- One plan per project; serves the FK and the load of a project with its modules and variants
CREATE UNIQUE INDEX [UX_VariantPlan_ProjectId]
    ON [projects].[VariantPlan] ([ProjectId]);
