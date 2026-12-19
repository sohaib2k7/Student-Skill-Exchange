/*
    Student Skill Exchange System
    Database: SkillExchangeDB
    File: database/indexes.sql

    Five nonclustered indexes based on actual foreign keys and query patterns.
    Each index includes an IF NOT EXISTS check so the script may be rerun.
*/

USE SkillExchangeDB;
GO

/* 1. Speeds up student searches by department and semester. */
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = N'IX_Student_Department_Semester'
      AND object_id = OBJECT_ID(N'dbo.Student')
)
BEGIN
    CREATE NONCLUSTERED INDEX IX_Student_Department_Semester
    ON dbo.Student (Department, Semester)
    INCLUDE (Full_Name, Email);
END;
GO

/* 2. Speeds up reverse lookup of students who teach a particular skill.
   The table primary key starts with Student_ID, while this index starts
   with Skill_ID, so it supports a different and useful query pattern. */
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = N'IX_StudentTeachingSkill_Skill_Student'
      AND object_id = OBJECT_ID(N'dbo.Student_Teaching_Skill')
)
BEGIN
    CREATE NONCLUSTERED INDEX IX_StudentTeachingSkill_Skill_Student
    ON dbo.Student_Teaching_Skill (Skill_ID, Student_ID)
    INCLUDE (Proficiency_Level, Added_At);
END;
GO

/* 3. Speeds up reverse lookup of students who want to learn a skill.
   The table primary key starts with Student_ID, while this index starts
   with Skill_ID for skill-popularity and matching queries. */
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = N'IX_StudentLearningSkill_Skill_Student'
      AND object_id = OBJECT_ID(N'dbo.Student_Learning_Skill')
)
BEGIN
    CREATE NONCLUSTERED INDEX IX_StudentLearningSkill_Skill_Student
    ON dbo.Student_Learning_Skill (Skill_ID, Student_ID)
    INCLUDE (Added_At);
END;
GO

/* 4. Speeds up requests sent by a student, optionally filtered by status. */
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = N'IX_Request_Sender_Status'
      AND object_id = OBJECT_ID(N'dbo.Skill_Exchange_Request')
)
BEGIN
    CREATE NONCLUSTERED INDEX IX_Request_Sender_Status
    ON dbo.Skill_Exchange_Request (Sender_Student_ID, Request_Status)
    INCLUDE (Receiver_Student_ID, Skill_ID, Requested_At, Responded_At);
END;
GO

/* 5. Speeds up requests received by a student, optionally filtered by status. */
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = N'IX_Request_Receiver_Status'
      AND object_id = OBJECT_ID(N'dbo.Skill_Exchange_Request')
)
BEGIN
    CREATE NONCLUSTERED INDEX IX_Request_Receiver_Status
    ON dbo.Skill_Exchange_Request (Receiver_Student_ID, Request_Status)
    INCLUDE (Sender_Student_ID, Skill_ID, Requested_At, Responded_At);
END;
GO
