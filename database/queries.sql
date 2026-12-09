/*
    Student Skill Exchange System
    Database Systems Semester Project
    File: database/queries.sql
    Database: SkillExchangeDB
    Platform: Microsoft SQL Server (T-SQL)

    These queries use the approved seven-table schema:
      Student
      Skill
      Student_Teaching_Skill
      Student_Learning_Skill
      Skill_Exchange_Request
      Learning_Session
      Feedback

    Run schema.sql and sample_data.sql before running these queries.
*/

USE SkillExchangeDB;
GO

/*==============================================================
  1. Display all students
==============================================================*/
SELECT *
FROM dbo.Student;
GO

/*==============================================================
  2. Display all skills
==============================================================*/
SELECT *
FROM dbo.Skill;
GO

/*==============================================================
  3. Find students from a particular department
  Change the department name in the WHERE condition as needed.
==============================================================*/
SELECT
    Student_ID,
    Full_Name,
    Department,
    Semester
FROM dbo.Student
WHERE Department = N'Computer Science';
GO

/*==============================================================
  4. Find students who teach C++
  Student_Teaching_Skill connects students with skills they teach.
==============================================================*/
SELECT
    s.Student_ID,
    s.Full_Name,
    sk.Skill_Name,
    ts.Proficiency_Level
FROM dbo.Student AS s
INNER JOIN dbo.Student_Teaching_Skill AS ts
    ON s.Student_ID = ts.Student_ID
INNER JOIN dbo.Skill AS sk
    ON ts.Skill_ID = sk.Skill_ID
WHERE sk.Skill_Name = N'C++ Programming';
GO

/*==============================================================
  5. Find students who want to learn SQL
  LIKE searches for SQL anywhere in the skill name.
==============================================================*/
SELECT
    s.Student_ID,
    s.Full_Name,
    sk.Skill_Name
FROM dbo.Student AS s
INNER JOIN dbo.Student_Learning_Skill AS ls
    ON s.Student_ID = ls.Student_ID
INNER JOIN dbo.Skill AS sk
    ON ls.Skill_ID = sk.Skill_ID
WHERE sk.Skill_Name LIKE N'%SQL%';
GO

/*==============================================================
  6. Display students with their teaching skills
  LEFT JOIN keeps students who have not added teaching skills.
==============================================================*/
SELECT
    s.Student_ID,
    s.Full_Name,
    sk.Skill_Name,
    ts.Proficiency_Level
FROM dbo.Student AS s
LEFT JOIN dbo.Student_Teaching_Skill AS ts
    ON s.Student_ID = ts.Student_ID
LEFT JOIN dbo.Skill AS sk
    ON ts.Skill_ID = sk.Skill_ID
ORDER BY s.Full_Name;
GO

/*==============================================================
  7. Display exchange requests with sender and receiver names
  Sender = learner.
  Receiver = student who teaches the requested skill.
  Student is joined twice using different aliases (a self-join).
==============================================================*/
SELECT
    r.Request_ID,
    sender.Full_Name AS Sender_Name,
    receiver.Full_Name AS Receiver_Name,
    sk.Skill_Name,
    r.Request_Status,
    r.Requested_At
FROM dbo.Skill_Exchange_Request AS r
INNER JOIN dbo.Student AS sender
    ON r.Sender_Student_ID = sender.Student_ID
INNER JOIN dbo.Student AS receiver
    ON r.Receiver_Student_ID = receiver.Student_ID
INNER JOIN dbo.Skill AS sk
    ON r.Skill_ID = sk.Skill_ID
ORDER BY r.Request_ID;
GO

/*==============================================================
  8. Count students teaching each skill
  LEFT JOIN also displays skills with zero teachers.
==============================================================*/
SELECT
    sk.Skill_Name,
    COUNT(ts.Student_ID) AS Total_Teachers
FROM dbo.Skill AS sk
LEFT JOIN dbo.Student_Teaching_Skill AS ts
    ON sk.Skill_ID = ts.Skill_ID
GROUP BY
    sk.Skill_ID,
    sk.Skill_Name
ORDER BY Total_Teachers DESC, sk.Skill_Name;
GO

/*==============================================================
  9. Find the most popular skills
  Popularity is measured by the number of students who want to
  learn each skill. The subquery finds the maximum learner count.
==============================================================*/
;WITH SkillPopularity AS
(
    SELECT
        sk.Skill_ID,
        sk.Skill_Name,
        COUNT(ls.Student_ID) AS Total_Learners
    FROM dbo.Skill AS sk
    INNER JOIN dbo.Student_Learning_Skill AS ls
        ON sk.Skill_ID = ls.Skill_ID
    GROUP BY
        sk.Skill_ID,
        sk.Skill_Name
)
SELECT
    Skill_ID,
    Skill_Name,
    Total_Learners
FROM SkillPopularity
WHERE Total_Learners =
(
    SELECT MAX(Total_Learners)
    FROM SkillPopularity
);
GO

/*==============================================================
  10. Find students teaching more than one skill
  GROUP BY creates one group per student.
  HAVING filters groups based on their skill count.
==============================================================*/
SELECT
    s.Student_ID,
    s.Full_Name,
    COUNT(ts.Skill_ID) AS Total_Skills
FROM dbo.Student AS s
INNER JOIN dbo.Student_Teaching_Skill AS ts
    ON s.Student_ID = ts.Student_ID
GROUP BY
    s.Student_ID,
    s.Full_Name
HAVING COUNT(ts.Skill_ID) > 1
ORDER BY Total_Skills DESC;
GO

/*==============================================================
  11. Calculate average ratings of students who received feedback

  SCHEMA NOTE:
  Feedback.Student_ID identifies the student who SUBMITTED feedback.
  The current schema does not have a separate "feedback about" column.

  ASSUMPTION FOR THIS QUERY:
  The learner (request sender) submits feedback about the teacher
  (request receiver). The WHERE condition includes only feedback
  submitted by the sender. If your application allows either
  participant to rate the other, add Feedback_About_Student_ID to
  the schema and use that column to identify the rated student.
==============================================================*/
SELECT
    teacher.Student_ID,
    teacher.Full_Name,
    AVG(CAST(f.Rating AS DECIMAL(5, 2))) AS Average_Rating,
    COUNT(f.Feedback_ID) AS Total_Feedback
FROM dbo.Feedback AS f
INNER JOIN dbo.Learning_Session AS ls
    ON f.Session_ID = ls.Session_ID
INNER JOIN dbo.Skill_Exchange_Request AS r
    ON ls.Request_ID = r.Request_ID
INNER JOIN dbo.Student AS teacher
    ON r.Receiver_Student_ID = teacher.Student_ID
WHERE f.Student_ID = r.Sender_Student_ID
GROUP BY
    teacher.Student_ID,
    teacher.Full_Name
ORDER BY Average_Rating DESC;
GO

/*==============================================================
  12. Find potential mutual skill exchange matches

  A match exists when:
    1. Student A wants to learn a skill that Student B teaches.
    2. Student B wants to learn a skill that Student A teaches.

  This finds potential matches based on skill preferences.
  It does not check request status or session availability.
==============================================================*/
SELECT DISTINCT
    learner.Full_Name AS Student_Who_Wants_To_Learn,
    teacher.Full_Name AS Potential_Partner,
    wantedSkill.Skill_Name AS Skill_Learner_Wants,
    offeredSkill.Skill_Name AS Skill_Partner_Wants
FROM dbo.Student_Learning_Skill AS learnerLearning
INNER JOIN dbo.Student AS learner
    ON learnerLearning.Student_ID = learner.Student_ID
INNER JOIN dbo.Skill AS wantedSkill
    ON learnerLearning.Skill_ID = wantedSkill.Skill_ID
INNER JOIN dbo.Student_Teaching_Skill AS teacherTeaching
    ON learnerLearning.Skill_ID = teacherTeaching.Skill_ID
INNER JOIN dbo.Student AS teacher
    ON teacherTeaching.Student_ID = teacher.Student_ID
INNER JOIN dbo.Student_Learning_Skill AS teacherLearning
    ON teacher.Student_ID = teacherLearning.Student_ID
INNER JOIN dbo.Student_Teaching_Skill AS learnerTeaching
    ON learner.Student_ID = learnerTeaching.Student_ID
    AND teacherLearning.Skill_ID = learnerTeaching.Skill_ID
INNER JOIN dbo.Skill AS offeredSkill
    ON teacherLearning.Skill_ID = offeredSkill.Skill_ID
WHERE learner.Student_ID <> teacher.Student_ID
ORDER BY
    learner.Full_Name,
    teacher.Full_Name;
GO
