const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { sql, connectDB } = require('../../db');

const studentFields = `
  Student_ID,
  Full_Name,
  Email,
  Department,
  Semester,
  Created_At
`;

function validateEmail(email) {
  return typeof email === 'string' && email.length <= 255 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validateStudentInput(body, requirePassword = true) {
  const errors = [];
  const fullName = typeof body.Full_Name === 'string' ? body.Full_Name.trim() : '';
  const email = typeof body.Email === 'string' ? body.Email.trim().toLowerCase() : '';
  const department = typeof body.Department === 'string' ? body.Department.trim() : '';
  const semester = body.Semester;

  if (fullName.length < 2 || fullName.length > 100) {
    errors.push('Full_Name must contain between 2 and 100 characters.');
  }

  if (!validateEmail(email)) {
    errors.push('Email must be a valid email address of at most 255 characters.');
  }

  if (department.length < 2 || department.length > 100) {
    errors.push('Department must contain between 2 and 100 characters.');
  }

  if (!Number.isInteger(Number(semester)) || Number(semester) < 1 || Number(semester) > 12) {
    errors.push('Semester must be a whole number between 1 and 12.');
  }

  if (requirePassword && (typeof body.Password !== 'string' || body.Password.length < 8 || body.Password.length > 72)) {
    errors.push('Password must contain between 8 and 72 characters.');
  }

  return { errors, fullName, email, department, semester: Number(semester) };
}

function validatePasswordFormat(password) {
  return typeof password === 'string' && password.length >= 8 && password.length <= 72;
}

async function verifyPbkdf2Password(password, storedHash) {
  const parts = storedHash.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2_sha256') {
    return false;
  }

  const iterations = Number(parts[1]);
  const salt = Buffer.from(parts[2], 'base64');
  const expectedKey = Buffer.from(parts[3], 'base64');

  if (!Number.isInteger(iterations) || iterations < 1 || salt.length === 0 || expectedKey.length === 0) {
    return false;
  }

  const actualKey = crypto.pbkdf2Sync(password, salt, iterations, expectedKey.length, 'sha256');
  return crypto.timingSafeEqual(actualKey, expectedKey);
}

function handleSqlError(error, res) {
  if (error.number === 2627 || error.number === 2601) {
    return res.status(409).json({ error: 'A student with this email already exists.' });
  }

  if (error.number === 547) {
    return res.status(409).json({
      error: 'This student cannot be deleted because related records exist.'
    });
  }

  console.error('Student database error:', error);
  return res.status(500).json({ error: 'A database error occurred.' });
}

async function registerStudent(req, res) {
  const validation = validateStudentInput(req.body, true);
  if (validation.errors.length > 0) {
    return res.status(400).json({ error: 'Validation failed.', details: validation.errors });
  }

  try {
    const passwordHash = await bcrypt.hash(req.body.Password, 12);
    const pool = await connectDB();

    const result = await pool.request()
      .input('Full_Name', sql.NVarChar(100), validation.fullName)
      .input('Email', sql.NVarChar(255), validation.email)
      .input('Password_Hash', sql.NVarChar(255), passwordHash)
      .input('Department', sql.NVarChar(100), validation.department)
      .input('Semester', sql.TinyInt, validation.semester)
      .query(`
        INSERT INTO dbo.Student
          (Full_Name, Email, Password_Hash, Department, Semester)
        OUTPUT
          INSERTED.Student_ID,
          INSERTED.Full_Name,
          INSERTED.Email,
          INSERTED.Department,
          INSERTED.Semester,
          INSERTED.Created_At
        VALUES
          (@Full_Name, @Email, @Password_Hash, @Department, @Semester);
      `);

    return res.status(201).json({
      message: 'Student registered successfully.',
      student: result.recordset[0]
    });
  } catch (error) {
    return handleSqlError(error, res);
  }
}

async function loginStudent(req, res) {
  const email = typeof req.body.Email === 'string' ? req.body.Email.trim().toLowerCase() : '';
  const password = req.body.Password;

  if (!validateEmail(email) || !validatePasswordFormat(password)) {
    return res.status(400).json({
      error: 'Email and Password are required, and Password must contain 8 to 72 characters.'
    });
  }

  if (!process.env.JWT_SECRET) {
    return res.status(500).json({ error: 'JWT_SECRET is not configured.' });
  }

  try {
    const pool = await connectDB();
    const result = await pool.request()
      .input('Email', sql.NVarChar(255), email)
      .query(`
        SELECT
          Student_ID,
          Full_Name,
          Email,
          Password_Hash,
          Department,
          Semester,
          Created_At
        FROM dbo.Student
        WHERE Email = @Email;
      `);

    if (result.recordset.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const student = result.recordset[0];
    let passwordMatches = false;

    if (student.Password_Hash.startsWith('$2')) {
      passwordMatches = await bcrypt.compare(password, student.Password_Hash);
    } else if (student.Password_Hash.startsWith('pbkdf2_sha256$')) {
      passwordMatches = await verifyPbkdf2Password(password, student.Password_Hash);
    }

    if (!passwordMatches) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = jwt.sign(
      { Student_ID: student.Student_ID, Email: student.Email },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '1h' }
    );

    return res.status(200).json({
      message: 'Login successful.',
      token,
      student: {
        Student_ID: student.Student_ID,
        Full_Name: student.Full_Name,
        Email: student.Email,
        Department: student.Department,
        Semester: student.Semester,
        Created_At: student.Created_At
      }
    });
  } catch (error) {
    return handleSqlError(error, res);
  }
}

async function getAllStudents(req, res) {
  try {
    const pool = await connectDB();
    const result = await pool.request().query(`
      SELECT ${studentFields}
      FROM dbo.Student
      ORDER BY Student_ID;
    `);

    return res.status(200).json({
      count: result.recordset.length,
      students: result.recordset
    });
  } catch (error) {
    return handleSqlError(error, res);
  }
}

async function getStudentById(req, res) {
  const studentId = Number(req.params.id);

  if (!Number.isInteger(studentId) || studentId < 1) {
    return res.status(400).json({ error: 'Student ID must be a positive whole number.' });
  }

  try {
    const pool = await connectDB();
    const result = await pool.request()
      .input('Student_ID', sql.Int, studentId)
      .query(`
        SELECT ${studentFields}
        FROM dbo.Student
        WHERE Student_ID = @Student_ID;
      `);

    if (result.recordset.length === 0) {
      return res.status(404).json({ error: 'Student not found.' });
    }

    return res.status(200).json({ student: result.recordset[0] });
  } catch (error) {
    return handleSqlError(error, res);
  }
}

async function updateStudent(req, res) {
  const studentId = Number(req.params.id);

  if (!Number.isInteger(studentId) || studentId < 1) {
    return res.status(400).json({ error: 'Student ID must be a positive whole number.' });
  }

  const allowedFields = ['Full_Name', 'Email', 'Department', 'Semester'];
  const providedFields = allowedFields.filter((field) => Object.prototype.hasOwnProperty.call(req.body, field));

  if (providedFields.length === 0) {
    return res.status(400).json({ error: 'Provide at least one profile field to update.' });
  }

  const validation = validateStudentInput(
    {
      Full_Name: req.body.Full_Name,
      Email: req.body.Email,
      Department: req.body.Department,
      Semester: req.body.Semester
    },
    false
  );

  const updateErrors = [];

  if (providedFields.includes('Full_Name') && (typeof req.body.Full_Name !== 'string' || req.body.Full_Name.trim().length < 2 || req.body.Full_Name.trim().length > 100)) {
    updateErrors.push('Full_Name must contain between 2 and 100 characters.');
  }

  if (providedFields.includes('Email') && !validateEmail(req.body.Email)) {
    updateErrors.push('Email must be a valid email address of at most 255 characters.');
  }

  if (providedFields.includes('Department') && (typeof req.body.Department !== 'string' || req.body.Department.trim().length < 2 || req.body.Department.trim().length > 100)) {
    updateErrors.push('Department must contain between 2 and 100 characters.');
  }

  if (providedFields.includes('Semester') && (!Number.isInteger(Number(req.body.Semester)) || Number(req.body.Semester) < 1 || Number(req.body.Semester) > 12)) {
    updateErrors.push('Semester must be a whole number between 1 and 12.');
  }

  if (updateErrors.length > 0) {
    return res.status(400).json({ error: 'Validation failed.', details: updateErrors });
  }

  try {
    const pool = await connectDB();
    const request = pool.request()
      .input('Student_ID', sql.Int, studentId);

    const setStatements = [];

    if (providedFields.includes('Full_Name')) {
      request.input('Full_Name', sql.NVarChar(100), req.body.Full_Name.trim());
      setStatements.push('Full_Name = @Full_Name');
    }

    if (providedFields.includes('Email')) {
      request.input('Email', sql.NVarChar(255), req.body.Email.trim().toLowerCase());
      setStatements.push('Email = @Email');
    }

    if (providedFields.includes('Department')) {
      request.input('Department', sql.NVarChar(100), req.body.Department.trim());
      setStatements.push('Department = @Department');
    }

    if (providedFields.includes('Semester')) {
      request.input('Semester', sql.TinyInt, Number(req.body.Semester));
      setStatements.push('Semester = @Semester');
    }

    const result = await request.query(`
      UPDATE dbo.Student
      SET ${setStatements.join(', ')}
      OUTPUT
        INSERTED.Student_ID,
        INSERTED.Full_Name,
        INSERTED.Email,
        INSERTED.Department,
        INSERTED.Semester,
        INSERTED.Created_At
      WHERE Student_ID = @Student_ID;
    `);

    if (result.recordset.length === 0) {
      return res.status(404).json({ error: 'Student not found.' });
    }

    return res.status(200).json({
      message: 'Student profile updated successfully.',
      student: result.recordset[0]
    });
  } catch (error) {
    return handleSqlError(error, res);
  }
}

async function deleteStudent(req, res) {
  const studentId = Number(req.params.id);

  if (!Number.isInteger(studentId) || studentId < 1) {
    return res.status(400).json({ error: 'Student ID must be a positive whole number.' });
  }

  try {
    const pool = await connectDB();

    const dependencyCheck = await pool.request()
      .input('Student_ID', sql.Int, studentId)
      .query(`
        SELECT
          (SELECT COUNT(*) FROM dbo.Student_Teaching_Skill WHERE Student_ID = @Student_ID) AS Teaching_Count,
          (SELECT COUNT(*) FROM dbo.Student_Learning_Skill WHERE Student_ID = @Student_ID) AS Learning_Count,
          (SELECT COUNT(*) FROM dbo.Skill_Exchange_Request WHERE Sender_Student_ID = @Student_ID OR Receiver_Student_ID = @Student_ID) AS Request_Count,
          (SELECT COUNT(*) FROM dbo.Feedback WHERE Student_ID = @Student_ID) AS Feedback_Count;
      `);

    const dependencies = dependencyCheck.recordset[0];
    const hasDependencies = Object.values(dependencies).some((count) => Number(count) > 0);

    if (hasDependencies) {
      return res.status(409).json({
        error: 'This student cannot be deleted because related records exist.'
      });
    }

    const result = await pool.request()
      .input('Student_ID', sql.Int, studentId)
      .query(`
        DELETE FROM dbo.Student
        OUTPUT DELETED.Student_ID
        WHERE Student_ID = @Student_ID;
      `);

    if (result.recordset.length === 0) {
      return res.status(404).json({ error: 'Student not found.' });
    }

    return res.status(200).json({
      message: 'Student deleted successfully.',
      Student_ID: result.recordset[0].Student_ID
    });
  } catch (error) {
    return handleSqlError(error, res);
  }
}

module.exports = {
  registerStudent,
  loginStudent,
  getAllStudents,
  getStudentById,
  updateStudent,
  deleteStudent
};
