import { useEffect, useState } from "react";
import TransactionForm from "./TransactionForm.jsx";
import Dashboard from "./Dashboard.jsx";

export default function App() {
  const [transactions, setTransactions] = useState([]);
  const [stats, setStats] = useState({ total: 0, flagged: 0, high: 0 });
  const [filter, setFilter] = useState("flagged");
  const [error, setError] = useState("");

  async function refresh() {
    try {
      const [txRes, statRes] = await Promise.all([
        fetch(
          `/api/transactions${filter === "flagged" ? "?flaggedOnly=true" : ""}`,
        ),
        fetch(`/api/stats`),
      ]);
      if (!txRes.ok || !statRes.ok) throw new Error("Failed to fetch");
      setTransactions(await txRes.json());
      setStats(await statRes.json());
      setError("");
    } catch (e) {
      setError(
        "Cannot reach backend at /api - make sure server is running on port 4000",
      );
    }
  }

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 2000); // poll for near real-time updates
    return () => clearInterval(id);
  }, [filter]);

  async function handleSubmitted() {
    await refresh();
  }

  async function clearAll() {
    if (!confirm("Clear all transactions?")) return;
    await fetch("/api/transactions", { method: "DELETE" });
    refresh();
  }

  return (
    <div className="app">
      <h1>Real-Time UPI Fraud Detector</h1>
      <p className="subtitle">
        Rule-based risk scoring for simulated UPI transactions
      </p>

      {error && <div className="error">{error}</div>}

      <div className="layout">
        <TransactionForm onSubmitted={handleSubmitted} />
        <Dashboard
          transactions={transactions}
          stats={stats}
          filter={filter}
          setFilter={setFilter}
          onClearAll={clearAll}
        />
      </div>
    </div>
  );
}
