CREATE TABLE [projects].[ProjectModule]
(
    [Id]                     UNIQUEIDENTIFIER  NOT NULL PRIMARY KEY,

    -- Owner
    [VariantPlanId]          UNIQUEIDENTIFIER  NOT NULL,

    -- Order within the project
    [Position]               INT               NOT NULL CONSTRAINT [CK_ProjectModule_Position] CHECK ([Position] >= 1),

    -- Business
    [Name]                   NVARCHAR(60)      NOT NULL CONSTRAINT [CK_ProjectModule_Name] CHECK (LEN([Name]) > 0),
    [Color]                  NVARCHAR(32)      NOT NULL CONSTRAINT [CK_ProjectModule_Color] CHECK ([Color] IN (N'violet', N'indigo', N'blue', N'cyan', N'teal', N'olive', N'orange', N'brown', N'pink', N'gray')),
    [Description]            NVARCHAR(1000)    NOT NULL,

    -- Concurrency token
    [ConcurrencyToken]       UNIQUEIDENTIFIER  NOT NULL,

    CONSTRAINT [FK_ProjectModule_VariantPlan_VariantPlanId] FOREIGN KEY ([VariantPlanId]) REFERENCES [projects].[VariantPlan] ([Id]) ON DELETE CASCADE,
);
GO

-- One name per project (the collation ignores case and width); serves the FK and the load of a project's modules
CREATE UNIQUE INDEX [UX_ProjectModule_VariantPlanId_Name]
    ON [projects].[ProjectModule] ([VariantPlanId], [Name]);
