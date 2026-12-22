import json
import math
from predict import FraudPredictor, MODEL

model = FraudPredictor()
base = dict(amount=3874,sender_trust_score=60,receiver_trust_score=98,is_new_receiver=1,
            transactions_last_10min=4,transaction_hour=12)
cases = []
for kind in ("PERSONAL","MERCHANT","PROFESSIONAL"):
    for established in (False,True):
        for field, values in dict(transactions_last_10min=[0,1,4,5,10,20,50,100],
                                  amount=[500,3874,12000,50000,150000],
                                  transaction_hour=[2,8,12,19,23],
                                  receiver_trust_score=[15,40,60,80,98],
                                  is_new_receiver=[0,1]).items():
            for value in values:
                x = dict(base,sender_account_type=kind)
                x[field] = value
                if established:
                    x.update(sender_prior_tx_count=80,baseline_amount=4000,
                             sender_average_transaction_amount=4500,sender_maximum_transaction_amount=15000,
                             sender_avg_tx_per_10min=10 if kind=="MERCHANT" else .05,
                             sender_hour_activity_ratio=.6 if 9<=x["transaction_hour"]<=16 else .05)
                out = model.predict(x)
                z = out["intercept"] + sum(out["contributions_log_odds"].values())
                assert math.isclose(out["ml_prob"],1/(1+math.exp(-z)))
                cases.append(dict(axis=field,input=x,**{k:out[k] for k in
                  ("ml_prob","risk_level","extracted_features","contributions_log_odds")}))
MODEL.with_name("sensitivity.json").write_text(json.dumps(cases,indent=2))
# The current transaction and future payments are never prior history.
for count in range(6):
    history = [[1000, 12, 3874, "r"], [1001, 12, 3874, "r"]]
    history += [[100+i, 12, 2500, "other"] for i in range(count)]
    result = model.predict(dict(base, history=sorted(history), now=1000, receiver_id="r",
                                transactions_last_10min=None))
    assert result["ledger_count"] == 0 and result["is_new_receiver"]
    codes = {rule["rule_code"] for rule in result["structured_reasons"]}
    assert not codes.intersection({"velocity","history"})
    if count < 5:
        assert not codes.intersection({"temporal","amount"})
    assert result["risk_band"][0] <= result["risk_score"] <= result["risk_band"][1]

for kind in ("PERSONAL","MERCHANT"):
    for established in (False,True):
        print(kind,established,[round(100*r["ml_prob"],2) for r in cases
              if r["axis"]=="transactions_last_10min" and r["input"]["sender_account_type"]==kind
              and ("baseline_amount" in r["input"])==established])


history = [[100, 9, 300, "a"], [250, 10, 500, "b"], [400, 11, 700, "a"], [700, 11, 800, "b"]]
result = model.predict(dict(base, now=1000, history=history, receiver_id="a",
                            transactions_last_10min=None, sender_account_type="PERSONAL"))
trace = result["features"]
assert trace["sender_average_transaction_amount"] == 400
assert trace["sender_maximum_transaction_amount"] == 500
assert trace["transactions_last_10min"] == 2 and trace["transactions_last_5min"] == 1
assert trace["is_new_receiver"] == 0 and trace["is_night"] == 0
assert not any("without comparing" in reason for reason in result["reasons"])
