"""Turn the California data broker registry CSV into brokers.json.

Usage: python3 build_brokers.py ca_data_broker_registry_YYYY-MM-DD.csv
Source: https://cppa.ca.gov/data_broker_registry/ (public record)
One entry per contact address, because many brokers share one privacy inbox.
"""
import csv, json, re, sys, hashlib, pathlib

PEOPLE = re.compile(r"spokeo|whitepages|beenverified|intelius|truthfinder|instantcheckmate|ussearch|peoplefinders|truepeoplesearch|"
    r"checkpeople|unmask\.com|mylife|infotracer|spyfly|socialcatfish|cyberbackgroundchecks|advancedbackgroundchecks|recordsfinder|"
    r"peoplesearch|people-search|fastpeople|nuwber|radaris|clustrmaps|backgroundcheck|publicrecords|peoplelook|idcrawl|persopo|"
    r"searchquarry|staterecords|arrestfacts|numlookup|phonebook|addresses\.com|zabasearch|peekyou|veripages|kwold|neighborwho", re.I)
# These inboxes only take the state's own DROP file, or are not for the public.
NOT_FOR_US = re.compile(r"drop|accounting|billing|sales", re.I)
FLAGS = [(11,"collects data on minors"),(13,"holds government ID numbers"),(18,"biometric data"),(19,"tracks precise location"),
         (20,"reproductive health data"),(21,"sold or shared with a foreign actor"),(22,"sold or shared with the federal government"),
         (24,"sold or shared with police"),(25,"sold or shared with AI developers")]

# Addresses that answered "wrong inbox, write to this one instead" (December 2026). The id still comes from the registry's address.
MOVED = {"legal@whitepages.com": "privacyrequest@whitepages.com", "jgreer@semcasting.com": "privacychoice@semcasting.com"}

def urls(s):
    out = []
    for u in re.split(r"[;,\s]+", s or ""):
        u = u.strip().rstrip(".")
        if not re.search(r"[a-z0-9-]\.[a-z]{2,}", u, re.I) or "@" in u: continue
        u = re.sub(r"^http://", "https://", u, flags=re.I)
        out.append(u if u.lower().startswith("https://") else "https://" + u)
    return out
def host(u): return re.sub(r"^https://(www\.)?", "", u, flags=re.I).split("/")[0].lower()
def num(s):
    try: return int(float(s.replace(",", "")))
    except ValueError: return 0

rows = list(csv.reader(open(sys.argv[1], encoding="utf-8-sig")))[1:]
by = {}
for r in rows:
    email = r[3].strip().lower()
    b = by.setdefault(email, {"id": hashlib.sha256(email.encode()).hexdigest()[:12], "names": [], "email": email,
                              "sites": [], "optout": "", "flags": [], "done": 0, "people": False, "form": False})
    b["names"].append(r[0].strip())
    for u in urls(r[2]) + [u for u in urls(r[1]) if "." in u]:
        if host(u) not in b["sites"]: b["sites"].append(host(u))
    links = [u for u in urls(r[10]) if not host(u).endswith(".cm")]  # one filing has a typo that points at a stranger's domain
    links = links or ["https://" + h for h in b["sites"][:1]]
    best = next((u for u in links if re.search(r"opt.?out|privacy.?(right|center|request|control)|dsr|dsar|do-not-sell|delete", u, re.I)), links[0] if links else "")
    b["optout"] = b["optout"] or best
    for i, label in FLAGS:
        if r[i].strip().lower().startswith("yes") and label not in b["flags"]: b["flags"].append(label)
    b["done"] += num(r[47]) + num(r[48])
    b["people"] |= bool(PEOPLE.search(" ".join([r[0], r[1], r[2]])))
    b["form"] |= bool(NOT_FOR_US.search(email.split("@")[0]))
for old, new in MOVED.items():
    if old in by: by[old].update(email=new, moved=True)
out = sorted(by.values(), key=lambda b: (not b["people"], -len(b["flags"]), -b["done"], b["names"][0].lower()))
pathlib.Path(__file__).with_name("brokers.json").write_text("[\n" + ",\n".join(json.dumps(b, ensure_ascii=False) for b in out) + "\n]\n")
print(len(rows), "brokers,", len(out), "addresses,", sum(b["people"] for b in out), "people-search,", sum(b["form"] for b in out), "form only")
