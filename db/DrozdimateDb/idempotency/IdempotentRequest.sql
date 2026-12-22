-- The answer of a stored change, kept for a while so a repeat of the same request returns it instead of changing anything again
CREATE TABLE [idempotency].[IdempotentRequest]
(
    [Id]                     UNIQUEIDENTIFIER  NOT NULL PRIMARY KEY,

    -- Who sent the request and the key they gave it; no FK to the user, because rows live for about a day
    [UserId]                 UNIQUEIDENTIFIER  NOT NULL,
    [Key]                    UNIQUEIDENTIFIER  NOT NULL,

    -- What was requested: the command's name and the SHA-256 of its content
    [Operation]              NVARCHAR(100)     NOT NULL,
    [RequestHash]            BINARY(32)        NOT NULL,

    -- The answer, as JSON
    [Answer]                 NVARCHAR(MAX)     NOT NULL,

    -- Audit
    [CreatedAt]              DATETIMEOFFSET(7) NOT NULL,
);
GO

-- Lookup of a repeated request; of two equal requests at the same moment only one is stored
CREATE UNIQUE INDEX [UX_IdempotentRequest_UserId_Key]
    ON [idempotency].[IdempotentRequest] ([UserId], [Key]);
GO

-- Clean-up of old rows
CREATE INDEX [IX_IdempotentRequest_CreatedAt]
    ON [idempotency].[IdempotentRequest] ([CreatedAt]);
