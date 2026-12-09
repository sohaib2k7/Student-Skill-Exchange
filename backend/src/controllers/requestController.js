const { sql, connectDB } = require('../../db');

function positiveInteger(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
}

function handleDatabaseError(error, res) {
  if (error.number === 2627 || error.number === 2601) {
    return res.status(409).json({ error: 'A duplicate request already exists.' });
  }

  if (error.number === 547) {
    return res.status(400).json({ error: 'The student or skill does not exist.' });
  }

  console.error('Request database error:', error);
  return res.status(500).json({ error: 'A database error occurred.' });
}

async function findMatches(req, res) {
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
        SELECT DISTINCT
          ls.Skill_ID,
          sk.Skill_Name,
          sk.Category,
          teacher.Student_ID AS Teacher_Student_ID,
          teacher.Full_Name AS Teacher_Name,
          teacher.Department AS Teacher_Department,
          ts.Proficiency_Level
        FROM dbo.Student_Learning_Skill AS ls
        INNER JOIN dbo.Skill AS sk
          ON sk.Skill_ID = ls.Skill_ID
        INNER JOIN dbo.Student_Teaching_Skill AS ts
          ON ts.Skill_ID = ls.Skill_ID
        INNER JOIN dbo.Student AS teacher
          ON teacher.Student_ID = ts.Student_ID
        WHERE ls.Student_ID = @Student_ID
          AND ts.Student_ID <> @Student_ID
        ORDER BY sk.Skill_Name, teacher.Full_Name;
      `);

    return res.status(200).json({
      Student_ID: studentId,
      count: result.recordset.length,
      matches: result.recordset
    });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
}

async function sendRequest(req, res) {
  const senderId = positiveInteger(req.params.studentId);
  const receiverId = positiveInteger(req.body.Receiver_Student_ID);
  const skillId = positiveInteger(req.body.Skill_ID);
  const message = req.body.Request_Message == null
    ? null
    : typeof req.body.Request_Message === 'string'
      ? req.body.Request_Message.trim()
      : '';

  if (!senderId) {
    return res.status(400).json({ error: 'Sender Student ID must be a positive whole number.' });
  }

  if (!receiverId) {
    return res.status(400).json({ error: 'Receiver_Student_ID must be a positive whole number.' });
  }

  if (!skillId) {
    return res.status(400).json({ error: 'Skill_ID must be a positive whole number.' });
  }

  if (senderId === receiverId) {
    return res.status(400).json({ error: 'A student cannot send an exchange request to themselves.' });
  }

  if (message !== null && message.length > 500) {
    return res.status(400).json({ error: 'Request_Message cannot exceed 500 characters.' });
  }

  const pool = await connectDB();
  const transaction = new sql.Transaction(pool);

  try {
    await transaction.begin();

    const senderCheck = await transaction.request()
      .input('Sender_Student_ID', sql.Int, senderId)
      .query('SELECT 1 AS Found FROM dbo.Student WHERE Student_ID = @Sender_Student_ID;');

    if (senderCheck.recordset.length === 0) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Sender student not found.' });
    }

    const receiverCheck = await transaction.request()
      .input('Receiver_Student_ID', sql.Int, receiverId)
      .query('SELECT 1 AS Found FROM dbo.Student WHERE Student_ID = @Receiver_Student_ID;');

    if (receiverCheck.recordset.length === 0) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Receiver student not found.' });
    }

    const skillCheck = await transaction.request()
      .input('Skill_ID', sql.Int, skillId)
      .query('SELECT 1 AS Found FROM dbo.Skill WHERE Skill_ID = @Skill_ID;');

    if (skillCheck.recordset.length === 0) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Skill not found.' });
    }

    const wantsSkill = await transaction.request()
      .input('Sender_Student_ID', sql.Int, senderId)
      .input('Skill_ID', sql.Int, skillId)
      .query(`
        SELECT 1 AS Found
        FROM dbo.Student_Learning_Skill
        WHERE Student_ID = @Sender_Student_ID AND Skill_ID = @Skill_ID;
      `);

    if (wantsSkill.recordset.length === 0) {
      await transaction.rollback();
      return res.status(400).json({
        error: 'The sender has not added this skill to their learning skills.'
      });
    }

    const canTeach = await transaction.request()
      .input('Receiver_Student_ID', sql.Int, receiverId)
      .input('Skill_ID', sql.Int, skillId)
      .query(`
        SELECT 1 AS Found
        FROM dbo.Student_Teaching_Skill
        WHERE Student_ID = @Receiver_Student_ID AND Skill_ID = @Skill_ID;
      `);

    if (canTeach.recordset.length === 0) {
      await transaction.rollback();
      return res.status(400).json({
        error: 'The receiver does not teach this skill.'
      });
    }

    const duplicate = await transaction.request()
      .input('Sender_Student_ID', sql.Int, senderId)
      .input('Receiver_Student_ID', sql.Int, receiverId)
      .input('Skill_ID', sql.Int, skillId)
      .query(`
        SELECT 1 AS Found
        FROM dbo.Skill_Exchange_Request
        WHERE Sender_Student_ID = @Sender_Student_ID
          AND Receiver_Student_ID = @Receiver_Student_ID
          AND Skill_ID = @Skill_ID
          AND Request_Status IN (N'Pending', N'Accepted');
      `);

    if (duplicate.recordset.length > 0) {
      await transaction.rollback();
      return res.status(409).json({
        error: 'There is already a pending or accepted request for this sender, receiver, and skill.'
      });
    }

    const result = await transaction.request()
      .input('Sender_Student_ID', sql.Int, senderId)
      .input('Receiver_Student_ID', sql.Int, receiverId)
      .input('Skill_ID', sql.Int, skillId)
      .input('Request_Message', sql.NVarChar(500), message)
      .query(`
        INSERT INTO dbo.Skill_Exchange_Request
          (Sender_Student_ID, Receiver_Student_ID, Skill_ID, Request_Message, Request_Status)
        OUTPUT
          INSERTED.Request_ID,
          INSERTED.Sender_Student_ID,
          INSERTED.Receiver_Student_ID,
          INSERTED.Skill_ID,
          INSERTED.Request_Message,
          INSERTED.Request_Status,
          INSERTED.Requested_At,
          INSERTED.Responded_At
        VALUES
          (@Sender_Student_ID, @Receiver_Student_ID, @Skill_ID, @Request_Message, N'Pending');
      `);

    await transaction.commit();

    return res.status(201).json({
      message: 'Exchange request sent successfully.',
      request: result.recordset[0]
    });
  } catch (error) {
    try {
      await transaction.rollback();
    } catch (rollbackError) {
      console.error('Request transaction rollback failed:', rollbackError);
    }
    return handleDatabaseError(error, res);
  }
}

async function getReceivedRequests(req, res) {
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
          r.Request_ID,
          r.Sender_Student_ID,
          sender.Full_Name AS Sender_Name,
          r.Receiver_Student_ID,
          receiver.Full_Name AS Receiver_Name,
          r.Skill_ID,
          sk.Skill_Name,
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
          ON sk.Skill_ID = r.Skill_ID
        WHERE r.Receiver_Student_ID = @Student_ID
        ORDER BY r.Requested_At DESC;
      `);

    return res.status(200).json({
      Student_ID: studentId,
      count: result.recordset.length,
      requests: result.recordset
    });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
}

async function getSentRequests(req, res) {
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
          r.Request_ID,
          r.Sender_Student_ID,
          sender.Full_Name AS Sender_Name,
          r.Receiver_Student_ID,
          receiver.Full_Name AS Receiver_Name,
          r.Skill_ID,
          sk.Skill_Name,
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
          ON sk.Skill_ID = r.Skill_ID
        WHERE r.Sender_Student_ID = @Student_ID
        ORDER BY r.Requested_At DESC;
      `);

    return res.status(200).json({
      Student_ID: studentId,
      count: result.recordset.length,
      requests: result.recordset
    });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
}

async function getRequestById(req, res) {
  const requestId = positiveInteger(req.params.requestId);
  if (!requestId) {
    return res.status(400).json({ error: 'Request ID must be a positive whole number.' });
  }

  try {
    const pool = await connectDB();
    const result = await pool.request()
      .input('Request_ID', sql.Int, requestId)
      .query(`
        SELECT
          r.Request_ID,
          r.Sender_Student_ID,
          sender.Full_Name AS Sender_Name,
          r.Receiver_Student_ID,
          receiver.Full_Name AS Receiver_Name,
          r.Skill_ID,
          sk.Skill_Name,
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
          ON sk.Skill_ID = r.Skill_ID
        WHERE r.Request_ID = @Request_ID;
      `);

    if (result.recordset.length === 0) {
      return res.status(404).json({ error: 'Exchange request not found.' });
    }

    return res.status(200).json({ request: result.recordset[0] });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
}

async function updateRequestStatus(req, res, newStatus) {
  const requestId = positiveInteger(req.params.requestId);
  if (!requestId) {
    return res.status(400).json({ error: 'Request ID must be a positive whole number.' });
  }

  const pool = await connectDB();
  const transaction = new sql.Transaction(pool);

  try {
    await transaction.begin();

    const existing = await transaction.request()
      .input('Request_ID', sql.Int, requestId)
      .query(`
        SELECT Request_ID, Request_Status
        FROM dbo.Skill_Exchange_Request
        WHERE Request_ID = @Request_ID;
      `);

    if (existing.recordset.length === 0) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Exchange request not found.' });
    }

    const currentStatus = existing.recordset[0].Request_Status;

    if (currentStatus !== 'Pending') {
      await transaction.rollback();
      const action = newStatus === 'Accepted' ? 'accepted' : 'rejected';
      return res.status(409).json({
        error: `Only pending requests can be ${action}.`,
        currentStatus
      });
    }

    const result = await transaction.request()
      .input('Request_ID', sql.Int, requestId)
      .input('Request_Status', sql.NVarChar(20), newStatus)
      .query(`
        UPDATE dbo.Skill_Exchange_Request
        SET
          Request_Status = @Request_Status,
          Responded_At = SYSDATETIME()
        OUTPUT
          INSERTED.Request_ID,
          INSERTED.Sender_Student_ID,
          INSERTED.Receiver_Student_ID,
          INSERTED.Skill_ID,
          INSERTED.Request_Status,
          INSERTED.Requested_At,
          INSERTED.Responded_At
        WHERE Request_ID = @Request_ID;
      `);

    await transaction.commit();

    return res.status(200).json({
      message: newStatus === 'Accepted'
        ? 'Exchange request accepted successfully.'
        : 'Exchange request rejected successfully.',
      request: result.recordset[0]
    });
  } catch (error) {
    try {
      await transaction.rollback();
    } catch (rollbackError) {
      console.error('Request transaction rollback failed:', rollbackError);
    }
    return handleDatabaseError(error, res);
  }
}

async function acceptRequest(req, res) {
  return updateRequestStatus(req, res, 'Accepted');
}

async function rejectRequest(req, res) {
  return updateRequestStatus(req, res, 'Rejected');
}

module.exports = {
  findMatches,
  sendRequest,
  getReceivedRequests,
  getSentRequests,
  getRequestById,
  acceptRequest,
  rejectRequest
};
