/*
    Student Skill Exchange System
    Database: SkillExchangeDB
    Platform: Microsoft SQL Server
    Run this script in SQL Server Management Studio (SSMS).

    This script creates exactly seven main tables:
      1. Student
      2. Skill
      3. Student_Teaching_Skill
      4. Student_Learning_Skill
      5. Skill_Exchange_Request
      6. Learning_Session
      7. Feedback

    It also creates two triggers to enforce business rules that cannot
    be guaranteed by ordinary CHECK and FOREIGN KEY constraints alone.
*/

------------------------------------------------------------
-- 1. Create and select the database
------------------------------------------------------------
IF DB_ID(N'SkillExchangeDB') IS NULL
BEGIN
    CREATE DATABASE SkillExchangeDB;
END;
GO

USE SkillExchangeDB;
GO

------------------------------------------------------------
-- 2. Student
-- Stores registered students and their login information.
------------------------------------------------------------
CREATE TABLE dbo.Student
(
    Student_ID       INT IDENTITY(1,1) NOT NULL,
    Full_Name        NVARCHAR(100) NOT NULL,
    Email            NVARCHAR(255) NOT NULL,
    Password_Hash    NVARCHAR(255) NOT NULL,
    Department       NVARCHAR(100) NOT NULL,
    Semester         TINYINT NOT NULL,
    Created_At       DATETIME2(0) NOT NULL
        CONSTRAINT DF_Student_Created_At DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_Student
        PRIMARY KEY (Student_ID),

    CONSTRAINT UQ_Student_Email
        UNIQUE (Email),

    CONSTRAINT CK_Student_Semester
        CHECK (Semester BETWEEN 1 AND 12)
);
GO

------------------------------------------------------------
-- 3. Skill
-- Stores the skills available in the system.
------------------------------------------------------------
CREATE TABLE dbo.Skill
(
    Skill_ID       INT IDENTITY(1,1) NOT NULL,
    Skill_Name     NVARCHAR(100) NOT NULL,
    Description    NVARCHAR(500) NULL,
    Category       NVARCHAR(50) NOT NULL,

    CONSTRAINT PK_Skill
        PRIMARY KEY (Skill_ID),

    CONSTRAINT UQ_Skill_Skill_Name
        UNIQUE (Skill_Name)
);
GO

------------------------------------------------------------
-- 4. Student_Teaching_Skill
-- Associates students with skills they can teach.
-- The two-column primary key prevents duplicate student/skill pairs.
------------------------------------------------------------
CREATE TABLE dbo.Student_Teaching_Skill
(
    Student_ID          INT NOT NULL,
    Skill_ID            INT NOT NULL,
    Proficiency_Level   NVARCHAR(20) NOT NULL,
    Added_At            DATETIME2(0) NOT NULL
        CONSTRAINT DF_Student_Teaching_Skill_Added_At
        DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_Student_Teaching_Skill
        PRIMARY KEY (Student_ID, Skill_ID),

    CONSTRAINT FK_Student_Teaching_Skill_Student
        FOREIGN KEY (Student_ID)
        REFERENCES dbo.Student (Student_ID),

    CONSTRAINT FK_Student_Teaching_Skill_Skill
        FOREIGN KEY (Skill_ID)
        REFERENCES dbo.Skill (Skill_ID),

    CONSTRAINT CK_Student_Teaching_Skill_Proficiency
        CHECK (Proficiency_Level IN
               (N'Beginner', N'Intermediate', N'Advanced'))
);
GO

------------------------------------------------------------
-- 5. Student_Learning_Skill
-- Associates students with skills they want to learn.
-- The two-column primary key prevents duplicate student/skill pairs.
------------------------------------------------------------
CREATE TABLE dbo.Student_Learning_Skill
(
    Student_ID    INT NOT NULL,
    Skill_ID      INT NOT NULL,
    Added_At      DATETIME2(0) NOT NULL
        CONSTRAINT DF_Student_Learning_Skill_Added_At
        DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_Student_Learning_Skill
        PRIMARY KEY (Student_ID, Skill_ID),

    CONSTRAINT FK_Student_Learning_Skill_Student
        FOREIGN KEY (Student_ID)
        REFERENCES dbo.Student (Student_ID),

    CONSTRAINT FK_Student_Learning_Skill_Skill
        FOREIGN KEY (Skill_ID)
        REFERENCES dbo.Skill (Skill_ID)
);
GO

------------------------------------------------------------
-- 6. Skill_Exchange_Request
-- Sender_Student_ID   = student who wants to learn.
-- Receiver_Student_ID = student who can teach.
-- Skill_ID            = skill the sender wants to learn.
------------------------------------------------------------
CREATE TABLE dbo.Skill_Exchange_Request
(
    Request_ID             INT IDENTITY(1,1) NOT NULL,
    Sender_Student_ID     INT NOT NULL,
    Receiver_Student_ID   INT NOT NULL,
    Skill_ID               INT NOT NULL,
    Request_Message        NVARCHAR(500) NULL,
    Request_Status         NVARCHAR(20) NOT NULL
        CONSTRAINT DF_Skill_Exchange_Request_Status
        DEFAULT (N'Pending'),
    Requested_At           DATETIME2(0) NOT NULL
        CONSTRAINT DF_Skill_Exchange_Request_Requested_At
        DEFAULT (SYSDATETIME()),
    Responded_At           DATETIME2(0) NULL,

    CONSTRAINT PK_Skill_Exchange_Request
        PRIMARY KEY (Request_ID),

    CONSTRAINT FK_Request_Sender
        FOREIGN KEY (Sender_Student_ID)
        REFERENCES dbo.Student (Student_ID),

    CONSTRAINT FK_Request_Receiver
        FOREIGN KEY (Receiver_Student_ID)
        REFERENCES dbo.Student (Student_ID),

    CONSTRAINT FK_Request_Skill
        FOREIGN KEY (Skill_ID)
        REFERENCES dbo.Skill (Skill_ID),

    CONSTRAINT CK_Request_Different_Students
        CHECK (Sender_Student_ID <> Receiver_Student_ID),

    CONSTRAINT CK_Request_Status
        CHECK (Request_Status IN
               (N'Pending', N'Accepted', N'Rejected', N'Cancelled'))
);
GO

------------------------------------------------------------
-- 7. Learning_Session
-- Each request can have at most one learning session.
-- UNIQUE(Request_ID) enforces the one-session-per-request limit.
------------------------------------------------------------
CREATE TABLE dbo.Learning_Session
(
    Session_ID          INT IDENTITY(1,1) NOT NULL,
    Request_ID          INT NOT NULL,
    Session_Date        DATETIME2(0) NOT NULL,
    Duration_Minutes    INT NOT NULL,
    Meeting_Mode        NVARCHAR(20) NOT NULL,
    Meeting_Details     NVARCHAR(500) NULL,
    Session_Status      NVARCHAR(20) NOT NULL
        CONSTRAINT DF_Learning_Session_Status
        DEFAULT (N'Scheduled'),
    Completed_At        DATETIME2(0) NULL,

    CONSTRAINT PK_Learning_Session
        PRIMARY KEY (Session_ID),

    CONSTRAINT UQ_Learning_Session_Request
        UNIQUE (Request_ID),

    CONSTRAINT FK_Learning_Session_Request
        FOREIGN KEY (Request_ID)
        REFERENCES dbo.Skill_Exchange_Request (Request_ID),

    CONSTRAINT CK_Learning_Session_Duration
        CHECK (Duration_Minutes > 0),

    CONSTRAINT CK_Learning_Session_Meeting_Mode
        CHECK (Meeting_Mode IN (N'Online', N'In-Person')),

    CONSTRAINT CK_Learning_Session_Status
        CHECK (Session_Status IN
               (N'Scheduled', N'Completed', N'Cancelled'))
);
GO

------------------------------------------------------------
-- 8. Feedback
-- A participant may submit at most one feedback entry per session.
-- UNIQUE(Session_ID, Student_ID) enforces this rule.
------------------------------------------------------------
CREATE TABLE dbo.Feedback
(
    Feedback_ID      INT IDENTITY(1,1) NOT NULL,
    Session_ID       INT NOT NULL,
    Student_ID       INT NOT NULL,
    Rating           TINYINT NOT NULL,
    Comment          NVARCHAR(500) NULL,
    Submitted_At     DATETIME2(0) NOT NULL
        CONSTRAINT DF_Feedback_Submitted_At
        DEFAULT (SYSDATETIME()),

    CONSTRAINT PK_Feedback
        PRIMARY KEY (Feedback_ID),

    CONSTRAINT FK_Feedback_Session
        FOREIGN KEY (Session_ID)
        REFERENCES dbo.Learning_Session (Session_ID),

    CONSTRAINT FK_Feedback_Student
        FOREIGN KEY (Student_ID)
        REFERENCES dbo.Student (Student_ID),

    CONSTRAINT UQ_Feedback_Session_Student
        UNIQUE (Session_ID, Student_ID),

    CONSTRAINT CK_Feedback_Rating
        CHECK (Rating BETWEEN 1 AND 5)
);
GO

------------------------------------------------------------
-- 9. Trigger: only accepted requests can receive a session.
-- This checks inserted or updated session rows.
------------------------------------------------------------
CREATE TRIGGER dbo.TR_Learning_Session_Require_Accepted_Request
ON dbo.Learning_Session
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS
    (
        SELECT 1
        FROM inserted AS i
        INNER JOIN dbo.Skill_Exchange_Request AS r
            ON r.Request_ID = i.Request_ID
        WHERE r.Request_Status <> N'Accepted'
    )
    BEGIN
        THROW 50001,
              'A learning session can only be created for an accepted request.',
              1;
    END;
END;
GO

------------------------------------------------------------
-- 10. Trigger: feedback rules.
-- Feedback is allowed only when:
--   a) the session is completed; and
--   b) the feedback student is the sender or receiver of that request.
------------------------------------------------------------
CREATE TRIGGER dbo.TR_Feedback_Validate_Participant_And_Completion
ON dbo.Feedback
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS
    (
        SELECT 1
        FROM inserted AS f
        INNER JOIN dbo.Learning_Session AS ls
            ON ls.Session_ID = f.Session_ID
        INNER JOIN dbo.Skill_Exchange_Request AS r
            ON r.Request_ID = ls.Request_ID
        WHERE
            ls.Session_Status <> N'Completed'
            OR f.Student_ID NOT IN
               (r.Sender_Student_ID, r.Receiver_Student_ID)
    )
    BEGIN
        THROW 50002,
              'Feedback is allowed only from a participant after the session is completed.',
              1;
    END;
END;
GO

------------------------------------------------------------
-- 11. Optional verification: list the seven created tables.
------------------------------------------------------------
SELECT TABLE_SCHEMA, TABLE_NAME
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_TYPE = 'BASE TABLE'
  AND TABLE_SCHEMA = 'dbo'
ORDER BY TABLE_NAME;
GO
