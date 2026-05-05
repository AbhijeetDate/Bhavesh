import { useState } from "react";

const sample = {
  payer_id: "9988776655",
  payee_id: "MERCHANT121",
  amount: 9500,
  timestamp: "",
  location: "Delhi",
  device_id: "ABC123",
};

function nowLocalISO() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 19);
}

export default function TransactionForm({ onSubmitted }) {
  const [form, setForm] = useState({ ...sample, timestamp: nowLocalISO() });
  const [lastResult, setLastResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  function update(key, value) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function submit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const payload = {
        ...form,
        amount: Number(form.amount),
        timestamp: new Date(form.timestamp).toISOString(),
      };
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setLastResult(data);
      onSubmitted?.();
      setForm((f) => ({ ...f, timestamp: nowLocalISO() }));
    } catch (e) {
      setError(e.message);
    } finally {
      setSubmitting(false);
    }
  }

  function fillSuspicious() {
    setForm({
      payer_id: "9988776655",
      payee_id: `MERCH${Math.floor(Math.random() * 9999)}`,
      amount: 12000,
      timestamp: nowLocalISO(),
      location: "Delhi",
      device_id: `DEV${Math.floor(Math.random() * 9999)}`,
    });
  }

  return (
    <div className="card">
      <h2>Submit Transaction</h2>
      {error && <div className="error">{error}</div>}
      {lastResult && (
        <div className={`success`}>
          Scored ({lastResult.riskLevel}, {lastResult.riskScore}/100) -{" "}
          {lastResult.flagged ? "FLAGGED" : "OK"}
        </div>
      )}
      <form onSubmit={submit}>
        <label>Payer ID</label>
        <input
          value={form.payer_id}
          onChange={(e) => update("payer_id", e.target.value)}
          required
        />

        <label>Payee ID</label>
        <input
          value={form.payee_id}
          onChange={(e) => update("payee_id", e.target.value)}
          required
        />

        <label>Amount (₹)</label>
        <input
          type="number"
          step="0.01"
          value={form.amount}
          onChange={(e) => update("amount", e.target.value)}
          required
        />

        <label>Timestamp</label>
        <input
          type="datetime-local"
          step="1"
          value={form.timestamp}
          onChange={(e) => update("timestamp", e.target.value)}
          required
        />

        <label>Location</label>
        <input
          value={form.location}
          onChange={(e) => update("location", e.target.value)}
          required
        />

        <label>Device ID</label>
        <input
          value={form.device_id}
          onChange={(e) => update("device_id", e.target.value)}
          required
        />

        <div style={{ marginTop: 12 }}>
          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? "Evaluating..." : "Evaluate"}
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={fillSuspicious}
          >
            Sample
          </button>
        </div>
      </form>
    </div>
  );
}
