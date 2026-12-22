"""Run from repository root with python backend/ml/train_model.py."""
import sqlite3
import json
from collections import defaultdict
from itertools import groupby
from datetime import datetime, timezone
import numpy as np
from sklearn import metrics as m
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from predict import MODEL, COLUMNS, BEHAVIOUR_COLUMNS, TRACE, context, features


def samples():
    history = defaultdict(list)
    with sqlite3.connect(MODEL.parents[2]/"database/fraud_detection.db") as db:
        db.row_factory = sqlite3.Row
        rows = db.execute("""SELECT * FROM transactions WHERE timestamp IS NOT NULL
            AND transaction_status = 'SUCCESS' AND amount > 0 AND is_fraud IN (0,1) AND sender_trust_score IS NOT NULL
            AND receiver_trust_score IS NOT NULL ORDER BY timestamp""")
        for stamp, batch in groupby(rows, lambda r: r["timestamp"]):
            dt = datetime.fromisoformat(stamp)
            now = dt.replace(tzinfo=timezone.utc).timestamp()
            pending = []
            for r in batch:
                h = history[r["sender_account"]]
                x = {k:r[k] for k in ("amount","sender_account_type","receiver_trust_score","sender_trust_score")}
                x["transaction_hour"] = dt.hour
                x.update(context(h, now, dt.hour, r["receiver_account"]))
                yield stamp, x, r["is_fraud"], r["transaction_id"]
                pending.append((h, (now, dt.hour, r["amount"], r["receiver_account"])))
            for h, event in pending:
                h.append(event)


def vector(x):
    f = features(x)
    return [f[k] for k in COLUMNS]


def train():
    rows = list(samples())
    dates, inputs, labels, ids = zip(*rows)
    X = np.array(list(map(vector, inputs)))
    y = np.array(labels)
    a,b,c,d = [dates.index(dates[int(len(y)*q)]) for q in (.60,.70,.80,.90)]
    # Only observed payments. Never generate predictor values from the target label.
    xx, yy = X[:a], y[:a]
    scores = {}
    candidates = []
    folds = [dates.index(dates[int(len(y)*q)]) for q in (.30,.40,.50,.60,.70)]
    for C in (.01,.1,1,10):
        aps = []
        for start,end in zip(folds,folds[1:]):
            model = LogisticRegression(C=C,class_weight="balanced",max_iter=500).fit(X[:start],y[:start])
            aps.append(m.average_precision_score(y[start:end],model.predict_proba(X[start:end])[:,1]))
        score = np.mean(aps)
        scores[str(C)] = score
        candidates.append((score,C,model))
    behaviour = X[:, :len(BEHAVIOUR_COLUMNS)]
    forest = RandomForestClassifier(n_estimators=80,min_samples_leaf=20,class_weight="balanced",random_state=42).fit(behaviour[:a],yy)
    scores["forest_last_fold"] = m.average_precision_score(y[a:b],forest.predict_proba(behaviour[a:b])[:,1])
    # Calibrate the selected linear score and forest probability on the next chronological partition.
    _,C,model = max(candidates)
    stack = np.column_stack([model.decision_function(X),forest.predict_proba(behaviour)[:,1]])
    cal = LogisticRegression(C=10).fit(stack[b:c],y[b:c])
    trees = []
    for est in forest.estimators_:
        t = est.tree_
        freq = t.value[:,0,:]
        trees.append([list(row) for row in zip(t.feature.tolist(),t.threshold.tolist(),
                     t.children_left.tolist(),t.children_right.tolist(),(freq[:,1]/freq.sum(axis=1)).tolist())])
    scale = cal.coef_[0,1]
    w = model.coef_[0]*cal.coef_[0,0]
    bias = model.intercept_[0]*cal.coef_[0,0]+cal.intercept_[0]
    p = cal.predict_proba(stack)[:,1]
    bias += scale*np.mean([tree[0][4] for tree in trees])
    precision, recall, cut = m.precision_recall_curve(y[c:d],p[c:d])
    f1 = 2*precision*recall/(precision+recall+1e-12)
    high = cut[f1.argmax()]
    thresholds = [np.quantile(p[c:d][p[c:d]<high],.90),high,np.quantile(p[c:d][p[c:d]>=high],.95)]
    assert 0 < thresholds[0] < high < thresholds[2] < 1
    config = dict(trace=TRACE,trees=trees,scale=scale,weights=dict(zip(COLUMNS,w)),bias=bias,thresholds=thresholds)
    MODEL.write_text(json.dumps(config,separators=(",",":")))
    from predict import FraudPredictor
    exported = FraudPredictor()
    np.testing.assert_allclose([exported.predict(x)['ml_prob'] for x in inputs[d:]],p[d:],atol=1e-10)
    # Snapshot for graph browsing. Never use outcomes as model inputs.
    import gzip
    graph = {}
    for key, x, probability in zip(ids,inputs,p):
        result = exported.predict(dict(x,ledger_count=x["transactions_last_10min"]))
        assert abs(result["ml_prob"]-probability) < 1e-10
        graph[key] = [result["risk_score"],result["risk_level"],
                      [[r["rule_name"], r["reason_text"]] for r in result["structured_reasons"]]]
    with gzip.open(MODEL.with_name("graph_scores.json.gz"), "wt", encoding="utf8") as out:
        json.dump(graph,out,ensure_ascii=False)
    truth, prob = y[d:],p[d:]
    pred = prob>=high
    report = dict(split_starts=[dates[i] for i in (0,a,b,c,d)],sizes=np.diff([0,a,b,c,d,len(y)]).tolist(),
        positives=[int(y[i:j].sum()) for i,j in zip([0,a,b,c,d],[a,b,c,d,len(y)])],
        augmentation=0,validation_AP=scores,C=C,thresholds=thresholds,
        test=dict(accuracy=m.accuracy_score(truth,pred),precision=m.precision_score(truth,pred),
        recall=m.recall_score(truth,pred),f1=m.f1_score(truth,pred),roc_auc=m.roc_auc_score(truth,prob),
        pr_auc=m.average_precision_score(truth,prob),confusion_matrix=m.confusion_matrix(truth,pred).tolist(),
        brier=m.brier_score_loss(truth,prob)))
    MODEL.with_name("behaviour_report.json").write_text(json.dumps(report,indent=2))
    print(report,w,scale)


if __name__ == "__main__":
    train()
