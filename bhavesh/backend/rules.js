// Rule-based fraud evaluation engine.
// Each rule inspects the incoming transaction together with the recent
// in-memory history and returns { triggered, score, code, message } when
// suspicious. Final risk score is the sum of weights, capped at 100.

const ONE_MINUTE_MS = 60 * 1000;
const FIVE_MINUTES_MS = 5 * 60 * 1000;

// Rule 1: Aggregate spend by the same payer within a 1-minute window
// crossing 10,000 INR is treated as a burst-spending red flag.
function ruleHighAmountBurst(tx, history) {
  const since = new Date(tx.timestamp).getTime() - ONE_MINUTE_MS;
  const recent = history.filter(
    (h) =>
      h.payer_id === tx.payer_id && new Date(h.timestamp).getTime() >= since,
  );
  const total =
    recent.reduce((sum, h) => sum + Number(h.amount || 0), 0) +
    Number(tx.amount);
  if (total >= 10000) {
    return {
      triggered: true,
      score: 30,
      code: "HIGH_AMOUNT_BURST",
      message: `₹${total.toFixed(2)} aggregated for payer in <1 min window`,
    };
  }
  return { triggered: false };
}

// Rule 2: First time the payer is sending money to this merchant AND the
// amount is high (>= 5,000). New-merchant + big-ticket is a classic
// account-takeover signal.
function ruleFirstTimeMerchantHighAmount(tx, history) {
  const seenBefore = history.some(
    (h) => h.payer_id === tx.payer_id && h.payee_id === tx.payee_id,
  );
  if (!seenBefore && Number(tx.amount) >= 5000) {
    return {
      triggered: true,
      score: 25,
      code: "NEW_MERCHANT_HIGH_AMOUNT",
      message: `First-time payee ${tx.payee_id} with high amount ₹${tx.amount}`,
    };
  }
  return { triggered: false };
}

// Rule 3: Velocity check - more than 10 transactions from the same payer
// in the last 5 minutes indicates automated/scripted activity.
function ruleHighVelocity(tx, history) {
  const since = new Date(tx.timestamp).getTime() - FIVE_MINUTES_MS;
  const count = history.filter(
    (h) =>
      h.payer_id === tx.payer_id && new Date(h.timestamp).getTime() >= since,
  ).length;
  if (count >= 10) {
    return {
      triggered: true,
      score: 20,
      code: "HIGH_VELOCITY",
      message: `${count + 1} transactions from payer in last 5 minutes`,
    };
  }
  return { triggered: false };
}

// Rule 4: Transactions in unusual hours (00:00 – 04:59 local).
function ruleUnusualHour(tx) {
  const hour = new Date(tx.timestamp).getHours();
  if (hour >= 0 && hour < 5) {
    return {
      triggered: true,
      score: 20,
      code: "UNUSUAL_HOUR",
      message: `Transaction at unusual hour (${String(hour).padStart(2, "0")}:00)`,
    };
  }
  return { triggered: false };
}

// Rule 5: Device change paired with a brand-new beneficiary. A payer who
// has historically used device A suddenly transacting from device B to a
// fresh payee is highly suspicious.
function ruleDeviceChangeNewBeneficiary(tx, history) {
  const payerHistory = history.filter((h) => h.payer_id === tx.payer_id);
  if (payerHistory.length === 0) return { triggered: false };
  const knownDevices = new Set(payerHistory.map((h) => h.device_id));
  const knownPayees = new Set(payerHistory.map((h) => h.payee_id));
  if (!knownDevices.has(tx.device_id) && !knownPayees.has(tx.payee_id)) {
    return {
      triggered: true,
      score: 25,
      code: "DEVICE_CHANGE_NEW_PAYEE",
      message: `New device ${tx.device_id} paired with new payee ${tx.payee_id}`,
    };
  }
  return { triggered: false };
}

function evaluate(tx, history) {
  const results = [
    ruleHighAmountBurst(tx, history),
    ruleFirstTimeMerchantHighAmount(tx, history),
    ruleHighVelocity(tx, history),
    ruleUnusualHour(tx),
    ruleDeviceChangeNewBeneficiary(tx, history),
  ].filter((r) => r.triggered);

  const rawScore = results.reduce((sum, r) => sum + r.score, 0);
  const riskScore = Math.min(100, rawScore);

  let riskLevel = "LOW";
  if (riskScore >= 70) riskLevel = "HIGH";
  else if (riskScore >= 40) riskLevel = "MEDIUM";

  return {
    riskScore,
    riskLevel,
    flagged: riskScore >= 40,
    reasons: results.map(({ code, message, score }) => ({
      code,
      message,
      score,
    })),
  };
}

module.exports = { evaluate };
