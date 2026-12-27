CREATE TABLE [projects].[ProjectDocument]
(
    [Id]                     UNIQUEIDENTIFIER  NOT NULL PRIMARY KEY,

    -- Owner
    [ProjectId]              UNIQUEIDENTIFIER  NOT NULL,

    -- Business
    [Name]                   NVARCHAR(100)     NOT NULL CONSTRAINT [CK_ProjectDocument_Name] CHECK (LEN([Name]) > 0),
    [ShortDescription]       NVARCHAR(1000)    NOT NULL,
    [Origin]                 NVARCHAR(1000)    NOT NULL,
    [State]                  NVARCHAR(32)      NOT NULL CONSTRAINT [CK_ProjectDocument_State] CHECK ([State] IN (N'current', N'outdated')),
    [Position]               INT               NOT NULL CONSTRAINT [CK_ProjectDocument_Position] CHECK ([Position] >= 1),

    -- Last change
    [LastChangedAt]          DATETIMEOFFSET(7) NOT NULL,
    [LastChangedByUserId]    UNIQUEIDENTIFIER  NOT NULL,

    -- Concurrency token
    [ConcurrencyToken]       UNIQUEIDENTIFIER  NOT NULL,

    CONSTRAINT [FK_ProjectDocument_Project_ProjectId] FOREIGN KEY ([ProjectId]) REFERENCES [projects].[Project] ([Id]) ON DELETE CASCADE,
    -- No cascade: deleting a user must not delete the documents they changed last
    CONSTRAINT [FK_ProjectDocument_User_LastChangedByUserId] FOREIGN KEY ([LastChangedByUserId]) REFERENCES [users].[User] ([Id]),
);
GO

-- One name per project (the collation ignores case and width); serves the FK and the load of a project's documents
CREATE UNIQUE INDEX [UX_ProjectDocument_ProjectId_Name]
    ON [projects].[ProjectDocument] ([ProjectId], [Name]);
