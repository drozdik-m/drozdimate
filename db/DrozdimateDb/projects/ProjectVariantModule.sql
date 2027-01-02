-- The modules a variant contains: one row per tick
CREATE TABLE [projects].[ProjectVariantModule]
(
    [Id]                     UNIQUEIDENTIFIER  NOT NULL PRIMARY KEY,

    -- Owner
    [VariantId]              UNIQUEIDENTIFIER  NOT NULL,

    -- Module of the same project
    [ModuleId]               UNIQUEIDENTIFIER  NOT NULL,

    CONSTRAINT [FK_ProjectVariantModule_ProjectVariant_VariantId] FOREIGN KEY ([VariantId]) REFERENCES [projects].[ProjectVariant] ([Id]) ON DELETE CASCADE,
    -- No cascade: SQL Server refuses a second cascade path from VariantPlan (error 1785), so the domain removes the rows of a deleted module
    CONSTRAINT [FK_ProjectVariantModule_ProjectModule_ModuleId] FOREIGN KEY ([ModuleId]) REFERENCES [projects].[ProjectModule] ([Id]),
);
GO

-- A variant contains a module once; serves the FK and the load of a variant's modules
CREATE UNIQUE INDEX [UX_ProjectVariantModule_VariantId_ModuleId]
    ON [projects].[ProjectVariantModule] ([VariantId], [ModuleId]);
GO

-- Serves the check of the FK when a module is deleted
CREATE INDEX [IX_ProjectVariantModule_ModuleId]
    ON [projects].[ProjectVariantModule] ([ModuleId]);
