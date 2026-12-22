"""Smoke-test the built server against a disposable copy of the demo ledger."""
import json
import os
import re
import shutil
import subprocess
import tempfile
import time
import urllib.request
from pathlib import Path

def post(path, **body):
    request = urllib.request.Request("http://127.0.0.1:39817/api/"+path,json.dumps(body).encode(),
                                     {"Content-Type":"application/json"})
    try:
        with urllib.request.urlopen(request,timeout=10) as response:
            return json.load(response)
    except urllib.error.HTTPError as error:
        if error.code != 403:
            raise
        return json.load(error)

with tempfile.TemporaryDirectory() as folder:
    for name in ("backend/data/accounts.csv","backend/database/fraud_detection.db",
                 "backend/ml/predict.py","backend/ml/models/behaviour.json","backend/ml/models/graph_scores.json.gz"):
        dest = Path(folder)/name
        dest.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(name,dest)
    server = subprocess.Popen(["node",str(Path("dist/server.cjs").resolve())],cwd=folder,
                              env=dict(os.environ,NODE_ENV="production",PORT="39817"))
    try:
        time.sleep(2)
        assert server.poll() is None
        src = Path("src/components/DemoRiskScenarios.jsx").read_text(encoding="utf8")
        demos = re.findall(r'id: "([a-z]+-\d+)",(.*?)expectedFlow:',src,re.S)
        assert len(demos)==10
        examples = {}
        for id,block in demos:
            def field(name):
                return re.search(name+r': "?([^",]+)',block)[1]
            body = dict(sender_account=field("sender"),receiver_account=field("receiver"),amount=float(field("amount")))
            if "source_transaction_id" in block:
                body["source_transaction_id"] = field("source_transaction_id")
            else:
                body["transactions_last_10min"] = int(field("transactionsLast10Min"))
            examples[id] = body
            result = post("check-risk",**body)
            assert result["risk_band"][0] <= result["risk_score"] <= result["risk_band"][1]
            assert result["risk_level"] == dict(low="LOW",med="MEDIUM",high="HIGH",crit="CRITICAL")[id.split("-")[0]]
            if id == "crit-3":
                assert not result["compliance_blocked"]
            print(id,result["risk_level"],result["risk_score"])
            assert result["authentication"] == dict(low="NONE",med="OTP",high="FACE",crit="BLOCKED")[id.split("-")[0]]
        clean = dict(examples["med-1"], transactions_last_10min="")
        before = post("check-risk", **clean)
        assert before["features"]["transactions_last_10min"] == 0
        assert not any(r["rule_code"] in ("velocity","amount","temporal","history") for r in before["structured_reasons"])
        with urllib.request.urlopen("http://127.0.0.1:39817/api/risk-log/"+before["transaction_id"]) as response:
            log = json.load(response)
            assert list(log["features"]) == "amount sender_account_type sender_trust_score receiver_trust_score sender_average_transaction_amount sender_maximum_transaction_amount is_new_device is_new_receiver is_night transaction_hour transactions_last_10min transactions_last_5min fan_in_score device_trust_score device_risk_level".split()
        for id in ("med-1","high-1","crit-3"):
            assert post("payment",**examples[id])["decision"]=="BLOCKED"
        otp = post("auth/send-otp",account_id="A0001")
        token = post("auth/verify-otp",session_id=otp["session_id"],otp=otp["demo_otp"])
        assert post("payment",**examples["med-1"],verification_token=token["verification_token"])["decision"]=="APPROVED"
        after = post("check-risk",**clean)
        assert after["features"]["is_new_receiver"]==0 and after["features"]["transactions_last_10min"]==1
        def graph(query):
            with urllib.request.urlopen("http://127.0.0.1:39817/api/graph"+query,timeout=30) as response:
                return json.load(response)

        for tx in (before, post("check-risk", **examples["crit-3"])):
            key = tx.get("source_transaction_id") or tx["transaction_id"]
            data = graph("?transaction_id="+key+"&isolated=true")
            edge = next(e["data"] for e in data["edges"] if e["data"]["id"] == key)
            assert edge["risk_score"] == tx["risk_score"] and edge["risk_level"] == tx["risk_level"]
            assert edge["risk_reasons"] == tx["reasons"]
        assert graph("/account/A0001")["found"]
        assert graph("/account/ACC_0046/history?limit=10")["edges"]
        assert graph("/trace-path?source=ACC_0046&target=ACC_0865")["found"]
        if graph("/shared-devices?limit=5")["total_shared_devices"]:
            shared = graph("?shared_device_only=true&limit=10")["edges"]
            assert shared and all(e["data"]["is_shared_device"] for e in shared)
        changed = post("check-risk",**clean,device_trust={"device_trust_score":25,"device_risk_level":"UNRECOGNIZED"},fan_in_score=99)
        assert changed["features"]["device_trust_score"] == 25
        assert changed["risk_score"] == after["risk_score"]
        assert changed["reasons"] == after["reasons"]
        for query in ("?limit=50", "?pattern=fan_in", "?pattern=fan_out", "?aggregate=true"):
            data = graph(query)
            print(query,len(data["nodes"]),len(data["edges"]))
            subprocess.run(["node","-e", """
                const elements = JSON.parse(require('fs').readFileSync(0,'utf8'));
                const cy = require('cytoscape')({headless:true,elements});
                if(cy.edges().length !== elements.edges.length) process.exit(1);
                cy.destroy();
            """],input=json.dumps(dict(nodes=data["nodes"],edges=data["edges"])),text=True,check=True)
        print("Ledger refresh and verification checks passed")
    finally:
        server.terminate()
        server.wait()
