CREATE TABLE [projects].[ProjectMember]
(
    [Id]                     UNIQUEIDENTIFIER  NOT NULL PRIMARY KEY,

    -- Membership
    [ProjectId]              UNIQUEIDENTIFIER  NOT NULL,
    [UserId]                 UNIQUEIDENTIFIER  NOT NULL,

    CONSTRAINT [FK_ProjectMember_Project_ProjectId] FOREIGN KEY ([ProjectId]) REFERENCES [projects].[Project] ([Id]) ON DELETE CASCADE,
    -- No cascade: deleting a member user must not leave a project without members
    CONSTRAINT [FK_ProjectMember_User_UserId] FOREIGN KEY ([UserId]) REFERENCES [users].[User] ([Id]),
);
GO

-- Membership check on every project request; one membership per user per project; serves the FK to the project
CREATE UNIQUE INDEX [UX_ProjectMember_ProjectId_UserId]
    ON [projects].[ProjectMember] ([ProjectId], [UserId]);
GO

-- Home page list of a user's projects; serves the FK to the user
CREATE INDEX [IX_ProjectMember_UserId]
    ON [projects].[ProjectMember] ([UserId])
    INCLUDE ([ProjectId]);
