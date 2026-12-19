/*
    Student Skill Exchange System
    Database: SkillExchangeDB
    File: database/views.sql

    Five useful views based on the existing approved schema.
    CREATE OR ALTER VIEW allows this script to be rerun safely.
*/

USE SkillExchangeDB;
GO

/* 1. Students and the skills they can teach */
CREATE OR ALTER VIEW dbo.vw_StudentTeachingSkills
AS
SELECT
    s.Student_ID,
    s.Full_Name,
    s.Department,
    s.Semester,
    sk.Skill_ID,
    sk.Skill_Name,
    sk.Category,
    ts.Proficiency_Level,
    ts.Added_At
FROM dbo.Student AS s
INNER JOIN dbo.Student_Teaching_Skill AS ts
    ON ts.Student_ID = s.Student_ID
INNER JOIN dbo.Skill AS sk
    ON sk.Skill_ID = ts.Skill_ID;
GO

/* 2. Students and the skills they want to learn */
CREATE OR ALTER VIEW dbo.vw_StudentLearningSkills
AS
SELECT
    s.Student_ID,
    s.Full_Name,
    s.Department,
    s.Semester,
    sk.Skill_ID,
    sk.Skill_Name,
    sk.Category,
    ls.Added_At
FROM dbo.Student AS s
INNER JOIN dbo.Student_Learning_Skill AS ls
    ON ls.Student_ID = s.Student_ID
INNER JOIN dbo.Skill AS sk
    ON sk.Skill_ID = ls.Skill_ID;
GO

/* 3. Exchange requests with readable student and skill information */
CREATE OR ALTER VIEW dbo.vw_ExchangeRequestDetails
AS
SELECT
    r.Request_ID,
    r.Sender_Student_ID,
    sender.Full_Name AS Sender_Name,
    r.Receiver_Student_ID,
    receiver.Full_Name AS Receiver_Name,
    r.Skill_ID,
    sk.Skill_Name,
    sk.Category,
    r.Request_Message,
    r.Request_Status,
    r.Requested_At,
    r.Responded_At
FROM dbo.Skill_Exchange_Request AS r
INNER JOIN dbo.Student AS sender
    ON sender.Student_ID = r.Sender_Student_ID
INNER JOIN dbo.Student AS receiver
    ON receiver.Student_ID = r.Receiver_Student_ID
INNER JOIN dbo.Skill AS sk
    ON sk.Skill_ID = r.Skill_ID;
GO

/* 4. Learning sessions with the associated exchange request participants */
CREATE OR ALTER VIEW dbo.vw_LearningSessionDetails
AS
SELECT
    ls.Session_ID,
    ls.Request_ID,
    r.Sender_Student_ID,
    sender.Full_Name AS Sender_Name,
    r.Receiver_Student_ID,
    receiver.Full_Name AS Receiver_Name,
    r.Skill_ID,
    sk.Skill_Name,
    ls.Session_Date,
    ls.Duration_Minutes,
    ls.Meeting_Mode,
    ls.Meeting_Details,
    ls.Session_Status,
    ls.Completed_At
FROM dbo.Learning_Session AS ls
INNER JOIN dbo.Skill_Exchange_Request AS r
    ON r.Request_ID = ls.Request_ID
INNER JOIN dbo.Student AS sender
    ON sender.Student_ID = r.Sender_Student_ID
INNER JOIN dbo.Student AS receiver
    ON receiver.Student_ID = r.Receiver_Student_ID
INNER JOIN dbo.Skill AS sk
    ON sk.Skill_ID = r.Skill_ID;
GO

/* 5. Feedback totals and average ratings for each learning session */
CREATE OR ALTER VIEW dbo.vw_FeedbackSummary
AS
SELECT
    ls.Session_ID,
    ls.Request_ID,
    r.Skill_ID,
    sk.Skill_Name,
    COUNT(f.Feedback_ID) AS Feedback_Count,
    AVG(CAST(f.Rating AS DECIMAL(5, 2))) AS Average_Rating,
    MIN(f.Submitted_At) AS First_Feedback_At,
    MAX(f.Submitted_At) AS Latest_Feedback_At
FROM dbo.Learning_Session AS ls
INNER JOIN dbo.Skill_Exchange_Request AS r
    ON r.Request_ID = ls.Request_ID
INNER JOIN dbo.Skill AS sk
    ON sk.Skill_ID = r.Skill_ID
LEFT JOIN dbo.Feedback AS f
    ON f.Session_ID = ls.Session_ID
GROUP BY
    ls.Session_ID,
    ls.Request_ID,
    r.Skill_ID,
    sk.Skill_Name;
GO
