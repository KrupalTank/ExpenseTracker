const express = require("express");
const db = require("../db");
const authenticateToken = require("../middleware/auth");

const router = express.Router();
router.use(authenticateToken);

// 1. GET CURRENT BALANCE, MONTH, AND YEAR SUMMARY
router.get("/summary", async (req, res) => {
  const userId = req.user.id;

  try {
    const userQuery = `
      SELECT COALESCE(current_balance, 0.00) AS current_balance
      FROM users
      WHERE id = $1;
    `;

    const monthQuery = `
      SELECT COALESCE(SUM(amount), 0) AS month_total
      FROM expenses
      WHERE user_id = $1 
        AND DATE_TRUNC('month', expense_date) = DATE_TRUNC('month', CURRENT_DATE);
    `;

    const yearQuery = `
      SELECT COALESCE(SUM(amount), 0) AS year_total
      FROM expenses
      WHERE user_id = $1 
        AND DATE_TRUNC('year', expense_date) = DATE_TRUNC('year', CURRENT_DATE);
    `;

    const [userResult, monthResult, yearResult] = await Promise.all([
      db.query(userQuery, [userId]),
      db.query(monthQuery, [userId]),
      db.query(yearQuery, [userId]),
    ]);

    res.json({
      currentBalance: parseFloat(userResult.rows[0]?.current_balance || 0),
      monthTotal: parseFloat(monthResult.rows[0].month_total),
      yearTotal: parseFloat(yearResult.rows[0].year_total),
    });
  } catch (err) {
    console.error("Error fetching summary:", err);
    res.status(500).json({ message: "Failed to fetch summary." });
  }
});

// 2. GET FREQUENTLY USED TITLE SUGGESTIONS & THEIR CATEGORIES
router.get("/suggestions", async (req, res) => {
  const userId = req.user.id;

  try {
    const queryText = `
      SELECT title, category, COUNT(*) as usage_count
      FROM expenses
      WHERE user_id = $1
      GROUP BY title, category
      ORDER BY usage_count DESC, MAX(created_at) DESC
      LIMIT 15;
    `;
    const result = await db.query(queryText, [userId]);
    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching suggestions:", err);
    res.status(500).json({ message: "Failed to fetch suggestions." });
  }
});

// 3. GET CURRENT MONTH EXPENSES
router.get("/current-month", async (req, res) => {
  const userId = req.user.id;
  const { sectionId } = req.query;

  try {
    const params = [userId];
    let filter = "";
    if (sectionId) {
      params.push(parseInt(sectionId, 10));
      filter = ` AND e.section_id = $${params.length}`;
    }

    const queryText = `
      SELECT
        e.id, e.user_id, e.section_id, s.name AS section_name, s.gradient AS section_gradient,
        e.title, e.amount, e.category, e.expense_date::TEXT AS expense_date, e.created_at
      FROM expenses e
      LEFT JOIN sections s ON e.section_id = s.id
      WHERE e.user_id = $1
        AND DATE_TRUNC('month', e.expense_date) = DATE_TRUNC('month', CURRENT_DATE)
        ${filter}
      ORDER BY e.expense_date DESC, e.id DESC;
    `;
    const result = await db.query(queryText, params);
    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching current month expenses:", err);
    res
      .status(500)
      .json({ message: "Failed to fetch current month expenses." });
  }
});

// 4. CREATE EXPENSE (Subtracts from current_balance)
router.post("/", async (req, res) => {
  const userId = req.user.id;
  const { title, amount, category, expense_date, section_id } = req.body;

  if (!title || !amount) {
    return res.status(400).json({ message: "Title and amount are required." });
  }

  try {
    const dateToInsert =
      expense_date && expense_date.trim() !== ""
        ? expense_date
        : new Date().toLocaleDateString("en-CA");

    const numericAmount = parseFloat(amount);
    const sectionIdVal = section_id ? parseInt(section_id, 10) : null;

    const queryText = `
      INSERT INTO expenses (user_id, title, amount, category, expense_date, section_id)
      VALUES ($1, $2, $3, $4, $5::DATE, $6)
      RETURNING *, expense_date::TEXT AS expense_date;
    `;
    const values = [
      userId,
      title.trim(),
      numericAmount,
      category || "General",
      dateToInsert,
      sectionIdVal,
    ];
    const result = await db.query(queryText, values);

    await db.query(
      "UPDATE users SET current_balance = COALESCE(current_balance, 0) - $1 WHERE id = $2",
      [numericAmount, userId],
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error("Error creating expense:", err);
    res.status(500).json({ message: "Failed to create expense." });
  }
});

// 5. GET EXPENSES BY DATE RANGE
router.get("/range", async (req, res) => {
  const userId = req.user.id;
  const { startDate, endDate, sectionId } = req.query;

  if (!startDate || !endDate) {
    return res
      .status(400)
      .json({ message: "startDate and endDate parameters are required." });
  }

  try {
    const params = [userId, startDate, endDate];
    let filter = "";
    if (sectionId && sectionId !== "all") {
      params.push(parseInt(sectionId, 10));
      filter = ` AND e.section_id = $${params.length}`;
    }

    const queryText = `
      SELECT
        e.id, e.user_id, e.section_id, s.name AS section_name, s.gradient AS section_gradient,
        e.title, e.amount, e.category, e.expense_date::TEXT AS expense_date, e.created_at
      FROM expenses e
      LEFT JOIN sections s ON e.section_id = s.id
      WHERE e.user_id = $1 AND e.expense_date >= $2 AND e.expense_date <= $3
        ${filter}
      ORDER BY e.expense_date DESC, e.id DESC;
    `;
    const result = await db.query(queryText, params);
    const total = result.rows.reduce(
      (sum, item) => sum + parseFloat(item.amount),
      0,
    );

    res.json({
      startDate,
      endDate,
      total,
      count: result.rows.length,
      expenses: result.rows,
    });
  } catch (err) {
    console.error("Error fetching expenses range:", err);
    res.status(500).json({ message: "Failed to fetch expenses by range." });
  }
});

// 6. GET HISTORICAL MONTHLY TOTALS (Optional sectionId filter)
router.get("/history/summary", async (req, res) => {
  const userId = req.user.id;
  const { sectionId } = req.query;

  try {
    const params = [userId];
    let filter = "";
    if (sectionId && sectionId !== "all") {
      params.push(parseInt(sectionId, 10));
      filter = ` AND section_id = $${params.length}`;
    }

    const queryText = `
      SELECT 
        TO_CHAR(expense_date, 'YYYY-MM') AS month_key,
        TO_CHAR(expense_date, 'Month YYYY') AS month_label,
        SUM(amount) AS total_amount,
        COUNT(id) AS transaction_count
      FROM expenses
      WHERE user_id = $1
        ${filter}
      GROUP BY month_key, month_label
      ORDER BY month_key DESC;
    `;
    const result = await db.query(queryText, params);
    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching monthly history summary:", err);
    res.status(500).json({ message: "Failed to fetch history summary." });
  }
});

// 7. GET ALL EXPENSES FOR A SPECIFIC MONTH
router.get("/history/month/:monthKey", async (req, res) => {
  const userId = req.user.id;
  const { monthKey } = req.params;
  const { sectionId } = req.query;

  try {
    const params = [userId, monthKey];
    let filter = "";
    if (sectionId && sectionId !== "all") {
      params.push(parseInt(sectionId, 10));
      filter = ` AND e.section_id = $${params.length}`;
    }

    const queryText = `
      SELECT
        e.id, e.user_id, e.section_id, s.name AS section_name, s.gradient AS section_gradient,
        e.title, e.amount, e.category, e.expense_date::TEXT AS expense_date, e.created_at
      FROM expenses e
      LEFT JOIN sections s ON e.section_id = s.id
      WHERE e.user_id = $1 AND TO_CHAR(e.expense_date, 'YYYY-MM') = $2
        ${filter}
      ORDER BY e.expense_date DESC, e.id DESC;
    `;
    const result = await db.query(queryText, params);
    const total = result.rows.reduce(
      (sum, item) => sum + parseFloat(item.amount),
      0,
    );

    res.json({
      monthKey,
      total,
      expenses: result.rows,
    });
  } catch (err) {
    console.error("Error fetching month expenses:", err);
    res.status(500).json({ message: "Failed to fetch monthly expenses." });
  }
});

// 8. UPDATE EXPENSE
router.put("/:id", async (req, res) => {
  const userId = req.user.id;
  const { id } = req.params;
  const { title, amount, category, expense_date, section_id } = req.body;

  try {
    const oldExpense = await db.query(
      "SELECT amount, section_id FROM expenses WHERE id = $1 AND user_id = $2",
      [id, userId],
    );
    if (oldExpense.rows.length === 0) {
      return res
        .status(404)
        .json({ message: "Expense not found or unauthorized." });
    }

    const oldAmount = parseFloat(oldExpense.rows[0].amount);
    const newAmount = parseFloat(amount);
    const difference = newAmount - oldAmount;
    const sectionIdVal =
      section_id !== undefined
        ? section_id
          ? parseInt(section_id, 10)
          : null
        : oldExpense.rows[0].section_id;

    const queryText = `
      UPDATE expenses
      SET title = $1, amount = $2, category = $3, expense_date = $4::DATE, section_id = $5
      WHERE id = $6 AND user_id = $7
      RETURNING *, expense_date::TEXT AS expense_date;
    `;
    const result = await db.query(queryText, [
      title,
      newAmount,
      category,
      expense_date,
      sectionIdVal,
      id,
      userId,
    ]);

    await db.query(
      "UPDATE users SET current_balance = COALESCE(current_balance, 0) - $1 WHERE id = $2",
      [difference, userId],
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error("Error updating expense:", err);
    res.status(500).json({ message: "Failed to update expense." });
  }
});

// 9. DELETE EXPENSE (Restores amount to current_balance)
router.delete("/:id", async (req, res) => {
  const userId = req.user.id;
  const { id } = req.params;

  try {
    const result = await db.query(
      "DELETE FROM expenses WHERE id = $1 AND user_id = $2 RETURNING id, amount",
      [id, userId],
    );

    if (result.rows.length === 0) {
      return res
        .status(404)
        .json({ message: "Expense not found or unauthorized." });
    }

    const deletedAmount = parseFloat(result.rows[0].amount);

    await db.query(
      "UPDATE users SET current_balance = COALESCE(current_balance, 0) + $1 WHERE id = $2",
      [deletedAmount, userId],
    );

    res.json({ message: "Expense deleted successfully.", id });
  } catch (err) {
    console.error("Error deleting expense:", err);
    res.status(500).json({ message: "Failed to delete expense." });
  }
});

// 10. GET DATABASE STORAGE STATS (Neon 500MB Free Tier Limit)
router.get("/db-storage", async (req, res) => {
  try {
    const sizeQuery = `
      SELECT pg_database_size(current_database()) AS size_bytes;
    `;
    const result = await db.query(sizeQuery);
    const sizeBytes = parseInt(result.rows[0].size_bytes, 10) || 0;
    const sizeMB = (sizeBytes / (1024 * 1024)).toFixed(2);

    const limitMB = 500;
    const usedPercentage = ((sizeMB / limitMB) * 100).toFixed(1);

    res.json({
      sizeBytes,
      sizeMB: parseFloat(sizeMB),
      limitMB,
      usedPercentage: parseFloat(usedPercentage),
    });
  } catch (err) {
    console.error("Error fetching DB storage stats:", err);
    res.status(500).json({ message: "Failed to fetch database storage info." });
  }
});

module.exports = router;
