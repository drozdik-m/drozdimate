CREATE TABLE [projects].[ProjectVariant]
(
    [Id]                     UNIQUEIDENTIFIER  NOT NULL PRIMARY KEY,

    -- Owner
    [VariantPlanId]          UNIQUEIDENTIFIER  NOT NULL,

    -- Order within the project
    [Position]               INT               NOT NULL CONSTRAINT [CK_ProjectVariant_Position] CHECK ([Position] >= 1),

    -- Business
    [Name]                   NVARCHAR(60)      NOT NULL CONSTRAINT [CK_ProjectVariant_Name] CHECK (LEN([Name]) > 0),

    -- Concurrency token
    [ConcurrencyToken]       UNIQUEIDENTIFIER  NOT NULL,

    CONSTRAINT [FK_ProjectVariant_VariantPlan_VariantPlanId] FOREIGN KEY ([VariantPlanId]) REFERENCES [projects].[VariantPlan] ([Id]) ON DELETE CASCADE,
);
GO

-- One name per project (the collation ignores case and width); serves the FK and the load of a project's variants
CREATE UNIQUE INDEX [UX_ProjectVariant_VariantPlanId_Name]
    ON [projects].[ProjectVariant] ([VariantPlanId], [Name]);
