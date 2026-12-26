const express = require("express");
const db = require("../db");
const authenticateToken = require("../middleware/auth");

const router = express.Router();
router.use(authenticateToken);

// 1. GET INCOMES (Optionally filter by month=YYYY-MM or year=YYYY)
router.get("/", async (req, res) => {
  const userId = req.user.id;
  const { month, year } = req.query;

  try {
    let queryText = `
      SELECT id, user_id, source, amount, income_date::TEXT AS income_date, note, created_at
      FROM incomes
      WHERE user_id = $1
    `;
    const params = [userId];

    if (month && /^\d{4}-\d{2}$/.test(month)) {
      params.push(month);
      queryText += ` AND TO_CHAR(income_date, 'YYYY-MM') = $${params.length}`;
    } else if (year && /^\d{4}$/.test(year)) {
      params.push(year);
      queryText += ` AND TO_CHAR(income_date, 'YYYY') = $${params.length}`;
    }

    queryText += ` ORDER BY income_date DESC, id DESC;`;

    const result = await db.query(queryText, params);
    const total = result.rows.reduce(
      (sum, item) => sum + parseFloat(item.amount),
      0,
    );

    res.json({
      total,
      count: result.rows.length,
      incomes: result.rows,
    });
  } catch (err) {
    console.error("Error fetching incomes:", err);
    res.status(500).json({ message: "Failed to fetch incomes." });
  }
});

// 2. ADD INCOME (Adds amount to current_balance)
router.post("/", async (req, res) => {
  const userId = req.user.id;
  const { source, amount, income_date, note } = req.body;

  if (!source || !amount || isNaN(amount)) {
    return res
      .status(400)
      .json({ message: "Source and valid amount are required." });
  }

  try {
    const numericAmount = parseFloat(amount);
    const dateToInsert =
      income_date && income_date.trim() !== ""
        ? income_date
        : new Date().toLocaleDateString("en-CA");

    const result = await db.query(
      `INSERT INTO incomes (user_id, source, amount, income_date, note)
       VALUES ($1, $2, $3, $4::DATE, $5)
       RETURNING id, user_id, source, amount, income_date::TEXT AS income_date, note, created_at`,
      [
        userId,
        source.trim(),
        numericAmount,
        dateToInsert,
        note ? note.trim() : null,
      ],
    );

    await db.query(
      "UPDATE users SET current_balance = COALESCE(current_balance, 0) + $1 WHERE id = $2",
      [numericAmount, userId],
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error("Error creating income:", err);
    res.status(500).json({ message: "Failed to add income." });
  }
});

// 3. UPDATE INCOME (Adjusts current_balance by net difference)
router.put("/:id", async (req, res) => {
  const userId = req.user.id;
  const { id } = req.params;
  const { source, amount, income_date, note } = req.body;

  if (!source || !amount || isNaN(amount)) {
    return res
      .status(400)
      .json({ message: "Source and valid amount are required." });
  }

  try {
    const oldRes = await db.query(
      "SELECT amount FROM incomes WHERE id = $1 AND user_id = $2",
      [id, userId],
    );
    if (oldRes.rows.length === 0) {
      return res.status(404).json({ message: "Income entry not found." });
    }

    const oldAmount = parseFloat(oldRes.rows[0].amount);
    const newAmount = parseFloat(amount);
    const difference = newAmount - oldAmount;

    const result = await db.query(
      `UPDATE incomes
       SET source = $1, amount = $2, income_date = $3::DATE, note = $4
       WHERE id = $5 AND user_id = $6
       RETURNING id, user_id, source, amount, income_date::TEXT AS income_date, note, created_at`,
      [
        source.trim(),
        newAmount,
        income_date,
        note ? note.trim() : null,
        id,
        userId,
      ],
    );

    await db.query(
      "UPDATE users SET current_balance = COALESCE(current_balance, 0) + $1 WHERE id = $2",
      [difference, userId],
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error("Error updating income:", err);
    res.status(500).json({ message: "Failed to update income." });
  }
});

// 4. DELETE INCOME (Subtracts amount from current_balance)
router.delete("/:id", async (req, res) => {
  const userId = req.user.id;
  const { id } = req.params;

  try {
    const result = await db.query(
      "DELETE FROM incomes WHERE id = $1 AND user_id = $2 RETURNING id, amount",
      [id, userId],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Income entry not found." });
    }

    const deletedAmount = parseFloat(result.rows[0].amount);

    await db.query(
      "UPDATE users SET current_balance = COALESCE(current_balance, 0) - $1 WHERE id = $2",
      [deletedAmount, userId],
    );

    res.json({ message: "Income deleted successfully.", id });
  } catch (err) {
    console.error("Error deleting income:", err);
    res.status(500).json({ message: "Failed to delete income." });
  }
});

module.exports = router;
