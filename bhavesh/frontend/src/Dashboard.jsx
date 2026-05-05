export default function Dashboard({ transactions, stats, filter, setFilter, onClearAll }) {
  return (
    <div className="card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2>Dashboard</h2>
        <div>
          <a
            href="/api/transactions/export.csv"
            className="btn-secondary"
            style={{ textDecoration: "none", padding: "9px 14px", borderRadius: 6 }}
          >
            Export CSV
          </a>
          <button className="btn-danger" onClick={onClearAll}>
            Clear
          </button>
        </div>
      </div>

      <div className="stats">
        <div className="stat">
          <div className="num">{stats.total}</div>
          <div className="label">Total</div>
        </div>
        <div className="stat">
          <div className="num" style={{ color: "#fbbf24" }}>
            {stats.flagged}
          </div>
          <div className="label">Flagged</div>
        </div>
        <div className="stat">
          <div className="num" style={{ color: "#ef4444" }}>
            {stats.high}
          </div>
          <div className="label">High Risk</div>
        </div>
      </div>

      <div className="tabs">
        <button
          className={`tab ${filter === "flagged" ? "active" : ""}`}
          onClick={() => setFilter("flagged")}
        >
          Flagged only
        </button>
        <button
          className={`tab ${filter === "all" ? "active" : ""}`}
          onClick={() => setFilter("all")}
        >
          All
        </button>
      </div>

      <div className="tx-list">
        {transactions.length === 0 ? (
          <div className="empty">No transactions to display</div>
        ) : (
          transactions.map((t) => <TxCard key={t.id} tx={t} />)
        )}
      </div>
    </div>
  );
}

function TxCard({ tx }) {
  const time = new Date(tx.timestamp).toLocaleString();
  return (
    <div className={`tx-item ${tx.riskLevel}`}>
      <div className="tx-row">
        <div>
          <div className="amount">₹{Number(tx.amount).toLocaleString()}</div>
          <div className="meta">
            {tx.payer_id} → {tx.payee_id} · {tx.location} · {tx.device_id}
          </div>
          <div className="meta">{time}</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <span className={`score-pill ${tx.riskLevel}`}>
            {tx.riskLevel} · {tx.riskScore}
          </span>
        </div>
      </div>
      {tx.reasons && tx.reasons.length > 0 && (
        <div className="reasons">
          {tx.reasons.map((r) => (
            <div key={r.code} className="reason">
              <span className="code">{r.code}</span>
              {r.message} (+{r.score})
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
