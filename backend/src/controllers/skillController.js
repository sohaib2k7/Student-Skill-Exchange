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
    return res.status(400).json({ error: 'The student or skill does not exist.' });
  }

  console.error('Skill database error:', error);
  return res.status(500).json({ error: 'A database error occurred.' });
}

async function addSkill(req, res) {
  const skillName = typeof req.body.Skill_Name === 'string' ? req.body.Skill_Name.trim() : '';
  const description = req.body.Description == null
    ? null
    : typeof req.body.Description === 'string'
      ? req.body.Description.trim()
      : '';
  const category = typeof req.body.Category === 'string' ? req.body.Category.trim() : '';

  if (skillName.length < 2 || skillName.length > 100) {
    return res.status(400).json({ error: 'Skill_Name must contain between 2 and 100 characters.' });
  }

  if (category.length < 2 || category.length > 50) {
    return res.status(400).json({ error: 'Category must contain between 2 and 50 characters.' });
  }

  if (description !== null && description.length > 500) {
    return res.status(400).json({ error: 'Description cannot exceed 500 characters.' });
  }

  try {
    const pool = await connectDB();
    const result = await pool.request()
      .input('Skill_Name', sql.NVarChar(100), skillName)
      .input('Description', sql.NVarChar(500), description)
      .input('Category', sql.NVarChar(50), category)
      .query(`
        INSERT INTO dbo.Skill (Skill_Name, Description, Category)
        OUTPUT
          INSERTED.Skill_ID,
          INSERTED.Skill_Name,
          INSERTED.Description,
          INSERTED.Category
        VALUES (@Skill_Name, @Description, @Category);
      `);

    return res.status(201).json({
      message: 'Skill added successfully.',
      skill: result.recordset[0]
    });
  } catch (error) {
    if (error.number === 2627 || error.number === 2601) {
      return res.status(409).json({ error: 'A skill with this name already exists.' });
    }
    return handleDatabaseError(error, res);
  }
}

async function getAllSkills(req, res) {
  try {
    const pool = await connectDB();
    const result = await pool.request().query(`
      SELECT Skill_ID, Skill_Name, Description, Category
      FROM dbo.Skill
      ORDER BY Skill_Name;
    `);

    return res.status(200).json({
      count: result.recordset.length,
      skills: result.recordset
    });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
}

async function getSkillById(req, res) {
  const skillId = positiveInteger(req.params.id);
  if (!skillId) {
    return res.status(400).json({ error: 'Skill ID must be a positive whole number.' });
  }

  try {
    const pool = await connectDB();
    const result = await pool.request()
      .input('Skill_ID', sql.Int, skillId)
      .query(`
        SELECT Skill_ID, Skill_Name, Description, Category
        FROM dbo.Skill
        WHERE Skill_ID = @Skill_ID;
      `);

    if (result.recordset.length === 0) {
      return res.status(404).json({ error: 'Skill not found.' });
    }

    return res.status(200).json({ skill: result.recordset[0] });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
}

async function searchSkills(req, res) {
  const searchText = typeof req.query.name === 'string' ? req.query.name.trim() : '';

  if (searchText.length < 1 || searchText.length > 100) {
    return res.status(400).json({ error: 'Name query parameter is required and cannot exceed 100 characters.' });
  }

  try {
    const pool = await connectDB();
    const result = await pool.request()
      .input('SearchText', sql.NVarChar(100), `%${searchText}%`)
      .query(`
        SELECT Skill_ID, Skill_Name, Description, Category
        FROM dbo.Skill
        WHERE Skill_Name LIKE @SearchText
        ORDER BY Skill_Name;
      `);

    return res.status(200).json({
      count: result.recordset.length,
      skills: result.recordset
    });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
}

async function addTeachingSkill(req, res) {
  const studentId = positiveInteger(req.params.studentId);
  const skillId = positiveInteger(req.body.Skill_ID);
  const proficiency = typeof req.body.Proficiency_Level === 'string'
    ? req.body.Proficiency_Level.trim()
    : '';

  if (!studentId) {
    return res.status(400).json({ error: 'Student ID must be a positive whole number.' });
  }

  if (!skillId) {
    return res.status(400).json({ error: 'Skill_ID must be a positive whole number.' });
  }

  if (!['Beginner', 'Intermediate', 'Advanced'].includes(proficiency)) {
    return res.status(400).json({
      error: 'Proficiency_Level must be Beginner, Intermediate, or Advanced.'
    });
  }

  try {
    const pool = await connectDB();

    const student = await pool.request()
      .input('Student_ID', sql.Int, studentId)
      .query('SELECT 1 AS Found FROM dbo.Student WHERE Student_ID = @Student_ID;');

    if (student.recordset.length === 0) {
      return res.status(404).json({ error: 'Student not found.' });
    }

    const skill = await pool.request()
      .input('Skill_ID', sql.Int, skillId)
      .query('SELECT 1 AS Found FROM dbo.Skill WHERE Skill_ID = @Skill_ID;');

    if (skill.recordset.length === 0) {
      return res.status(404).json({ error: 'Skill not found.' });
    }

    const existing = await pool.request()
      .input('Student_ID', sql.Int, studentId)
      .input('Skill_ID', sql.Int, skillId)
      .query(`
        SELECT 1 AS Found
        FROM dbo.Student_Teaching_Skill
        WHERE Student_ID = @Student_ID AND Skill_ID = @Skill_ID;
      `);

    if (existing.recordset.length > 0) {
      return res.status(409).json({ error: 'This student already teaches this skill.' });
    }

    const result = await pool.request()
      .input('Student_ID', sql.Int, studentId)
      .input('Skill_ID', sql.Int, skillId)
      .input('Proficiency_Level', sql.NVarChar(20), proficiency)
      .query(`
        INSERT INTO dbo.Student_Teaching_Skill
          (Student_ID, Skill_ID, Proficiency_Level)
        OUTPUT
          INSERTED.Student_ID,
          INSERTED.Skill_ID,
          INSERTED.Proficiency_Level,
          INSERTED.Added_At
        VALUES (@Student_ID, @Skill_ID, @Proficiency_Level);
      `);

    return res.status(201).json({
      message: 'Teaching skill added successfully.',
      teachingSkill: result.recordset[0]
    });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
}

async function addLearningSkill(req, res) {
  const studentId = positiveInteger(req.params.studentId);
  const skillId = positiveInteger(req.body.Skill_ID);

  if (!studentId) {
    return res.status(400).json({ error: 'Student ID must be a positive whole number.' });
  }

  if (!skillId) {
    return res.status(400).json({ error: 'Skill_ID must be a positive whole number.' });
  }

  try {
    const pool = await connectDB();

    const student = await pool.request()
      .input('Student_ID', sql.Int, studentId)
      .query('SELECT 1 AS Found FROM dbo.Student WHERE Student_ID = @Student_ID;');

    if (student.recordset.length === 0) {
      return res.status(404).json({ error: 'Student not found.' });
    }

    const skill = await pool.request()
      .input('Skill_ID', sql.Int, skillId)
      .query('SELECT 1 AS Found FROM dbo.Skill WHERE Skill_ID = @Skill_ID;');

    if (skill.recordset.length === 0) {
      return res.status(404).json({ error: 'Skill not found.' });
    }

    const existing = await pool.request()
      .input('Student_ID', sql.Int, studentId)
      .input('Skill_ID', sql.Int, skillId)
      .query(`
        SELECT 1 AS Found
        FROM dbo.Student_Learning_Skill
        WHERE Student_ID = @Student_ID AND Skill_ID = @Skill_ID;
      `);

    if (existing.recordset.length > 0) {
      return res.status(409).json({ error: 'This student already wants to learn this skill.' });
    }

    const result = await pool.request()
      .input('Student_ID', sql.Int, studentId)
      .input('Skill_ID', sql.Int, skillId)
      .query(`
        INSERT INTO dbo.Student_Learning_Skill (Student_ID, Skill_ID)
        OUTPUT
          INSERTED.Student_ID,
          INSERTED.Skill_ID,
          INSERTED.Added_At
        VALUES (@Student_ID, @Skill_ID);
      `);

    return res.status(201).json({
      message: 'Learning skill added successfully.',
      learningSkill: result.recordset[0]
    });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
}

async function getTeachingSkills(req, res) {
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
          ts.Skill_ID,
          s.Skill_Name,
          s.Description,
          s.Category,
          ts.Proficiency_Level,
          ts.Added_At
        FROM dbo.Student_Teaching_Skill AS ts
        INNER JOIN dbo.Skill AS s ON s.Skill_ID = ts.Skill_ID
        WHERE ts.Student_ID = @Student_ID
        ORDER BY s.Skill_Name;
      `);

    return res.status(200).json({
      Student_ID: studentId,
      count: result.recordset.length,
      teachingSkills: result.recordset
    });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
}

async function getLearningSkills(req, res) {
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
          ls.Skill_ID,
          s.Skill_Name,
          s.Description,
          s.Category,
          ls.Added_At
        FROM dbo.Student_Learning_Skill AS ls
        INNER JOIN dbo.Skill AS s ON s.Skill_ID = ls.Skill_ID
        WHERE ls.Student_ID = @Student_ID
        ORDER BY s.Skill_Name;
      `);

    return res.status(200).json({
      Student_ID: studentId,
      count: result.recordset.length,
      learningSkills: result.recordset
    });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
}

async function removeTeachingSkill(req, res) {
  const studentId = positiveInteger(req.params.studentId);
  const skillId = positiveInteger(req.params.skillId);

  if (!studentId || !skillId) {
    return res.status(400).json({ error: 'Student ID and Skill ID must be positive whole numbers.' });
  }

  try {
    const pool = await connectDB();
    const result = await pool.request()
      .input('Student_ID', sql.Int, studentId)
      .input('Skill_ID', sql.Int, skillId)
      .query(`
        DELETE FROM dbo.Student_Teaching_Skill
        OUTPUT DELETED.Student_ID, DELETED.Skill_ID
        WHERE Student_ID = @Student_ID AND Skill_ID = @Skill_ID;
      `);

    if (result.recordset.length === 0) {
      return res.status(404).json({ error: 'Teaching skill entry not found.' });
    }

    return res.status(200).json({
      message: 'Teaching skill removed successfully.',
      Student_ID: studentId,
      Skill_ID: skillId
    });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
}

async function removeLearningSkill(req, res) {
  const studentId = positiveInteger(req.params.studentId);
  const skillId = positiveInteger(req.params.skillId);

  if (!studentId || !skillId) {
    return res.status(400).json({ error: 'Student ID and Skill ID must be positive whole numbers.' });
  }

  try {
    const pool = await connectDB();
    const result = await pool.request()
      .input('Student_ID', sql.Int, studentId)
      .input('Skill_ID', sql.Int, skillId)
      .query(`
        DELETE FROM dbo.Student_Learning_Skill
        OUTPUT DELETED.Student_ID, DELETED.Skill_ID
        WHERE Student_ID = @Student_ID AND Skill_ID = @Skill_ID;
      `);

    if (result.recordset.length === 0) {
      return res.status(404).json({ error: 'Learning skill entry not found.' });
    }

    return res.status(200).json({
      message: 'Learning skill removed successfully.',
      Student_ID: studentId,
      Skill_ID: skillId
    });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
}

module.exports = {
  addSkill,
  getAllSkills,
  getSkillById,
  searchSkills,
  addTeachingSkill,
  addLearningSkill,
  getTeachingSkills,
  getLearningSkills,
  removeTeachingSkill,
  removeLearningSkill
};
