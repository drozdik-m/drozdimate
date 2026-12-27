-- A table of its own, so lists and small changes of documents never read the long texts
CREATE TABLE [projects].[ProjectDocumentContent]
(
    [Id]                     UNIQUEIDENTIFIER  NOT NULL PRIMARY KEY,

    -- Owner
    [DocumentId]             UNIQUEIDENTIFIER  NOT NULL,

    -- Markdown, stored exactly as entered; the limit is 200,000 UTF-16 code units, which DATALENGTH counts as 2 bytes each
    [Text]                   NVARCHAR(MAX)     NOT NULL CONSTRAINT [CK_ProjectDocumentContent_Text] CHECK (DATALENGTH([Text]) <= 400000),

    CONSTRAINT [FK_ProjectDocumentContent_ProjectDocument_DocumentId] FOREIGN KEY ([DocumentId]) REFERENCES [projects].[ProjectDocument] ([Id]) ON DELETE CASCADE,
);
GO

-- One content per document; serves the FK and the load of a document's content
CREATE UNIQUE INDEX [UX_ProjectDocumentContent_DocumentId]
    ON [projects].[ProjectDocumentContent] ([DocumentId]);
