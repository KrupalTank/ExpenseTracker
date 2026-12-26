const express = require("express");
const db = require("../db");
const authenticateToken = require("../middleware/auth");

const router = express.Router();
router.use(authenticateToken);

// 1. GET SECTIONS (?archived=true for History tab, ?month=YYYY-MM for month total)
router.get("/", async (req, res) => {
  const userId = req.user.id;
  const { month, archived } = req.query;
  const isArchived = archived === "true";

  try {
    const targetMonth = month && /^\d{4}-\d{2}$/.test(month) ? month : null;
    const params = targetMonth
      ? [userId, isArchived, targetMonth]
      : [userId, isArchived];

    const dateCondition = targetMonth
      ? `TO_CHAR(e.expense_date, 'YYYY-MM') = $3`
      : `DATE_TRUNC('month', e.expense_date) = DATE_TRUNC('month', CURRENT_DATE)`;

    const queryText = `
      SELECT
        s.id,
        s.name,
        s.gradient,
        s.is_archived,
        s.created_at,
        COALESCE(SUM(e.amount) FILTER (WHERE ${dateCondition}), 0) AS month_total,
        COUNT(e.id) FILTER (WHERE ${dateCondition})::INT AS expense_count,
        COALESCE(SUM(e.amount), 0) AS total_amount,
        COUNT(e.id)::INT AS total_count
      FROM sections s
      LEFT JOIN expenses e
        ON e.section_id = s.id
        AND e.user_id = $1
      WHERE s.user_id = $1 AND s.is_archived = $2
      GROUP BY s.id
      ORDER BY s.id ASC;
    `;

    const result = await db.query(queryText, params);
    res.json(
      result.rows.map((row) => ({
        ...row,
        month_total: parseFloat(row.month_total),
        total_amount: parseFloat(row.total_amount),
      })),
    );
  } catch (err) {
    console.error("Error fetching sections:", err);
    res.status(500).json({ message: "Failed to fetch sections." });
  }
});

// 2. CREATE A NEW SECTION
router.post("/", async (req, res) => {
  const userId = req.user.id;
  const { name, gradient } = req.body;

  if (!name || !name.trim()) {
    return res.status(400).json({ message: "Section name is required." });
  }

  try {
    const result = await db.query(
      `INSERT INTO sections (user_id, name, gradient, is_archived)
       VALUES ($1, $2, $3, FALSE)
       RETURNING id, name, gradient, is_archived, created_at`,
      [userId, name.trim(), gradient || "from-cyan-500 to-blue-600"],
    );
    res.status(201).json({
      ...result.rows[0],
      month_total: 0,
      expense_count: 0,
      total_amount: 0,
      total_count: 0,
    });
  } catch (err) {
    if (err.code === "23505") {
      return res
        .status(400)
        .json({ message: "Section with this name already exists." });
    }
    console.error("Error creating section:", err);
    res.status(500).json({ message: "Failed to create section." });
  }
});

// 3. UPDATE SECTION NAME / GRADIENT
router.put("/:id", async (req, res) => {
  const userId = req.user.id;
  const { id } = req.params;
  const { name, gradient } = req.body;

  if (!name || !name.trim()) {
    return res.status(400).json({ message: "Section name is required." });
  }

  try {
    const result = await db.query(
      `UPDATE sections
       SET name = $1, gradient = COALESCE($2, gradient)
       WHERE id = $3 AND user_id = $4
       RETURNING id, name, gradient, is_archived, created_at`,
      [name.trim(), gradient || null, id, userId],
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Section not found." });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error("Error updating section:", err);
    res.status(500).json({ message: "Failed to update section." });
  }
});

// 4. ARCHIVE OR RESTORE A SECTION
router.patch("/:id/archive", async (req, res) => {
  const userId = req.user.id;
  const { id } = req.params;
  const { is_archived } = req.body;

  try {
    const result = await db.query(
      `UPDATE sections
       SET is_archived = $1
       WHERE id = $2 AND user_id = $3
       RETURNING id, name, gradient, is_archived, created_at`,
      [Boolean(is_archived), id, userId],
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Section not found." });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error("Error updating section archive status:", err);
    res.status(500).json({ message: "Failed to update section status." });
  }
});

// 5. HARD DELETE (ONLY ALLOWED WHEN SECTION HAS 0 EXPENSES)
router.delete("/:id", async (req, res) => {
  const userId = req.user.id;
  const { id } = req.params;

  try {
    const countRes = await db.query(
      "SELECT COUNT(*)::INT AS cnt FROM expenses WHERE section_id = $1 AND user_id = $2",
      [id, userId],
    );
    if (countRes.rows[0].cnt > 0) {
      return res.status(400).json({
        message:
          "This section has expenses. Archive it instead so no records are lost.",
      });
    }

    const result = await db.query(
      "DELETE FROM sections WHERE id = $1 AND user_id = $2 RETURNING id",
      [id, userId],
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Section not found." });
    }
    res.json({ message: "Section deleted.", id });
  } catch (err) {
    console.error("Error deleting section:", err);
    res.status(500).json({ message: "Failed to delete section." });
  }
});

module.exports = router;
