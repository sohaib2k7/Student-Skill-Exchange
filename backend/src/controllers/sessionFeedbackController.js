const { sql, connectDB } = require('../../db');

function positiveInteger(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
}

function handleDatabaseError(error, res) {
  if (error.number === 2627 || error.number === 2601) {
    return res.status(409).json({ error: 'A duplicate record already exists.' });
  }

  if (error.number === 547) {
    return res.status(400).json({ error: 'The student, request, or session does not exist.' });
  }

  if (error.number === 50001) {
    return res.status(400).json({ error: 'A session can only be scheduled for an accepted request.' });
  }

  if (error.number === 50002) {
    return res.status(400).json({
      error: 'Feedback is allowed only by a participant after the session is completed.'
    });
  }

  console.error('Session or feedback database error:', error);
  return res.status(500).json({ error: 'A database error occurred.' });
}

async function scheduleSession(req, res) {
  const requestId = positiveInteger(req.body.Request_ID);
  const duration = positiveInteger(req.body.Duration_Minutes);
  const mode = typeof req.body.Meeting_Mode === 'string' ? req.body.Meeting_Mode.trim() : '';
  const details = req.body.Meeting_Details == null
    ? null
    : typeof req.body.Meeting_Details === 'string'
      ? req.body.Meeting_Details.trim()
      : '';
  const sessionDate = new Date(req.body.Session_Date);

  if (!requestId) {
    return res.status(400).json({ error: 'Request_ID must be a positive whole number.' });
  }

  if (!req.body.Session_Date || Number.isNaN(sessionDate.getTime())) {
    return res.status(400).json({ error: 'Session_Date must be a valid date and time.' });
  }

  if (!duration) {
    return res.status(400).json({ error: 'Duration_Minutes must be a positive whole number.' });
  }

  if (!['Online', 'In-Person'].includes(mode)) {
    return res.status(400).json({ error: 'Meeting_Mode must be Online or In-Person.' });
  }

  if (details !== null && details.length > 500) {
    return res.status(400).json({ error: 'Meeting_Details cannot exceed 500 characters.' });
  }

  const pool = await connectDB();
  const transaction = new sql.Transaction(pool);

  try {
    await transaction.begin();

    const requestResult = await transaction.request()
      .input('Request_ID', sql.Int, requestId)
      .query(`
        SELECT Request_ID, Request_Status
        FROM dbo.Skill_Exchange_Request
        WHERE Request_ID = @Request_ID;
      `);

    if (requestResult.recordset.length === 0) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Exchange request not found.' });
    }

    if (requestResult.recordset[0].Request_Status !== 'Accepted') {
      await transaction.rollback();
      return res.status(400).json({
        error: 'A learning session can only be scheduled for an accepted request.',
        Request_Status: requestResult.recordset[0].Request_Status
      });
    }

    const existingSession = await transaction.request()
      .input('Request_ID', sql.Int, requestId)
      .query(`
        SELECT Session_ID
        FROM dbo.Learning_Session
        WHERE Request_ID = @Request_ID;
      `);

    if (existingSession.recordset.length > 0) {
      await transaction.rollback();
      return res.status(409).json({ error: 'This exchange request already has a learning session.' });
    }

    await transaction.request()
      .input('Request_ID', sql.Int, requestId)
      .input('Session_Date', sql.DateTime2, sessionDate)
      .input('Duration_Minutes', sql.Int, duration)
      .input('Meeting_Mode', sql.NVarChar(20), mode)
      .input('Meeting_Details', sql.NVarChar(500), details)
      .query(`
        INSERT INTO dbo.Learning_Session
          (Request_ID, Session_Date, Duration_Minutes, Meeting_Mode,
           Meeting_Details, Session_Status)
        VALUES
          (@Request_ID, @Session_Date, @Duration_Minutes, @Meeting_Mode,
           @Meeting_Details, N'Scheduled');
      `);

    const result = await transaction.request()
      .input('Request_ID', sql.Int, requestId)
      .query(`
        SELECT
          Session_ID, Request_ID, Session_Date, Duration_Minutes,
          Meeting_Mode, Meeting_Details, Session_Status, Completed_At
        FROM dbo.Learning_Session
        WHERE Request_ID = @Request_ID;
      `);

    await transaction.commit();

    return res.status(201).json({
      message: 'Learning session scheduled successfully.',
      session: result.recordset[0]
    });
  } catch (error) {
    try {
      await transaction.rollback();
    } catch (rollbackError) {
      console.error('Session scheduling rollback failed:', rollbackError);
    }
    return handleDatabaseError(error, res);
  }
}

async function getStudentSessions(req, res) {
  const studentId = positiveInteger(req.params.studentId);
  if (!studentId) {
    return res.status(400).json({ error: 'Student ID must be a positive whole number.' });
  }

  try {
    const pool = await connectDB();

    const student = await pool.request()
      .input('Student_ID', sql.Int, studentId)
      .query('SELECT 1 AS Found FROM dbo.Student WHERE Student_ID = @Student_ID;');

    if (student.recordset.length === 0) {
      return res.status(404).json({ error: 'Student not found.' });
    }

    const result = await pool.request()
      .input('Student_ID', sql.Int, studentId)
      .query(`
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
          ON sk.Skill_ID = r.Skill_ID
        WHERE r.Sender_Student_ID = @Student_ID
           OR r.Receiver_Student_ID = @Student_ID
        ORDER BY ls.Session_Date DESC;
      `);

    return res.status(200).json({
      Student_ID: studentId,
      count: result.recordset.length,
      sessions: result.recordset
    });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
}

async function getSessionById(req, res) {
  const sessionId = positiveInteger(req.params.sessionId);
  if (!sessionId) {
    return res.status(400).json({ error: 'Session ID must be a positive whole number.' });
  }

  try {
    const pool = await connectDB();
    const result = await pool.request()
      .input('Session_ID', sql.Int, sessionId)
      .query(`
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
          ON sk.Skill_ID = r.Skill_ID
        WHERE ls.Session_ID = @Session_ID;
      `);

    if (result.recordset.length === 0) {
      return res.status(404).json({ error: 'Learning session not found.' });
    }

    return res.status(200).json({ session: result.recordset[0] });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
}

async function updateSessionStatus(req, res) {
  const sessionId = positiveInteger(req.params.sessionId);
  const newStatus = typeof req.body.Session_Status === 'string'
    ? req.body.Session_Status.trim()
    : '';

  if (!sessionId) {
    return res.status(400).json({ error: 'Session ID must be a positive whole number.' });
  }

  if (!['Scheduled', 'Completed', 'Cancelled'].includes(newStatus)) {
    return res.status(400).json({
      error: 'Session_Status must be Scheduled, Completed, or Cancelled.'
    });
  }

  const pool = await connectDB();
  const transaction = new sql.Transaction(pool);

  try {
    await transaction.begin();

    const existing = await transaction.request()
      .input('Session_ID', sql.Int, sessionId)
      .query(`
        SELECT Session_ID, Session_Status
        FROM dbo.Learning_Session
        WHERE Session_ID = @Session_ID;
      `);

    if (existing.recordset.length === 0) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Learning session not found.' });
    }

    const currentStatus = existing.recordset[0].Session_Status;

    if (currentStatus === 'Completed' || currentStatus === 'Cancelled') {
      await transaction.rollback();
      return res.status(409).json({
        error: 'A completed or cancelled session cannot change status.',
        currentStatus
      });
    }

    await transaction.request()
      .input('Session_ID', sql.Int, sessionId)
      .input('Session_Status', sql.NVarChar(20), newStatus)
      .query(`
        UPDATE dbo.Learning_Session
        SET
          Session_Status = @Session_Status,
          Completed_At = CASE
            WHEN @Session_Status = N'Completed' THEN SYSDATETIME()
            ELSE NULL
          END
        WHERE Session_ID = @Session_ID;
      `);

    const result = await transaction.request()
      .input('Session_ID', sql.Int, sessionId)
      .query(`
        SELECT
          Session_ID, Request_ID, Session_Status, Completed_At
        FROM dbo.Learning_Session
        WHERE Session_ID = @Session_ID;
      `);

    await transaction.commit();

    return res.status(200).json({
      message: `Learning session marked ${newStatus.toLowerCase()} successfully.`,
      session: result.recordset[0]
    });
  } catch (error) {
    try {
      await transaction.rollback();
    } catch (rollbackError) {
      console.error('Session status rollback failed:', rollbackError);
    }
    return handleDatabaseError(error, res);
  }
}

async function submitFeedback(req, res) {
  const sessionId = positiveInteger(req.params.sessionId);
  const studentId = positiveInteger(req.body.Student_ID);
  const rating = positiveInteger(req.body.Rating);
  const comment = req.body.Comment == null
    ? null
    : typeof req.body.Comment === 'string'
      ? req.body.Comment.trim()
      : '';

  if (!sessionId) {
    return res.status(400).json({ error: 'Session ID must be a positive whole number.' });
  }

  if (!studentId) {
    return res.status(400).json({ error: 'Student_ID must be a positive whole number.' });
  }

  if (!rating || rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'Rating must be a whole number from 1 to 5.' });
  }

  if (comment !== null && comment.length > 500) {
    return res.status(400).json({ error: 'Comment cannot exceed 500 characters.' });
  }

  const pool = await connectDB();
  const transaction = new sql.Transaction(pool);

  try {
    await transaction.begin();

    const session = await transaction.request()
      .input('Session_ID', sql.Int, sessionId)
      .query(`
        SELECT
          ls.Session_ID,
          ls.Session_Status,
          r.Sender_Student_ID,
          r.Receiver_Student_ID
        FROM dbo.Learning_Session AS ls
        INNER JOIN dbo.Skill_Exchange_Request AS r
          ON r.Request_ID = ls.Request_ID
        WHERE ls.Session_ID = @Session_ID;
      `);

    if (session.recordset.length === 0) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Learning session not found.' });
    }

    const sessionInfo = session.recordset[0];

    if (sessionInfo.Session_Status !== 'Completed') {
      await transaction.rollback();
      return res.status(400).json({ error: 'Feedback can only be submitted after the session is completed.' });
    }

    if (studentId !== sessionInfo.Sender_Student_ID && studentId !== sessionInfo.Receiver_Student_ID) {
      await transaction.rollback();
      return res.status(400).json({ error: 'Only a session participant can submit feedback.' });
    }

    const existing = await transaction.request()
      .input('Session_ID', sql.Int, sessionId)
      .input('Student_ID', sql.Int, studentId)
      .query(`
        SELECT 1 AS Found
        FROM dbo.Feedback
        WHERE Session_ID = @Session_ID AND Student_ID = @Student_ID;
      `);

    if (existing.recordset.length > 0) {
      await transaction.rollback();
      return res.status(409).json({ error: 'This student has already submitted feedback for this session.' });
    }

    await transaction.request()
      .input('Session_ID', sql.Int, sessionId)
      .input('Student_ID', sql.Int, studentId)
      .input('Rating', sql.TinyInt, rating)
      .input('Comment', sql.NVarChar(500), comment)
      .query(`
        INSERT INTO dbo.Feedback (Session_ID, Student_ID, Rating, Comment)
        VALUES (@Session_ID, @Student_ID, @Rating, @Comment);
      `);

    const result = await transaction.request()
      .input('Session_ID', sql.Int, sessionId)
      .input('Student_ID', sql.Int, studentId)
      .query(`
        SELECT
          Feedback_ID, Session_ID, Student_ID, Rating, Comment, Submitted_At
        FROM dbo.Feedback
        WHERE Session_ID = @Session_ID AND Student_ID = @Student_ID;
      `);

    await transaction.commit();

    return res.status(201).json({
      message: 'Feedback submitted successfully.',
      feedback: result.recordset[0]
    });
  } catch (error) {
    try {
      await transaction.rollback();
    } catch (rollbackError) {
      console.error('Feedback submission rollback failed:', rollbackError);
    }
    return handleDatabaseError(error, res);
  }
}

async function getStudentFeedback(req, res) {
  const studentId = positiveInteger(req.params.studentId);
  if (!studentId) {
    return res.status(400).json({ error: 'Student ID must be a positive whole number.' });
  }

  try {
    const pool = await connectDB();

    const student = await pool.request()
      .input('Student_ID', sql.Int, studentId)
      .query('SELECT 1 AS Found FROM dbo.Student WHERE Student_ID = @Student_ID;');

    if (student.recordset.length === 0) {
      return res.status(404).json({ error: 'Student not found.' });
    }

    const result = await pool.request()
      .input('Student_ID', sql.Int, studentId)
      .query(`
        SELECT
          f.Feedback_ID,
          f.Session_ID,
          f.Student_ID,
          s.Full_Name AS Student_Name,
          f.Rating,
          f.Comment,
          f.Submitted_At
        FROM dbo.Feedback AS f
        INNER JOIN dbo.Student AS s
          ON s.Student_ID = f.Student_ID
        WHERE f.Student_ID = @Student_ID
        ORDER BY f.Submitted_At DESC;
      `);

    return res.status(200).json({
      Student_ID: studentId,
      count: result.recordset.length,
      feedback: result.recordset
    });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
}

async function getSessionFeedback(req, res) {
  const sessionId = positiveInteger(req.params.sessionId);
  if (!sessionId) {
    return res.status(400).json({ error: 'Session ID must be a positive whole number.' });
  }

  try {
    const pool = await connectDB();

    const session = await pool.request()
      .input('Session_ID', sql.Int, sessionId)
      .query('SELECT 1 AS Found FROM dbo.Learning_Session WHERE Session_ID = @Session_ID;');

    if (session.recordset.length === 0) {
      return res.status(404).json({ error: 'Learning session not found.' });
    }

    const result = await pool.request()
      .input('Session_ID', sql.Int, sessionId)
      .query(`
        SELECT
          f.Feedback_ID,
          f.Session_ID,
          f.Student_ID,
          s.Full_Name AS Student_Name,
          f.Rating,
          f.Comment,
          f.Submitted_At
        FROM dbo.Feedback AS f
        INNER JOIN dbo.Student AS s
          ON s.Student_ID = f.Student_ID
        WHERE f.Session_ID = @Session_ID
        ORDER BY f.Submitted_At DESC;
      `);

    return res.status(200).json({
      Session_ID: sessionId,
      count: result.recordset.length,
      feedback: result.recordset
    });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
}

module.exports = {
  scheduleSession,
  getStudentSessions,
  getSessionById,
  updateSessionStatus,
  submitFeedback,
  getStudentFeedback,
  getSessionFeedback
};
