const { sql, connectDB } = require('../../db');

function positiveInteger(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
}

function handleDatabaseError(error, res) {
  console.error('Dashboard database error:', error);
  return res.status(500).json({ error: 'A database error occurred.' });
}

async function getDashboardSummary(req, res) {
  try {
    const pool = await connectDB();
    const result = await pool.request().query(`
      SELECT
        (SELECT COUNT(*) FROM dbo.Student) AS Total_Students,
        (SELECT COUNT(*) FROM dbo.Skill) AS Total_Skills,
        (SELECT COUNT(*) FROM dbo.Skill_Exchange_Request
         WHERE Request_Status = N'Pending') AS Pending_Requests,
        (SELECT COUNT(*) FROM dbo.Skill_Exchange_Request
         WHERE Request_Status = N'Accepted') AS Accepted_Requests,
        (SELECT COUNT(*) FROM dbo.Skill_Exchange_Request
         WHERE Request_Status = N'Rejected') AS Rejected_Requests,
        (SELECT COUNT(*) FROM dbo.Learning_Session
         WHERE Session_Status = N'Completed') AS Completed_Sessions;
    `);

    return res.status(200).json({ summary: result.recordset[0] });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
}

async function getPopularLearningSkills(req, res) {
  const limit = req.query.limit === undefined ? 10 : positiveInteger(req.query.limit);

  if (!limit || limit > 100) {
    return res.status(400).json({ error: 'Limit must be a positive whole number from 1 to 100.' });
  }

  try {
    const pool = await connectDB();
    const result = await pool.request()
      .input('Limit', sql.Int, limit)
      .query(`
        SELECT TOP (@Limit)
          sk.Skill_ID,
          sk.Skill_Name,
          COUNT(ls.Student_ID) AS Total_Learners
        FROM dbo.Skill AS sk
        INNER JOIN dbo.Student_Learning_Skill AS ls
          ON ls.Skill_ID = sk.Skill_ID
        GROUP BY sk.Skill_ID, sk.Skill_Name
        ORDER BY Total_Learners DESC, sk.Skill_Name ASC;
      `);

    return res.status(200).json({
      count: result.recordset.length,
      skills: result.recordset
    });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
}

async function getMostTaughtSkills(req, res) {
  const limit = req.query.limit === undefined ? 10 : positiveInteger(req.query.limit);

  if (!limit || limit > 100) {
    return res.status(400).json({ error: 'Limit must be a positive whole number from 1 to 100.' });
  }

  try {
    const pool = await connectDB();
    const result = await pool.request()
      .input('Limit', sql.Int, limit)
      .query(`
        SELECT TOP (@Limit)
          sk.Skill_ID,
          sk.Skill_Name,
          COUNT(ts.Student_ID) AS Total_Teaching_Students
        FROM dbo.Skill AS sk
        INNER JOIN dbo.Student_Teaching_Skill AS ts
          ON ts.Skill_ID = sk.Skill_ID
        GROUP BY sk.Skill_ID, sk.Skill_Name
        ORDER BY Total_Teaching_Students DESC, sk.Skill_Name ASC;
      `);

    return res.status(200).json({
      count: result.recordset.length,
      skills: result.recordset
    });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
}

async function getRequestStatusCounts(req, res) {
  try {
    const pool = await connectDB();
    const result = await pool.request().query(`
      SELECT
        Request_Status,
        COUNT(*) AS Request_Count
      FROM dbo.Skill_Exchange_Request
      WHERE Request_Status IN (N'Pending', N'Accepted', N'Rejected')
      GROUP BY Request_Status
      ORDER BY Request_Status;
    `);

    const counts = {
      Pending: 0,
      Accepted: 0,
      Rejected: 0
    };

    for (const row of result.recordset) {
      counts[row.Request_Status] = Number(row.Request_Count);
    }

    return res.status(200).json({
      Pending: counts.Pending,
      Accepted: counts.Accepted,
      Rejected: counts.Rejected,
      rows: result.recordset
    });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
}

async function getCompletedSessionCount(req, res) {
  try {
    const pool = await connectDB();
    const result = await pool.request().query(`
      SELECT COUNT(*) AS Completed_Sessions
      FROM dbo.Learning_Session
      WHERE Session_Status = N'Completed';
    `);

    return res.status(200).json({
      Completed_Sessions: Number(result.recordset[0].Completed_Sessions)
    });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
}

async function getHighestRatedTeachers(req, res) {
  const limit = req.query.limit === undefined ? 10 : positiveInteger(req.query.limit);

  if (!limit || limit > 100) {
    return res.status(400).json({ error: 'Limit must be a positive whole number from 1 to 100.' });
  }

  try {
    const pool = await connectDB();
    const result = await pool.request()
      .input('Limit', sql.Int, limit)
      .query(`
        SELECT TOP (@Limit)
          teacher.Student_ID,
          teacher.Full_Name,
          AVG(CAST(f.Rating AS DECIMAL(5, 2))) AS Average_Rating,
          COUNT(f.Feedback_ID) AS Total_Feedback
        FROM dbo.Feedback AS f
        INNER JOIN dbo.Learning_Session AS ls
          ON ls.Session_ID = f.Session_ID
        INNER JOIN dbo.Skill_Exchange_Request AS r
          ON r.Request_ID = ls.Request_ID
        INNER JOIN dbo.Student AS teacher
          ON teacher.Student_ID = r.Receiver_Student_ID
        WHERE f.Student_ID = r.Sender_Student_ID
          AND ls.Session_Status = N'Completed'
        GROUP BY teacher.Student_ID, teacher.Full_Name
        ORDER BY Average_Rating DESC, Total_Feedback DESC, teacher.Full_Name ASC;
      `);

    return res.status(200).json({
      reportDescription:
        'Ratings submitted by the request sender about the request receiver. Feedback by the receiver is not included because the schema has no separate rated-student column.',
      count: result.recordset.length,
      students: result.recordset
    });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
}

module.exports = {
  getDashboardSummary,
  getPopularLearningSkills,
  getMostTaughtSkills,
  getRequestStatusCounts,
  getCompletedSessionCount,
  getHighestRatedTeachers
};
