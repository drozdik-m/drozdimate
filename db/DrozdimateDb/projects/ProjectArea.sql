CREATE TABLE [projects].[ProjectArea]
(
    [Id]                     UNIQUEIDENTIFIER  NOT NULL PRIMARY KEY,

    -- Owner
    [ProjectId]              UNIQUEIDENTIFIER  NOT NULL,

    -- Business
    [Name]                   NVARCHAR(100)     NOT NULL CONSTRAINT [CK_ProjectArea_Name] CHECK (LEN([Name]) > 0),
    [Description]            NVARCHAR(1000)    NOT NULL,
    [TargetWorkloadShare]    DECIMAL(3, 0)     NOT NULL CONSTRAINT [CK_ProjectArea_TargetWorkloadShare] CHECK ([TargetWorkloadShare] BETWEEN 0 AND 100),
    [Position]               INT               NOT NULL CONSTRAINT [CK_ProjectArea_Position] CHECK ([Position] >= 1),

    -- Concurrency token
    [ConcurrencyToken]       UNIQUEIDENTIFIER  NOT NULL,

    CONSTRAINT [FK_ProjectArea_Project_ProjectId] FOREIGN KEY ([ProjectId]) REFERENCES [projects].[Project] ([Id]) ON DELETE CASCADE,
);
GO

-- One name per project (the collation ignores case and width); serves the FK and the load of a project's areas
CREATE UNIQUE INDEX [UX_ProjectArea_ProjectId_Name]
    ON [projects].[ProjectArea] ([ProjectId], [Name]);
