const express = require("express");
const cors = require("cors");
const { evaluate } = require("./rules");

const app = express();
app.use(cors());
app.use(express.json());

// In-memory transaction store. Each entry is the raw transaction plus the
// evaluator's verdict. Sufficient for the simulation; nothing persists
// across restarts by design.
const transactions = [];

function validate(tx) {
  const required = ["payer_id", "payee_id", "amount", "timestamp", "location", "device_id"];
  for (const field of required) {
    if (tx[field] === undefined || tx[field] === null || tx[field] === "") {
      return `Missing field: ${field}`;
    }
  }
  if (isNaN(Number(tx.amount)) || Number(tx.amount) <= 0) return "amount must be a positive number";
  if (isNaN(new Date(tx.timestamp).getTime())) return "timestamp is not a valid date";
  return null;
}

app.post("/api/transactions", (req, res) => {
  const tx = req.body || {};
  const error = validate(tx);
  if (error) return res.status(400).json({ error });

  const verdict = evaluate(tx, transactions);
  const record = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    ...tx,
    amount: Number(tx.amount),
    evaluatedAt: new Date().toISOString(),
    ...verdict,
  };
  transactions.push(record);
  res.status(201).json(record);
});

app.get("/api/transactions", (req, res) => {
  const { flaggedOnly } = req.query;
  const list = flaggedOnly === "true" ? transactions.filter((t) => t.flagged) : transactions;
  res.json([...list].reverse()); // newest first
});

app.get("/api/transactions/export.csv", (req, res) => {
  const flagged = transactions.filter((t) => t.flagged);
  const headers = [
    "id",
    "payer_id",
    "payee_id",
    "amount",
    "timestamp",
    "location",
    "device_id",
    "riskScore",
    "riskLevel",
    "reasonCodes",
  ];
  const escape = (v) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = flagged.map((t) =>
    [
      t.id,
      t.payer_id,
      t.payee_id,
      t.amount,
      t.timestamp,
      t.location,
      t.device_id,
      t.riskScore,
      t.riskLevel,
      t.reasons.map((r) => r.code).join("|"),
    ]
      .map(escape)
      .join(",")
  );
  const csv = [headers.join(","), ...rows].join("\n");
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", 'attachment; filename="suspicious_transactions.csv"');
  res.send(csv);
});

app.delete("/api/transactions", (req, res) => {
  transactions.length = 0;
  res.json({ ok: true });
});

app.get("/api/stats", (req, res) => {
  const total = transactions.length;
  const flagged = transactions.filter((t) => t.flagged).length;
  const high = transactions.filter((t) => t.riskLevel === "HIGH").length;
  res.json({ total, flagged, high });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`UPI Fraud Detector backend listening on http://localhost:${PORT}`);
});
