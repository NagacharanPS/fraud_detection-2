"""Shared behavioural features and calibrated additive inference."""
import json
import math
import sys
from pathlib import Path
from statistics import median

MODEL = Path(__file__).resolve().parents[2] / "models" / "behavior" / "behaviour.json"
GROUPS = {
    "amount": ("Your usual spending", ["relative_amount"]),
    "value": ("Payment amount", ["value", "large"]),
    "temporal": ("Your usual payment times", ["unusual_hour", "overnight"]),
    "velocity": ("Recent payments", ["burst", "new_burst", "business_burst"]),
    "receiver": ("Who you are paying", ["receiver", "new", "new_value"]),
    "sender": ("Your account", ["sender"]),
}
COLUMNS = [f for _, names in GROUPS.values() for f in names]
BEHAVIOUR_COLUMNS = COLUMNS.copy()
TRACE = ("amount", "sender_account_type", "sender_trust_score", "receiver_trust_score",
         "sender_average_transaction_amount", "sender_maximum_transaction_amount",
         "is_new_receiver", "is_night", "transaction_hour", "transactions_last_10min",
         "transactions_last_5min")
TYPES = ("BUSINESS", "PERSONAL", "PROFESSIONAL", "STUDENT", "NGO")
for group, names in {
    "amount": [TRACE[4], TRACE[5]],
    "temporal": ["transaction_hour", "is_night"],
    "velocity": ["transactions_last_5min"],
    "sender": list(TYPES),
}.items():
    GROUPS[group][1].extend(names)
    COLUMNS.extend(names)

ACTIONS = [
    ("LOW", "ALLOW", "NONE", "LEGITIMATE"),
    ("MEDIUM", "VERIFY_OTP", "OTP", "SUSPICIOUS"),
    ("HIGH", "STEP_UP_FACE", "FACE", "HIGH_RISK"),
    ("CRITICAL", "BLOCK", "BLOCKED", "FRAUD"),
]


def context(history, now, hour, receiver):
    # Sorted (epoch seconds, local hour, amount, payee) events strictly before now.
    history = [r for r in history if r[0] < now]
    old = [r for r in history if r[0] < now - 600]
    left = 0
    counts = []
    for i, row in enumerate(old):
        while row[0] - old[left][0] > 600:
            left += 1
        counts.append(i - left)
    return dict(sender_average_transaction_amount=round(sum(r[2] for r in old)/len(old),2) if old else None,
                sender_maximum_transaction_amount=max((r[2] for r in old), default=None),
                transactions_last_5min=sum(r[0] >= now-300 for r in history),
                is_night=int(hour >= 23 or hour < 6),
                sender_prior_tx_count=len(old),
                baseline_amount=median(r[2] for r in old) if old else None,
                sender_avg_tx_per_10min=sum(counts) / max(len(old), 1),
                sender_hour_activity_ratio=sum(min(abs(hour-r[1]), 24-abs(hour-r[1])) <= 2
                                               for r in old) / max(len(old), 1),
                transactions_last_10min=len(history)-len(old),
                is_new_receiver=int(not any(r[3] == receiver for r in history)))


def features(x):
    count = x.get("sender_prior_tx_count", 0)
    established = count >= 5
    support = min(count / 5, 1)
    typical = x.get("baseline_amount") if count else None
    business = x.get("sender_account_type", "").upper() in ("MERCHANT", "BUSINESS")
    rate = x.get("sender_avg_tx_per_10min", 0) if established else 0
    burst = math.log1p(x.get("transactions_last_10min", 0)/(1+rate))
    amt = float(x["amount"])
    value = math.log1p(amt/5000)
    new = int(x.get("is_new_receiver", 1))
    hour = x.get("transaction_hour", 12)
    kind = "BUSINESS" if business else x.get("sender_account_type", "").upper()
    return dict(sender_average_transaction_amount=math.log1p((x.get(TRACE[4]) or 0)/5000),
                sender_maximum_transaction_amount=math.log1p((x.get(TRACE[5]) or 0)/5000),
                transactions_last_5min=math.log1p(x.get("transactions_last_5min",0)),
                transaction_hour=hour/23, is_night=x.get("is_night",int(hour >= 23 or hour < 6)),
                **{k:int(kind==k) for k in TYPES},
                overnight=int(established and 1 <= x.get("transaction_hour",12) <= 4), relative_amount=support*math.log(max(1, amt/typical)) if typical else 0,
                value=value, large=max(0, value-math.log(5)),
                unusual_hour=support*(1-x["sender_hour_activity_ratio"]) if count and "sender_hour_activity_ratio" in x else 0,
                burst=burst, new_burst=new*burst, business_burst=business*burst,
                receiver=(70-x.get("receiver_trust_score", 70))/30, new=new,
                new_value=new*value, sender=(70-x.get("sender_trust_score", 70))/30)


def forest_parts(trees, f):
    # Attribute each change in node probability to its split feature.
    import ctypes
    result = dict.fromkeys(COLUMNS, 0.)
    for tree in trees:
        i = 0
        while tree[i][0] >= 0:
            feature, threshold, left, right, parent = tree[i]
            name = COLUMNS[feature]
            i = left if ctypes.c_float(f[name]).value <= threshold else right
            result[name] += (tree[i][4]-parent)/len(trees)
    return result


class FraudPredictor:
    def __init__(self):
        self.model = json.loads(MODEL.read_text())

    def predict(self, raw_input):
        x = dict(raw_input)
        if "history" in x:
            override = x.get("transactions_last_10min")
            x.update(context(x.pop("history"), x["now"], x["transaction_hour"], x["receiver_id"]))
            x["ledger_count"] = x["transactions_last_10min"]
            x["transactions_last_10min"] = max(override or 0, x["ledger_count"])
        f = features(x)
        delta = forest_parts(self.model["trees"], f)
        parts = {k: sum(self.model["weights"][i]*f[i]+self.model["scale"]*delta[i] for i in names)
                 for k, (_, names) in GROUPS.items()}
        if x.get("sender_prior_tx_count",0) == 0:
            parts["history"] = parts.pop("amount")
            parts.update(amount=0.)
        p = 1/(1+math.exp(-self.model["bias"]-sum(parts.values())))
        blocked = str(x.get("receiver_account_status", "")).upper() in ("BLOCKED", "SUSPENDED", "FROZEN")
        thresholds = self.model["thresholds"]
        tier = sum(p >= t for t in thresholds)
        bounds = [0, *thresholds, 1]
        level, rec, auth, prediction = ACTIONS[tier]
        if blocked:
            rec, auth = "BLOCK", "BLOCKED"
        n = x.get("sender_prior_tx_count", 0)
        recent = x.get("transactions_last_10min", 0)
        ledger = x.get("ledger_count", 0)
        def payments(count):
            return f"{count} payment" + ("" if count == 1 else "s")

        activity = f"You made {payments(ledger)} in the previous 10 minutes."
        if recent > ledger:
            activity = f"This test uses {payments(recent)} in the previous 10 minutes. Your records show {ledger}."
        if ledger and recent == ledger:
            activity += " This payment is not included."
        recipient = "We found no earlier payments to this recipient." if f["new"] else "You’ve paid this recipient before."
        parts["amount"] += parts.pop("value")
        average = x.get("sender_average_transaction_amount")
        maximum = x.get("sender_maximum_transaction_amount")
        if ledger:
            activity += f" {x.get('transactions_last_5min',0)} recorded in the last 5 minutes."
        details = {
            "amount": (f"This payment is ₹{x['amount']:,.2f}. Your {n} earlier payments averaged "
                       f"₹{average or 0:,.2f}, with a highest payment of ₹{maximum or 0:,.2f}."),
            "temporal": f"You made {x.get('sender_hour_activity_ratio',0):.0%} of your earlier payments within two hours of this time of day.",
            "velocity": activity,
            "receiver": f"{recipient} Their trust score is {x.get('receiver_trust_score',70)} out of 100. We also considered the payment amount.",
            "sender": f"Your {x.get('sender_account_type','').lower()} account’s trust score is {x.get('sender_trust_score',70)} out of 100.",
        }
        rules = []
        for k, v in sorted(parts.items(), key=lambda item: -abs(item[1])):
            # Suppress missing evidence and negligible effects in the customer view.
            if k == "history" or abs(v) < 0.05 or (k == "velocity" and not recent):
                continue
            if k in ("amount", "temporal") and n < 5:
                continue
            if k == "amount" and not (average and maximum):
                continue
            if k == "temporal" and "sender_hour_activity_ratio" not in x:
                continue
            direction = "increases_risk" if v > 0 else "reduces_risk"
            rules.append(dict(rule_name=GROUPS[k][0], rule_code=k, triggered=True,
                              direction=direction, reason_text=details[k]))
        if blocked:
            rules.insert(0, dict(rule_name="Account restriction", rule_code="policy", triggered=True,
                                 direction="neutral", reason_text="This recipient’s account cannot accept payments right now."))
        return dict(model_name="Calibrated forest + behavioural logistic regression", ml_prob=p,
                    fraud_probability=p, risk_score=round(100*p, 4), risk_level=level, risk_band=[round(100*b,4) for b in bounds[tier:tier+2]],
                    ledger_count=ledger, effective_count=recent, is_new_receiver=int(f["new"]),
                    recommendation=rec, authentication=auth, prediction=prediction,
                    structured_reasons=rules, reasons=[r["reason_text"] for r in rules],
                    contributions_log_odds=parts, intercept=self.model["bias"],
                    features={key:x.get(key) for key in TRACE}, extracted_features=f, compliance_blocked=blocked)


if __name__ == "__main__":
    print(json.dumps(FraudPredictor().predict(json.load(sys.stdin)), allow_nan=False))
